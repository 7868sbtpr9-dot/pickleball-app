import { randomUUID } from "node:crypto";
import {
  RATING_CONFIG_V1,
  SKILLS,
  computeTrainingAnalytics,
  generateTrainingPlan,
  recommendDrills,
  type Recommendation,
  type RecommendationContext,
  type SkillState,
  type TrainingDrill,
} from "@pickleball/core";
import { AppError } from "../errors.js";
import type { SqliteAssessmentRepository, StoredAssessment } from "../repositories/assessmentRepository.js";
import {
  SqliteTrainingRepository,
  type StoredPlanWithItems,
  type StoredTrainingPlan,
  type StoredTrainingPlanItem,
  type StoredTrainingSession,
} from "../repositories/trainingRepository.js";

export interface TrainingContextInput {
  availableMinutes?: unknown;
  hasPartner?: unknown;
  hasCourt?: unknown;
}

export interface RecommendationView extends Recommendation {
  drill: TrainingDrill;
}

export interface TrainingPlanItemView extends StoredTrainingPlanItem {
  drill: TrainingDrill;
}

export interface TrainingPlanView extends Omit<StoredPlanWithItems, "items" | "profileId" | "clientEventId"> {
  items: TrainingPlanItemView[];
}

export interface TrainingSessionView extends Omit<StoredTrainingSession, "profileId" | "clientEventId" | "pausedAt" | "pausedSeconds"> {
  drill: TrainingDrill;
}

const KEY_SKILL_IDS = new Set(RATING_CONFIG_V1.levelRequirements.flatMap((level) => Object.keys(level.keySkills)));

export class TrainingService {
  constructor(
    private readonly repo: SqliteTrainingRepository,
    private readonly assessments: SqliteAssessmentRepository,
  ) {}

  listDrills(query: { skill?: unknown; level?: unknown; needsPartner?: unknown; q?: unknown }): TrainingDrill[] {
    const needsPartner = optionalBoolean(query.needsPartner, "needsPartner");
    const skill = optionalString(query.skill, "skill", 100);
    const level = optionalString(query.level, "level", 20);
    const q = optionalString(query.q, "q", 100)?.toLocaleLowerCase();
    return this.repo.listDrills().filter((drill) => {
      if (drill.status !== "published") return false;
      if (skill && drill.skillId !== skill) return false;
      if (level && !drill.applicableLevels.includes(level)) return false;
      if (needsPartner !== undefined && drill.needsPartner !== needsPartner) return false;
      if (q && !`${drill.nameZh} ${drill.nameEn} ${drill.purpose}`.toLocaleLowerCase().includes(q)) return false;
      return true;
    });
  }

  drill(id: string): TrainingDrill {
    const drill = this.repo.findDrill(id);
    if (!drill || drill.status !== "published") throw new AppError(404, "DRILL_NOT_FOUND", "训练内容不存在");
    return drill;
  }

  recommendations(profileId: string, input: TrainingContextInput) {
    const context = validateContext(input);
    const { assessment, items } = this.buildRecommendations(profileId, context);
    return {
      assessmentId: assessment.id,
      generatedAt: new Date().toISOString(),
      context,
      items,
    };
  }

  generatePlan(profileId: string, input: TrainingContextInput & { horizonDays?: unknown; startDate?: unknown }, clientEventId: string): TrainingPlanView {
    const duplicate = this.repo.findPlanByClientEvent(profileId, clientEventId);
    if (duplicate) return this.toPlanView(duplicate);
    const context = validateContext(input);
    const horizonDays = integerInRange(input.horizonDays ?? 1, "horizonDays", 1, 7);
    const startDate = parseStartDate(input.startDate);
    const { assessment, items: recommendations } = this.buildRecommendations(profileId, context);
    const generated = generateTrainingPlan(recommendations, this.repo.listDrills(), {
      startDate,
      availableMinutes: context.availableMinutes,
      horizonDays,
    });
    if (!generated.length) {
      throw new AppError(422, "NO_FEASIBLE_PLAN", "当前条件下无法排入完整训练，请增加时间或调整场地与搭档条件");
    }

    return this.repo.transaction(() => {
      const existing = this.repo.findPlanByClientEvent(profileId, clientEventId);
      if (existing) return this.toPlanView(existing);
      const now = new Date().toISOString();
      const planId = randomUUID();
      this.repo.archiveActivePlans(profileId, now);
      const plan: StoredTrainingPlan = {
        id: planId,
        profileId,
        name: horizonDays === 1 ? "今日个性化训练" : `${horizonDays} 天个性化训练`,
        type: "recommended",
        startDate,
        endDate: generated[generated.length - 1].scheduledDate,
        status: "active",
        sourceAssessmentId: assessment.id,
        availableMinutes: context.availableMinutes,
        hasPartner: context.hasPartner,
        hasCourt: context.hasCourt,
        clientEventId,
        version: 1,
        createdAt: now,
        updatedAt: now,
      };
      const items: StoredTrainingPlanItem[] = generated.map((item) => ({
        ...item,
        id: randomUUID(),
        planId,
        status: "pending",
        createdAt: now,
      }));
      this.repo.insertPlan(plan, items, recommendations.map((recommendation, index) => ({
        ...recommendation,
        id: randomUUID(),
        priority: index + 1,
      })));
      return this.toPlanView(this.repo.findPlan(planId, profileId)!);
    });
  }

  plans(profileId: string): TrainingPlanView[] {
    return this.repo.listPlans(profileId).map((plan) => this.toPlanView(plan));
  }

  plan(id: string, profileId: string): TrainingPlanView {
    const plan = this.repo.findPlan(id, profileId);
    if (!plan) throw new AppError(404, "PLAN_NOT_FOUND", "训练计划不存在");
    return this.toPlanView(plan);
  }

  startSession(profileId: string, body: { planItemId?: unknown; drillId?: unknown }, clientEventId: string): TrainingSessionView {
    const existing = this.repo.findSessionByClientEvent(profileId, clientEventId);
    if (existing) return this.toSessionView(existing);
    const planItemId = optionalString(body.planItemId, "planItemId", 100);
    let drillId = optionalString(body.drillId, "drillId", 100);
    if (!planItemId && !drillId) throw new AppError(400, "DRILL_REQUIRED", "请选择计划训练或训练动作");

    return this.repo.transaction(() => {
      const duplicate = this.repo.findSessionByClientEvent(profileId, clientEventId);
      if (duplicate) return this.toSessionView(duplicate);
      if (planItemId) {
        const item = this.repo.findPlanItem(planItemId, profileId);
        if (!item) throw new AppError(404, "PLAN_ITEM_NOT_FOUND", "计划训练不存在");
        if (item.status === "completed") throw new AppError(409, "PLAN_ITEM_COMPLETED", "该计划训练已完成");
        if (drillId && drillId !== item.drillId) throw new AppError(400, "PLAN_ITEM_DRILL_MISMATCH", "计划项与训练动作不一致");
        if (this.repo.findOpenSessionForPlanItem(planItemId, profileId)) {
          throw new AppError(409, "OPEN_SESSION_EXISTS", "该训练已有未完成的执行记录");
        }
        drillId = item.drillId;
      }
      const drill = this.drill(drillId!);
      const now = new Date().toISOString();
      const session: StoredTrainingSession = {
        id: randomUUID(),
        profileId,
        planItemId: planItemId ?? null,
        drillId: drill.id,
        skillId: drill.skillId,
        startedAt: now,
        endedAt: null,
        status: "active",
        completedReps: 0,
        successfulReps: 0,
        completionRate: null,
        subjectiveRating: null,
        notes: "",
        durationSeconds: 0,
        pausedAt: null,
        pausedSeconds: 0,
        clientEventId,
        version: 1,
        createdAt: now,
        updatedAt: now,
      };
      this.repo.insertSession(session);
      return this.toSessionView(session);
    });
  }

  changeSessionStatus(profileId: string, id: string, action: unknown, clientEventId: string): TrainingSessionView {
    if (action !== "pause" && action !== "resume" && action !== "abandon") {
      throw new AppError(400, "INVALID_SESSION_ACTION", "action 仅支持 pause、resume 或 abandon");
    }
    return this.repo.transaction(() => {
      const current = this.repo.findSession(id, profileId);
      if (!current) throw new AppError(404, "SESSION_NOT_FOUND", "训练执行记录不存在");
      if (this.repo.hasSessionEvent(id, clientEventId)) return this.toSessionView(current);
      if (action === "pause" && current.status !== "active" || action === "resume" && current.status !== "paused") {
        throw new AppError(409, "INVALID_SESSION_TRANSITION", `当前状态 ${current.status} 不能执行 ${action}`);
      }
      if (action === "abandon" && current.status !== "active" && current.status !== "paused") {
        throw new AppError(409, "INVALID_SESSION_TRANSITION", `当前状态 ${current.status} 不能放弃`);
      }
      const now = new Date();
      const nextStatus = action === "pause" ? "paused" : action === "resume" ? "active" : "abandoned";
      const pausedSeconds = current.pausedSeconds + (current.pausedAt ? elapsedSeconds(current.pausedAt, now) : 0);
      const updated: StoredTrainingSession = {
        ...current,
        status: nextStatus,
        endedAt: action === "abandon" ? now.toISOString() : current.endedAt,
        durationSeconds: action === "abandon"
          ? Math.max(0, elapsedSeconds(current.startedAt, now) - pausedSeconds)
          : current.durationSeconds,
        pausedAt: action === "pause" ? now.toISOString() : null,
        pausedSeconds,
        version: current.version + 1,
        updatedAt: now.toISOString(),
      };
      this.saveSessionUpdate(updated, current.version);
      this.repo.recordEvent({
        sessionId: id,
        profileId,
        action,
        fromStatus: current.status,
        toStatus: nextStatus,
        payload: {},
        clientEventId,
        createdAt: updated.updatedAt,
      });
      return this.toSessionView(updated);
    });
  }

  completeSession(
    profileId: string,
    id: string,
    body: { completedReps?: unknown; successfulReps?: unknown; subjectiveRating?: unknown; notes?: unknown },
    clientEventId: string,
  ): TrainingSessionView {
    return this.repo.transaction(() => {
      const current = this.repo.findSession(id, profileId);
      if (!current) throw new AppError(404, "SESSION_NOT_FOUND", "训练执行记录不存在");
      if (this.repo.hasSessionEvent(id, clientEventId)) return this.toSessionView(current);
      if (current.status === "completed") throw new AppError(409, "SESSION_ALREADY_COMPLETED", "该训练已完成，请勿重复打卡");
      if (current.status === "abandoned") throw new AppError(409, "SESSION_ABANDONED", "本次执行已放弃，请重新开始训练");
      const completedReps = integerInRange(body.completedReps, "completedReps", 1, 100000);
      const successfulReps = integerInRange(body.successfulReps, "successfulReps", 0, completedReps);
      const subjectiveRating = integerInRange(body.subjectiveRating, "subjectiveRating", 1, 5);
      const notes = typeof body.notes === "string" ? body.notes.trim() : "";
      if (notes.length > 500) throw new AppError(400, "INVALID_NOTES", "训练备注不能超过 500 字");
      const now = new Date();
      const planItem = current.planItemId ? this.repo.findPlanItem(current.planItemId, profileId) : undefined;
      if (current.planItemId && !planItem) throw new AppError(404, "PLAN_ITEM_NOT_FOUND", "计划训练不存在");
      const pausedSeconds = current.pausedSeconds + (current.pausedAt ? elapsedSeconds(current.pausedAt, now) : 0);
      const durationSeconds = Math.max(0, elapsedSeconds(current.startedAt, now) - pausedSeconds);
      const updated: StoredTrainingSession = {
        ...current,
        status: "completed",
        endedAt: now.toISOString(),
        completedReps,
        successfulReps,
        completionRate: planItem ? Math.min(1, completedReps / planItem.targetReps) : 1,
        subjectiveRating,
        notes,
        durationSeconds,
        pausedAt: null,
        pausedSeconds,
        version: current.version + 1,
        updatedAt: now.toISOString(),
      };
      this.saveSessionUpdate(updated, current.version);
      this.repo.insertCompletionResults(updated);
      this.repo.recordEvent({
        sessionId: id,
        profileId,
        action: "complete",
        fromStatus: current.status,
        toStatus: "completed",
        payload: { completedReps, successfulReps, subjectiveRating, notes },
        clientEventId,
        createdAt: updated.updatedAt,
      });
      if (planItem) {
        this.repo.completePlanItem(planItem.id);
        this.repo.refreshPlanStatus(planItem.planId, updated.updatedAt);
      }
      return this.toSessionView(updated);
    });
  }

  sessions(profileId: string): TrainingSessionView[] {
    return this.repo.listSessions(profileId).reverse().map((session) => this.toSessionView(session));
  }

  analytics(profileId: string, rawRangeDays?: unknown) {
    const rangeDays = integerInRange(rawRangeDays ?? 30, "rangeDays", 1, 365);
    const cutoff = new Date(Date.now() - rangeDays * 24 * 60 * 60 * 1000).toISOString();
    const sessions = this.repo.listSessions(profileId).filter((session) =>
      (session.endedAt ?? session.startedAt) >= cutoff,
    );
    const assessments = this.assessments.listAssessments(profileId)
      .filter((assessment) => assessment.createdAt >= cutoff)
      .map((assessment) => ({
        id: assessment.id,
        createdAt: assessment.createdAt,
        overallRating: assessment.overallRating,
        skillScores: averageSkillScores(this.assessments.listInputs(assessment.id)),
      }));
    const result = computeTrainingAnalytics(sessions.map((session) => ({
      id: session.id,
      skillId: session.skillId,
      status: session.status,
      completedAt: session.endedAt,
      completedReps: session.completedReps,
      successfulReps: session.successfulReps,
      durationSeconds: session.durationSeconds,
    })), assessments);
    const latestAssessment = this.assessments.listAssessments(profileId)[0];
    const lowestSuccess = [...result.successTrends].sort((a, b) =>
      a.successfulReps / a.totalReps - b.successfulReps / b.totalReps || a.skillId.localeCompare(b.skillId),
    )[0];
    const focusSkillId = latestAssessment?.result.weaknesses[0]?.skillId ?? lowestSuccess?.skillId ?? null;
    return {
      rangeDays,
      ...result,
      abilityChanges: result.abilityChanges.map((item) => ({ ...item, ...skillNames(item.skillId) })),
      successTrends: result.successTrends.map((item) => ({ ...item, ...skillNames(item.skillId) })),
      mostImprovedSkill: result.mostImprovedSkillId ? {
        skillId: result.mostImprovedSkillId,
        ...skillNames(result.mostImprovedSkillId),
      } : null,
      focusSkill: focusSkillId ? {
        skillId: focusSkillId,
        ...skillNames(focusSkillId),
        reason: latestAssessment?.result.weaknesses.length
          ? "最新能力报告仍将其列为短板，建议优先巩固。"
          : "近期训练成功率相对较低，建议复查动作并增加有效练习。",
      } : null,
    };
  }

  private buildRecommendations(profileId: string, context: RecommendationContext): {
    assessment: StoredAssessment;
    items: RecommendationView[];
  } {
    const profile = this.repo.profileContext(profileId);
    if (!profile?.currentAssessmentId) {
      throw new AppError(409, "ASSESSMENT_REQUIRED", "请先完成能力自评，再生成个性化训练");
    }
    const assessment = this.assessments.findAssessment(profile.currentAssessmentId, profileId);
    if (!assessment) throw new AppError(409, "ASSESSMENT_REQUIRED", "最新能力报告不可用，请重新完成评估");
    const drills = this.repo.listDrills().filter((drill) => drill.status === "published");
    const states = this.skillStates(profileId, assessment);
    const recommendations = recommendDrills(drills, states, { ...context, goal: profile.trainingGoal }, undefined, 8);
    if (!recommendations.length) {
      throw new AppError(422, "NO_RECOMMENDATIONS", "当前场地与搭档条件下暂无适合的训练");
    }
    const drillById = new Map(drills.map((drill) => [drill.id, drill]));
    return {
      assessment,
      items: recommendations.map((recommendation) => ({
        ...recommendation,
        reason: humanizeReason(recommendation.reason),
        drill: drillById.get(recommendation.drillId)!,
      })),
    };
  }

  private skillStates(profileId: string, assessment: StoredAssessment): SkillState[] {
    const inputs = this.assessments.listInputs(assessment.id);
    const scores = averageSkillScores(inputs);
    const weaknesses = new Map(assessment.result.weaknesses.map((item) => [item.skillId, item.shortfall]));
    const sessions = this.repo.listSessions(profileId).filter((session) => session.status === "completed" && session.endedAt);
    const now = Date.now();
    return scores.map(({ skillId, score }) => {
      const recent = sessions.filter((session) => session.skillId === skillId);
      const totalReps = recent.reduce((sum, session) => sum + session.completedReps, 0);
      const successfulReps = recent.reduce((sum, session) => sum + session.successfulReps, 0);
      const latest = recent[recent.length - 1];
      return {
        skillId,
        score: (score - 1) / 4,
        shortfall: weaknesses.get(skillId) ?? 0,
        isKey: KEY_SKILL_IDS.has(skillId),
        ...(totalReps ? { recentSuccessRate: successfulReps / totalReps } : {}),
        ...(latest?.endedAt ? { lastPracticedDaysAgo: Math.max(0, Math.floor((now - Date.parse(latest.endedAt)) / 86400000)) } : {}),
      };
    });
  }

  private toPlanView(plan: StoredPlanWithItems): TrainingPlanView {
    const { profileId: _profileId, clientEventId: _clientEventId, ...publicPlan } = plan;
    return {
      ...publicPlan,
      items: plan.items.map((item) => ({ ...item, drill: this.drill(item.drillId) })),
    };
  }

  private toSessionView(session: StoredTrainingSession): TrainingSessionView {
    const {
      profileId: _profileId,
      clientEventId: _clientEventId,
      pausedAt: _pausedAt,
      pausedSeconds: _pausedSeconds,
      ...publicSession
    } = session;
    return { ...publicSession, drill: this.drill(session.drillId) };
  }

  private saveSessionUpdate(session: StoredTrainingSession, expectedVersion: number): void {
    if (!this.repo.updateSession(session, expectedVersion)) {
      throw new AppError(409, "SESSION_VERSION_CONFLICT", "训练状态已被其他操作更新，请刷新后重试");
    }
  }
}

function validateContext(input: TrainingContextInput): RecommendationContext {
  return {
    availableMinutes: integerInRange(input.availableMinutes ?? 30, "availableMinutes", 5, 240),
    hasPartner: booleanValue(input.hasPartner ?? true, "hasPartner"),
    hasCourt: booleanValue(input.hasCourt ?? true, "hasCourt"),
  };
}

function integerInRange(value: unknown, field: string, min: number, max: number): number {
  const parsed = typeof value === "number" ? value : typeof value === "string" && value.trim() ? Number(value) : Number.NaN;
  if (!Number.isInteger(parsed) || parsed < min || parsed > max) {
    throw new AppError(400, "INVALID_TRAINING_INPUT", `${field} 需为 ${min}~${max} 的整数`);
  }
  return parsed;
}

function booleanValue(value: unknown, field: string): boolean {
  if (value === true || value === "true") return true;
  if (value === false || value === "false") return false;
  throw new AppError(400, "INVALID_TRAINING_INPUT", `${field} 需为布尔值`);
}

function optionalBoolean(value: unknown, field: string): boolean | undefined {
  return value === undefined ? undefined : booleanValue(value, field);
}

function optionalString(value: unknown, field: string, maxLength: number): string | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== "string" || !value.trim() || value.trim().length > maxLength) {
    throw new AppError(400, "INVALID_TRAINING_INPUT", `${field} 格式无效`);
  }
  return value.trim();
}

function parseStartDate(value: unknown): string {
  if (value === undefined) return new Date().toISOString().slice(0, 10);
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(Date.parse(`${value}T00:00:00.000Z`))) {
    throw new AppError(400, "INVALID_START_DATE", "startDate 需为有效的 YYYY-MM-DD 日期");
  }
  return value;
}

function averageSkillScores(inputs: ReturnType<SqliteAssessmentRepository["listInputs"]>): { skillId: string; score: number }[] {
  const bySkill = new Map<string, { total: number; count: number }>();
  for (const input of inputs) {
    const current = bySkill.get(input.skillId) ?? { total: 0, count: 0 };
    current.total += input.score;
    current.count += 1;
    bySkill.set(input.skillId, current);
  }
  return [...bySkill.entries()].map(([skillId, value]) => ({
    skillId,
    score: value.total / value.count,
  })).sort((a, b) => a.skillId.localeCompare(b.skillId));
}

function humanizeReason(reason: string): string {
  let text = reason;
  for (const skill of SKILLS) text = text.replaceAll(skill.id, `${skill.nameZh}（${skill.nameEn}）`);
  return text;
}

function skillNames(skillId: string): { skillNameZh: string; skillNameEn: string } {
  const skill = SKILLS.find((item) => item.id === skillId);
  return { skillNameZh: skill?.nameZh ?? skillId, skillNameEn: skill?.nameEn ?? skillId };
}

function elapsedSeconds(from: string, to: Date): number {
  return Math.max(0, Math.floor((to.getTime() - Date.parse(from)) / 1000));
}
