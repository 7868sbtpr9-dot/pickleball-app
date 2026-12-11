import { AppError } from "../errors.js";
import {
  SqliteAuthRepository,
  type AuthSession,
  type AuthUser,
  type PlayerProfile,
} from "../repositories/authRepository.js";
import { hashPassword, verifyPassword } from "./password.js";

export class AuthService {
  constructor(private readonly repo: SqliteAuthRepository) {}

  async register(input: {
    email: unknown;
    password: unknown;
    nickname: unknown;
  }): Promise<AuthUser> {
    const email = typeof input.email === "string" ? input.email.trim().toLowerCase() : "";
    const nickname = typeof input.nickname === "string" ? input.nickname.trim() : "";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new AppError(400, "INVALID_EMAIL", "请输入有效邮箱");
    }
    if (typeof input.password !== "string" || input.password.length < 8 || input.password.length > 128) {
      throw new AppError(400, "INVALID_PASSWORD", "密码长度需为 8~128 位");
    }
    if (!nickname || nickname.length > 30) {
      throw new AppError(400, "INVALID_NICKNAME", "昵称长度需为 1~30 个字符");
    }
    if (this.repo.findCredentialsByEmail(email)) {
      throw new AppError(409, "EMAIL_EXISTS", "该邮箱已注册，请直接登录");
    }
    const passwordHash = await hashPassword(input.password);
    return this.repo.createUser(email, passwordHash, nickname);
  }

  async login(input: { email: unknown; password: unknown }): Promise<AuthUser> {
    const email = typeof input.email === "string" ? input.email.trim().toLowerCase() : "";
    const user = this.repo.findCredentialsByEmail(email);
    if (!user || typeof input.password !== "string" || !(await verifyPassword(input.password, user.passwordHash))) {
      throw new AppError(401, "INVALID_CREDENTIALS", "邮箱或密码不正确");
    }
    this.repo.touchLogin(user.id);
    const { passwordHash: _, ...safeUser } = user;
    return safeUser;
  }

  getMe(userId: string): AuthUser {
    const user = this.repo.findUserById(userId);
    if (!user) throw new AppError(401, "UNAUTHORIZED", "登录状态已失效");
    return user;
  }

  updateProfile(
    userId: string,
    input: { displayName: unknown; experienceYears: unknown; trainingGoal: unknown },
  ): PlayerProfile {
    const displayName = typeof input.displayName === "string" ? input.displayName.trim() : "";
    const experienceYears = Number(input.experienceYears);
    const trainingGoal = typeof input.trainingGoal === "string" ? input.trainingGoal.trim() : "";
    if (!displayName || displayName.length > 30) {
      throw new AppError(400, "INVALID_NICKNAME", "昵称长度需为 1~30 个字符");
    }
    if (!Number.isFinite(experienceYears) || experienceYears < 0 || experienceYears > 80) {
      throw new AppError(400, "INVALID_EXPERIENCE", "打球经验需为 0~80 年");
    }
    if (trainingGoal.length > 300) {
      throw new AppError(400, "INVALID_TRAINING_GOAL", "训练目标不能超过 300 个字符");
    }
    return this.repo.updateProfile(userId, { displayName, experienceYears, trainingGoal });
  }

  openSession(userId: string): AuthSession {
    return this.repo.createSession(userId);
  }

  validateSession(sessionId: string, userId: string): boolean {
    const session = this.repo.findSession(sessionId);
    return Boolean(
      session &&
      session.userId === userId &&
      !session.revokedAt &&
      new Date(session.expiresAt).getTime() > Date.now(),
    );
  }

  logout(sessionId: string): void {
    this.repo.revokeSession(sessionId);
  }
}
