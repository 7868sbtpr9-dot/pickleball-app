import { randomUUID } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";

export interface PlayerProfile {
  id: string;
  userId: string;
  displayName: string;
  avatarUrl: string | null;
  experienceYears: number;
  trainingGoal: string;
  currentRating: number | null;
  currentRatingConfidence: number;
  currentRatingStatus: "preliminary" | "rated" | null;
  currentAssessmentId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AuthUser {
  id: string;
  email: string;
  nickname: string;
  profile: PlayerProfile;
}

export interface UserCredentials extends AuthUser {
  passwordHash: string;
}

export interface AuthSession {
  id: string;
  userId: string;
  expiresAt: string;
  revokedAt: string | null;
}

interface UserRow {
  id: string;
  email: string;
  nickname: string;
  password_hash: string;
}

interface ProfileRow {
  id: string;
  user_id: string;
  display_name: string;
  avatar_url: string | null;
  experience_years: number;
  training_goal: string;
  current_rating: number | null;
  current_rating_confidence: number;
  current_rating_status: "preliminary" | "rated" | null;
  current_assessment_id: string | null;
  created_at: string;
  updated_at: string;
}

export class SqliteAuthRepository {
  constructor(private readonly db: DatabaseSync) {}

  findCredentialsByEmail(email: string): UserCredentials | undefined {
    const row = this.db.prepare("SELECT id, email, nickname, password_hash FROM users WHERE email = ?")
      .get(email) as unknown as UserRow | undefined;
    return row ? this.withProfile(row) : undefined;
  }

  findUserById(id: string): AuthUser | undefined {
    const row = this.db.prepare("SELECT id, email, nickname, password_hash FROM users WHERE id = ?")
      .get(id) as unknown as UserRow | undefined;
    return row ? this.withProfile(row) : undefined;
  }

  createUser(email: string, passwordHash: string, nickname: string): AuthUser {
    const id = randomUUID();
    const profileId = randomUUID();
    const now = new Date().toISOString();
    this.db.exec("BEGIN IMMEDIATE");
    try {
      this.db.prepare(
        "INSERT INTO users(id, email, password_hash, nickname, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
      ).run(id, email, passwordHash, nickname, now, now);
      this.db.prepare(`
        INSERT INTO player_profiles(id, user_id, display_name, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?)
      `).run(profileId, id, nickname, now, now);
      this.db.exec("COMMIT");
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
    return this.findUserById(id)!;
  }

  touchLogin(userId: string): void {
    this.db.prepare("UPDATE users SET last_login_at = ?, updated_at = ? WHERE id = ?")
      .run(new Date().toISOString(), new Date().toISOString(), userId);
  }

  updateProfile(
    userId: string,
    input: { displayName: string; experienceYears: number; trainingGoal: string },
  ): PlayerProfile {
    const now = new Date().toISOString();
    this.db.prepare(`
      UPDATE player_profiles
      SET display_name = ?, experience_years = ?, training_goal = ?, updated_at = ?
      WHERE user_id = ?
    `).run(input.displayName, input.experienceYears, input.trainingGoal, now, userId);
    return this.findProfileByUserId(userId)!;
  }

  findProfileByUserId(userId: string): PlayerProfile | undefined {
    const row = this.db.prepare("SELECT * FROM player_profiles WHERE user_id = ?")
      .get(userId) as unknown as ProfileRow | undefined;
    return row ? mapProfile(row) : undefined;
  }

  createSession(userId: string): AuthSession {
    const now = new Date();
    const session: AuthSession = {
      id: randomUUID(),
      userId,
      expiresAt: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString(),
      revokedAt: null,
    };
    this.db.prepare(
      "INSERT INTO auth_sessions(id, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)",
    ).run(session.id, userId, session.expiresAt, now.toISOString());
    return session;
  }

  findSession(id: string): AuthSession | undefined {
    const row = this.db.prepare("SELECT id, user_id, expires_at, revoked_at FROM auth_sessions WHERE id = ?")
      .get(id) as unknown as {
        id: string;
        user_id: string;
        expires_at: string;
        revoked_at: string | null;
      } | undefined;
    return row ? {
      id: row.id,
      userId: row.user_id,
      expiresAt: row.expires_at,
      revokedAt: row.revoked_at,
    } : undefined;
  }

  revokeSession(id: string): void {
    this.db.prepare("UPDATE auth_sessions SET revoked_at = ? WHERE id = ?")
      .run(new Date().toISOString(), id);
  }

  private withProfile(row: UserRow): UserCredentials {
    const profile = this.findProfileByUserId(row.id);
    if (!profile) throw new Error(`PROFILE_NOT_FOUND:${row.id}`);
    return {
      id: row.id,
      email: row.email,
      nickname: row.nickname,
      passwordHash: row.password_hash,
      profile,
    };
  }
}

function mapProfile(row: ProfileRow): PlayerProfile {
  return {
    id: row.id,
    userId: row.user_id,
    displayName: row.display_name,
    avatarUrl: row.avatar_url,
    experienceYears: row.experience_years,
    trainingGoal: row.training_goal,
    currentRating: row.current_rating,
    currentRatingConfidence: row.current_rating_confidence,
    currentRatingStatus: row.current_rating_status,
    currentAssessmentId: row.current_assessment_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
