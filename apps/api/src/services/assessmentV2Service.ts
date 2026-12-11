import { randomUUID } from "node:crypto";
import {
  ASSESSMENT_CATEGORIES_V2,
  ASSESSMENT_ITEMS_V2,
  ASSESSMENT_TESTS_V2,
  ASSESSMENT_VERSION_V2,
  LEVEL_LADDER_V2,
  SOURCE_WEIGHTS_V2,
  computeAssessmentV2,
  type MatchScoreV2,
  type SelfScoreV2,
  type TestResultV2,
} from "@pickleball/core";
import { AppError } from "../errors.js";
import {
  SqliteAssessmentV2Repository,
  type AssessmentProfileV2,
  type StoredAssessmentV2,
} from "../repositories/assessmentV2Repository.js";

export interface AssessmentV2Body {
  profile?: unknown;
  goalLevel?: unknown;
  selfScores?: unknown;
  testResults?: unknown;
  matchScores?: unknown;
  complete?: unknown;
}

export interface AssessmentV2View {
  id: string;
  version: string;
  status: "draft" | "completed";
  goalLevel: number | null;
  profile: AssessmentProfileV2;
  selfScores: SelfScoreV2[];
  testResults: TestResultV2[];
  matchScores: MatchScoreV2[];
  overallLevel: number | null;
  confidence: number | null;
  result: ReturnType<typeof computeAssessmentV2> | null;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
}

const ITEM_IDS = new Set(ASSESSMENT_ITEMS_V2.map((item) => item.id));

export class AssessmentV2Service {
  constructor(private readonly repo: SqliteAssessmentV2Repository) {}

  catalog() {
    return {
      version: ASSESSMENT_VERSION_V2,
      categories: ASSESSMENT_CATEGORIES_V2,
      items: ASSESSMENT_ITEMS_V2,
      tests: ASSESSMENT_TESTS_V2,
      weights: SOURCE_WEIGHTS_V2,
      levels: LEVEL_LADDER_V2,
    };
  }

  create(profileId: string, body: AssessmentV2Body, clientEventId: string): AssessmentV2View {
    const existing = this.repo.findByClientEvent(profileId, clientEventId);
    if (existing) return this.toView(existing);

    const now = new Date().toISOString();
    const session: StoredAssessmentV2 = {
      id: randomUUID(),
      profileId,
      version: ASSESSMENT_VERSION_V2,
      status: "draft",
      goalLevel: parseGoalLevel(body.goalLevel),
      profile: parseProfile(body.profile),
      selfScores: body.selfScores === undefined ? [] : parseSelfScores(body.selfScores),
      testResults: body.testResults === undefined ? [] : parseTestResults(body.testResults),
      matchScores: body.matchScores === undefined ? [] : parseMatchScores(body.matchScores),
      result: null,
      overallLevel: null,
      confidence: null,
      clientEventId,
      createdAt: now,
      updatedAt: now,
      completedAt: null,
    };
    if (body.complete === true) this.applyCompletion(session);
    this.repo.insert(session);
    return this.toView(session);
  }

  update(profileId: string, id: string, body: AssessmentV2Body): AssessmentV2View {
    const session = this.repo.findById(profileId, id);
    if (!session) throw new AppError(404, "ASSESSMENT_V2_NOT_FOUND", "评估会话不存在");
    if (session.status === "completed") {
      throw new AppError(409, "ASSESSMENT_V2_COMPLETED", "已完成的评估不可修改，请新建一次评估");
    }
    if (body.profile !== undefined) session.profile = { ...session.profile, ...parseProfile(body.profile) };
    if (body.goalLevel !== undefined) session.goalLevel = parseGoalLevel(body.goalLevel);
    if (body.selfScores !== undefined) session.selfScores = parseSelfScores(body.selfScores);
    if (body.testResults !== undefined) session.testResults = parseTestResults(body.testResults);
    if (body.matchScores !== undefined) session.matchScores = parseMatchScores(body.matchScores);
    if (body.complete === true) this.applyCompletion(session);
    session.updatedAt = new Date().toISOString();
    this.repo.update(session);
    return this.toView(session);
  }

  complete(profileId: string, id: string): AssessmentV2View {
    const session = this.repo.findById(profileId, id);
    if (!session) throw new AppError(404, "ASSESSMENT_V2_NOT_FOUND", "评估会话不存在");
    if (session.status === "completed") return this.toView(session);
    this.applyCompletion(session);
    session.updatedAt = new Date().toISOString();
    this.repo.update(session);
    return this.toView(session);
  }

  detail(profileId: string, id: string): AssessmentV2View {
    const session = this.repo.findById(profileId, id);
    if (!session) throw new AppError(404, "ASSESSMENT_V2_NOT_FOUND", "评估会话不存在");
    return this.toView(session);
  }

  history(profileId: string): AssessmentV2View[] {
    return this.repo.list(profileId).filter((item) => item.status === "completed").map((item) => this.toView(item));
  }

  drafts(profileId: string): AssessmentV2View[] {
    return this.repo.list(profileId).filter((item) => item.status === "draft").map((item) => this.toView(item));
  }

  private applyCompletion(session: StoredAssessmentV2): void {
    const result = computeAssessmentV2({
      selfScores: session.selfScores,
      testResults: session.testResults,
      matchScores: session.matchScores,
      goalLevel: session.goalLevel,
    });
    if (!result.skillScores.some((item) => item.evaluated)) {
      throw new AppError(400, "EMPTY_ASSESSMENT", "请至少完成一项自评、实测或实战评分");
    }
    session.status = "completed";
    session.result = result;
    session.overallLevel = result.overallLevel;
    session.confidence = result.confidence;
    session.completedAt = new Date().toISOString();
  }

  private toView(session: StoredAssessmentV2): AssessmentV2View {
    return {
      id: session.id,
      version: session.version,
      status: session.status,
      goalLevel: session.goalLevel,
      profile: session.profile,
      selfScores: session.selfScores,
      testResults: session.testResults,
      matchScores: session.matchScores,
      overallLevel: session.overallLevel,
      confidence: session.confidence,
      result: session.result,
      createdAt: session.createdAt,
      updatedAt: session.updatedAt,
      completedAt: session.completedAt,
    };
  }
}

function parseProfile(raw: unknown): AssessmentProfileV2 {
  if (raw === undefined || raw === null) return {};
  if (typeof raw !== "object") throw new AppError(400, "INVALID_PROFILE", "基础资料格式错误");
  const value = raw as Record<string, unknown>;
  const yearsPlaying = optionalNumber(value.yearsPlaying, 0, 60, "球龄需在 0~60 年之间");
  const weeklySessions = optionalNumber(value.weeklySessions, 0, 21, "每周打球次数需在 0~21 之间");
  return {
    yearsPlaying,
    weeklySessions,
    experience: optionalString(value.experience, 30, "经验描述过长"),
    goal: optionalString(value.goal, 100, "训练目标过长"),
    hasPartner: typeof value.hasPartner === "boolean" ? value.hasPartner : null,
  };
}

function parseGoalLevel(raw: unknown): number | null {
  if (raw === undefined || raw === null || raw === "") return null;
  const level = Number(raw);
  if (!LEVEL_LADDER_V2.includes(level)) {
    throw new AppError(400, "INVALID_GOAL_LEVEL", "目标等级需在 2.0~5.5 之间");
  }
  return level;
}

function parseSelfScores(raw: unknown): SelfScoreV2[] {
  if (!Array.isArray(raw)) throw new AppError(400, "INVALID_SELF_SCORES", "自评数据必须为数组");
  const seen = new Set<string>();
  const result: SelfScoreV2[] = [];
  for (const entry of raw) {
    const value = entry as Record<string, unknown>;
    const skillId = String(value.skillId ?? "");
    if (!ITEM_IDS.has(skillId)) throw new AppError(400, "INVALID_SKILL", "自评包含未知技术项");
    if (seen.has(skillId)) throw new AppError(400, "DUPLICATE_SELF_SCORE", "同一技术项不能重复自评");
    seen.add(skillId);
    const mastery = parseDimension(value.mastery);
    const consistency = parseDimension(value.consistency);
    const application = parseDimension(value.application);
    if (mastery === null && consistency === null && application === null) continue;
    result.push({ skillId, mastery, consistency, application });
  }
  return result;
}

function parseTestResults(raw: unknown): TestResultV2[] {
  if (!Array.isArray(raw)) throw new AppError(400, "INVALID_TEST_RESULTS", "实测数据必须为数组");
  const seen = new Set<string>();
  return raw.map((entry) => {
    const value = entry as Record<string, unknown>;
    const skillId = String(value.skillId ?? "");
    if (!ITEM_IDS.has(skillId)) throw new AppError(400, "INVALID_SKILL", "实测包含未知技术项");
    if (seen.has(skillId)) throw new AppError(400, "DUPLICATE_TEST_RESULT", "同一技术项不能重复提交实测");
    seen.add(skillId);
    const attempts = Number(value.attempts);
    const successes = Number(value.successes);
    const invalidAttempts = value.invalidAttempts === undefined ? 0 : Number(value.invalidAttempts);
    if (!Number.isInteger(attempts) || attempts < 1 || attempts > 200) {
      throw new AppError(400, "INVALID_ATTEMPTS", "尝试次数需为 1~200 的整数");
    }
    if (!Number.isInteger(successes) || successes < 0 || successes > attempts) {
      throw new AppError(400, "INVALID_SUCCESSES", "成功次数需在 0 与尝试次数之间");
    }
    if (!Number.isInteger(invalidAttempts) || invalidAttempts < 0 || invalidAttempts > attempts) {
      throw new AppError(400, "INVALID_INVALID_ATTEMPTS", "无效尝试次数不合法");
    }
    if (successes + invalidAttempts > attempts) {
      throw new AppError(400, "INVALID_TEST_TOTAL", "成功与无效尝试之和不能超过总尝试次数");
    }
    return { skillId, attempts, successes, invalidAttempts };
  });
}

function parseMatchScores(raw: unknown): MatchScoreV2[] {
  if (!Array.isArray(raw)) throw new AppError(400, "INVALID_MATCH_SCORES", "实战评分必须为数组");
  const seen = new Set<string>();
  return raw.map((entry) => {
    const value = entry as Record<string, unknown>;
    const skillId = String(value.skillId ?? "");
    if (!ITEM_IDS.has(skillId)) throw new AppError(400, "INVALID_SKILL", "实战评分包含未知技术项");
    if (seen.has(skillId)) throw new AppError(400, "DUPLICATE_MATCH_SCORE", "同一技术项不能重复实战评分");
    seen.add(skillId);
    const score = Number(value.score);
    if (!Number.isInteger(score) || score < 1 || score > 5) {
      throw new AppError(400, "INVALID_MATCH_SCORE", "实战评分需为 1~5 的整数");
    }
    return { skillId, score };
  });
}

function parseDimension(raw: unknown): number | null {
  if (raw === undefined || raw === null || raw === "") return null;
  const score = Number(raw);
  if (!Number.isInteger(score) || score < 1 || score > 5) {
    throw new AppError(400, "INVALID_SELF_SCORE", "自评分数需为 1~5 的整数");
  }
  return score;
}

function optionalNumber(raw: unknown, min: number, max: number, message: string): number | null {
  if (raw === undefined || raw === null || raw === "") return null;
  const value = Number(raw);
  if (!Number.isFinite(value) || value < min || value > max) throw new AppError(400, "INVALID_PROFILE", message);
  return value;
}

function optionalString(raw: unknown, max: number, message: string): string {
  if (raw === undefined || raw === null) return "";
  if (typeof raw !== "string" || raw.trim().length > max) throw new AppError(400, "INVALID_PROFILE", message);
  return raw.trim();
}
