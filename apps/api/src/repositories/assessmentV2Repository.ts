import type { DatabaseSync } from "node:sqlite";
import type {
  AssessmentResultV2,
  MatchScoreV2,
  SelfScoreV2,
  TestResultV2,
} from "@pickleball/core";

export interface AssessmentProfileV2 {
  yearsPlaying?: number | null;
  weeklySessions?: number | null;
  experience?: string;
  goal?: string;
  hasPartner?: boolean | null;
}

export interface StoredAssessmentV2 {
  id: string;
  profileId: string;
  version: string;
  status: "draft" | "completed";
  goalLevel: number | null;
  profile: AssessmentProfileV2;
  selfScores: SelfScoreV2[];
  testResults: TestResultV2[];
  matchScores: MatchScoreV2[];
  result: AssessmentResultV2 | null;
  overallLevel: number | null;
  confidence: number | null;
  clientEventId: string;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
}

interface SessionRow {
  id: string;
  profile_id: string;
  version: string;
  status: "draft" | "completed";
  goal_level: number | null;
  profile_json: string;
  self_json: string;
  test_json: string;
  match_json: string;
  result_json: string | null;
  overall_level: number | null;
  confidence: number | null;
  client_event_id: string;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
}

export class SqliteAssessmentV2Repository {
  constructor(private readonly db: DatabaseSync) {}

  findByClientEvent(profileId: string, clientEventId: string): StoredAssessmentV2 | undefined {
    const row = this.db.prepare(
      "SELECT * FROM assessment_v2_sessions WHERE profile_id = ? AND client_event_id = ?",
    ).get(profileId, clientEventId) as unknown as SessionRow | undefined;
    return row ? mapSession(row) : undefined;
  }

  findById(profileId: string, id: string): StoredAssessmentV2 | undefined {
    const row = this.db.prepare(
      "SELECT * FROM assessment_v2_sessions WHERE id = ? AND profile_id = ?",
    ).get(id, profileId) as unknown as SessionRow | undefined;
    return row ? mapSession(row) : undefined;
  }

  list(profileId: string): StoredAssessmentV2[] {
    const rows = this.db.prepare(
      "SELECT * FROM assessment_v2_sessions WHERE profile_id = ? ORDER BY created_at DESC, id DESC",
    ).all(profileId) as unknown as SessionRow[];
    return rows.map(mapSession);
  }

  insert(session: StoredAssessmentV2): void {
    this.db.prepare(`
      INSERT INTO assessment_v2_sessions(
        id, profile_id, version, status, goal_level, profile_json, self_json,
        test_json, match_json, result_json, overall_level, confidence,
        client_event_id, created_at, updated_at, completed_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      session.id,
      session.profileId,
      session.version,
      session.status,
      session.goalLevel,
      JSON.stringify(session.profile),
      JSON.stringify(session.selfScores),
      JSON.stringify(session.testResults),
      JSON.stringify(session.matchScores),
      session.result ? JSON.stringify(session.result) : null,
      session.overallLevel,
      session.confidence,
      session.clientEventId,
      session.createdAt,
      session.updatedAt,
      session.completedAt,
    );
  }

  update(session: StoredAssessmentV2): void {
    this.db.prepare(`
      UPDATE assessment_v2_sessions SET
        status = ?, goal_level = ?, profile_json = ?, self_json = ?, test_json = ?,
        match_json = ?, result_json = ?, overall_level = ?, confidence = ?,
        updated_at = ?, completed_at = ?
      WHERE id = ? AND profile_id = ?
    `).run(
      session.status,
      session.goalLevel,
      JSON.stringify(session.profile),
      JSON.stringify(session.selfScores),
      JSON.stringify(session.testResults),
      JSON.stringify(session.matchScores),
      session.result ? JSON.stringify(session.result) : null,
      session.overallLevel,
      session.confidence,
      session.updatedAt,
      session.completedAt,
      session.id,
      session.profileId,
    );
  }
}

function mapSession(row: SessionRow): StoredAssessmentV2 {
  return {
    id: row.id,
    profileId: row.profile_id,
    version: row.version,
    status: row.status,
    goalLevel: row.goal_level,
    profile: JSON.parse(row.profile_json) as AssessmentProfileV2,
    selfScores: JSON.parse(row.self_json) as SelfScoreV2[],
    testResults: JSON.parse(row.test_json) as TestResultV2[],
    matchScores: JSON.parse(row.match_json) as MatchScoreV2[],
    result: row.result_json ? JSON.parse(row.result_json) as AssessmentResultV2 : null,
    overallLevel: row.overall_level,
    confidence: row.confidence,
    clientEventId: row.client_event_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    completedAt: row.completed_at,
  };
}
