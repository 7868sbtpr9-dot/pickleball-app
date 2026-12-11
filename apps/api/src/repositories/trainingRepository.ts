import { randomUUID } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import type { Recommendation, TrainingDrill } from "@pickleball/core";

export interface StoredTrainingPlan {
  id: string;
  profileId: string;
  name: string;
  type: "recommended";
  startDate: string;
  endDate: string;
  status: "active" | "completed" | "archived";
  sourceAssessmentId: string;
  availableMinutes: number;
  hasPartner: boolean;
  hasCourt: boolean;
  clientEventId: string;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface StoredTrainingPlanItem {
  id: string;
  planId: string;
  drillId: string;
  skillId: string;
  scheduledDate: string;
  sortOrder: number;
  targetReps: number;
  targetDurationMin: number;
  recommendationReason: string;
  status: "pending" | "completed";
  createdAt: string;
}

export interface StoredPlanWithItems extends StoredTrainingPlan {
  items: StoredTrainingPlanItem[];
}

export interface StoredTrainingSession {
  id: string;
  profileId: string;
  planItemId: string | null;
  drillId: string;
  skillId: string;
  startedAt: string;
  endedAt: string | null;
  status: "active" | "paused" | "completed" | "abandoned";
  completedReps: number;
  successfulReps: number;
  completionRate: number | null;
  subjectiveRating: number | null;
  notes: string;
  durationSeconds: number;
  pausedAt: string | null;
  pausedSeconds: number;
  clientEventId: string;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface SessionEventInput {
  sessionId: string;
  profileId: string;
  action: "start" | "pause" | "resume" | "complete" | "abandon";
  fromStatus: StoredTrainingSession["status"] | null;
  toStatus: StoredTrainingSession["status"];
  payload: unknown;
  clientEventId: string;
  createdAt: string;
}

interface DrillRow {
  id: string;
  skill_id: string;
  name_zh: string;
  name_en: string;
  purpose: string;
  applicable_levels_json: string;
  duration_min: number;
  equipment: string;
  needs_partner: number;
  needs_court: number;
  difficulty: number;
  repetitions: number;
  success_criteria: string;
  common_errors_json: string;
  progression: string | null;
  goal_keywords_json: string;
  status: TrainingDrill["status"];
  version: string;
}

interface PlanRow {
  id: string;
  profile_id: string;
  name: string;
  type: "recommended";
  start_date: string;
  end_date: string;
  status: StoredTrainingPlan["status"];
  source_assessment_id: string;
  available_minutes: number;
  has_partner: number;
  has_court: number;
  client_event_id: string;
  version: number;
  created_at: string;
  updated_at: string;
}

interface PlanItemRow {
  id: string;
  plan_id: string;
  drill_id: string;
  skill_id: string;
  scheduled_date: string;
  sort_order: number;
  target_reps: number;
  target_duration_min: number;
  recommendation_reason: string;
  status: StoredTrainingPlanItem["status"];
  created_at: string;
}

interface SessionRow {
  id: string;
  profile_id: string;
  plan_item_id: string | null;
  drill_id: string;
  skill_id: string;
  started_at: string;
  ended_at: string | null;
  status: StoredTrainingSession["status"];
  completed_reps: number;
  successful_reps: number;
  completion_rate: number | null;
  subjective_rating: number | null;
  notes: string;
  duration_seconds: number;
  paused_at: string | null;
  paused_seconds: number;
  client_event_id: string;
  version: number;
  created_at: string;
  updated_at: string;
}

export class SqliteTrainingRepository {
  constructor(private readonly db: DatabaseSync) {}

  transaction<T>(work: () => T): T {
    this.db.exec("BEGIN IMMEDIATE");
    try {
      const result = work();
      this.db.exec("COMMIT");
      return result;
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }

  listDrills(): TrainingDrill[] {
    const rows = this.db.prepare("SELECT * FROM training_drills ORDER BY skill_id, duration_min, id")
      .all() as unknown as DrillRow[];
    return rows.map((row) => this.mapDrill(row));
  }

  findDrill(id: string): TrainingDrill | undefined {
    const row = this.db.prepare("SELECT * FROM training_drills WHERE id = ?")
      .get(id) as unknown as DrillRow | undefined;
    return row ? this.mapDrill(row) : undefined;
  }

  profileContext(profileId: string): { trainingGoal: string; currentAssessmentId: string | null } | undefined {
    return this.db.prepare("SELECT training_goal AS trainingGoal, current_assessment_id AS currentAssessmentId FROM player_profiles WHERE id = ?")
      .get(profileId) as unknown as { trainingGoal: string; currentAssessmentId: string | null } | undefined;
  }

  findPlanByClientEvent(profileId: string, clientEventId: string): StoredPlanWithItems | undefined {
    const row = this.db.prepare("SELECT * FROM training_plans WHERE profile_id = ? AND client_event_id = ?")
      .get(profileId, clientEventId) as unknown as PlanRow | undefined;
    return row ? this.withItems(mapPlan(row)) : undefined;
  }

  findPlan(id: string, profileId: string): StoredPlanWithItems | undefined {
    const row = this.db.prepare("SELECT * FROM training_plans WHERE id = ? AND profile_id = ?")
      .get(id, profileId) as unknown as PlanRow | undefined;
    return row ? this.withItems(mapPlan(row)) : undefined;
  }

  listPlans(profileId: string): StoredPlanWithItems[] {
    const rows = this.db.prepare("SELECT * FROM training_plans WHERE profile_id = ? ORDER BY created_at DESC, id DESC")
      .all(profileId) as unknown as PlanRow[];
    return rows.map((row) => this.withItems(mapPlan(row)));
  }

  findPlanItem(id: string, profileId: string): StoredTrainingPlanItem | undefined {
    const row = this.db.prepare(`
      SELECT item.* FROM training_plan_items item
      JOIN training_plans plan ON plan.id = item.plan_id
      WHERE item.id = ? AND plan.profile_id = ?
    `).get(id, profileId) as unknown as PlanItemRow | undefined;
    return row ? mapPlanItem(row) : undefined;
  }

  archiveActivePlans(profileId: string, updatedAt: string): void {
    this.db.prepare(`
      UPDATE training_plans SET status = 'archived', version = version + 1, updated_at = ?
      WHERE profile_id = ? AND status = 'active'
    `).run(updatedAt, profileId);
  }

  insertPlan(
    plan: StoredTrainingPlan,    items: readonly StoredTrainingPlanItem[],
    recommendations: readonly (Recommendation & { id: string; priority: number })[],
  ): void {
    this.db.prepare(`
      INSERT INTO training_plans(
        id, profile_id, name, type, start_date, end_date, status,
        source_assessment_id, available_minutes, has_partner, has_court,
        client_event_id, version, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      plan.id, plan.profileId, plan.name, plan.type, plan.startDate, plan.endDate, plan.status,
      plan.sourceAssessmentId, plan.availableMinutes, plan.hasPartner ? 1 : 0, plan.hasCourt ? 1 : 0,
      plan.clientEventId, plan.version, plan.createdAt, plan.updatedAt,
    );
    const insertItem = this.db.prepare(`
      INSERT INTO training_plan_items(
        id, plan_id, drill_id, skill_id, scheduled_date, sort_order,
        target_reps, target_duration_min, recommendation_reason, status, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const item of items) insertItem.run(
      item.id, item.planId, item.drillId, item.skillId, item.scheduledDate, item.sortOrder,
      item.targetReps, item.targetDurationMin, item.recommendationReason, item.status, item.createdAt,
    );
    const insertRecommendation = this.db.prepare(`
      INSERT INTO recommendations(
        id, profile_id, plan_id, type, target_id, reason, rule_key,
        payload_json, priority, score, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const recommendation of recommendations) insertRecommendation.run(
      recommendation.id, plan.profileId, plan.id, "drill", recommendation.drillId,
      recommendation.reason, recommendation.ruleKey,
      JSON.stringify({ skillId: recommendation.skillId, sourceAssessmentId: plan.sourceAssessmentId }),
      recommendation.priority, recommendation.score, plan.createdAt,
    );
  }

  findOpenSessionForPlanItem(planItemId: string, profileId: string): StoredTrainingSession | undefined {
    const row = this.db.prepare(`
      SELECT * FROM training_sessions
      WHERE plan_item_id = ? AND profile_id = ? AND status IN ('active', 'paused')
      ORDER BY created_at DESC LIMIT 1
    `).get(planItemId, profileId) as unknown as SessionRow | undefined;
    return row ? mapSession(row) : undefined;
  }

  findSessionByClientEvent(profileId: string, clientEventId: string): StoredTrainingSession | undefined {
    const row = this.db.prepare("SELECT * FROM training_sessions WHERE profile_id = ? AND client_event_id = ?")
      .get(profileId, clientEventId) as unknown as SessionRow | undefined;
    return row ? mapSession(row) : undefined;
  }

  findSession(id: string, profileId: string): StoredTrainingSession | undefined {
    const row = this.db.prepare("SELECT * FROM training_sessions WHERE id = ? AND profile_id = ?")
      .get(id, profileId) as unknown as SessionRow | undefined;
    return row ? mapSession(row) : undefined;
  }

  listSessions(profileId: string): StoredTrainingSession[] {
    const rows = this.db.prepare("SELECT * FROM training_sessions WHERE profile_id = ? ORDER BY started_at ASC, id ASC")
      .all(profileId) as unknown as SessionRow[];
    return rows.map(mapSession);
  }

  hasSessionEvent(sessionId: string, clientEventId: string): boolean {
    return Boolean(this.db.prepare("SELECT 1 FROM training_session_events WHERE session_id = ? AND client_event_id = ?")
      .get(sessionId, clientEventId));
  }

  insertSession(session: StoredTrainingSession): void {
    this.db.prepare(`
      INSERT INTO training_sessions(
        id, profile_id, plan_item_id, drill_id, skill_id, started_at, ended_at,
        status, completed_reps, successful_reps, completion_rate, subjective_rating,
        notes, duration_seconds, paused_at, paused_seconds, client_event_id,
        version, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      session.id, session.profileId, session.planItemId, session.drillId, session.skillId,
      session.startedAt, session.endedAt, session.status, session.completedReps,
      session.successfulReps, session.completionRate, session.subjectiveRating,
      session.notes, session.durationSeconds, session.pausedAt, session.pausedSeconds,
      session.clientEventId, session.version, session.createdAt, session.updatedAt,
    );
    this.recordEvent({
      sessionId: session.id,
      profileId: session.profileId,
      action: "start",
      fromStatus: null,
      toStatus: "active",
      payload: { drillId: session.drillId, planItemId: session.planItemId },
      clientEventId: session.clientEventId,
      createdAt: session.createdAt,
    });
  }

  updateSession(session: StoredTrainingSession, expectedVersion: number): boolean {
    const result = this.db.prepare(`
      UPDATE training_sessions SET
        ended_at = ?, status = ?, completed_reps = ?, successful_reps = ?,
        completion_rate = ?, subjective_rating = ?, notes = ?, duration_seconds = ?,
        paused_at = ?, paused_seconds = ?, version = ?, updated_at = ?
      WHERE id = ? AND profile_id = ? AND version = ?
    `).run(
      session.endedAt, session.status, session.completedReps, session.successfulReps,
      session.completionRate, session.subjectiveRating, session.notes, session.durationSeconds,
      session.pausedAt, session.pausedSeconds, session.version, session.updatedAt,
      session.id, session.profileId, expectedVersion,
    );
    return result.changes === 1;
  }

  recordEvent(event: SessionEventInput): void {
    this.db.prepare(`
      INSERT INTO training_session_events(
        id, session_id, profile_id, action, from_status, to_status,
        payload_json, client_event_id, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      randomUUID(), event.sessionId, event.profileId, event.action, event.fromStatus,
      event.toStatus, JSON.stringify(event.payload), event.clientEventId, event.createdAt,
    );
  }

  insertCompletionResults(session: StoredTrainingSession): void {
    const insert = this.db.prepare(`
      INSERT INTO training_session_results(id, session_id, skill_id, metric, value, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    const metrics = {
      completed_reps: session.completedReps,
      successful_reps: session.successfulReps,
      success_rate: session.successfulReps / session.completedReps,
      completion_rate: session.completionRate!,
      subjective_rating: session.subjectiveRating!,
      duration_seconds: session.durationSeconds,
    };
    for (const [metric, value] of Object.entries(metrics)) {
      insert.run(randomUUID(), session.id, session.skillId, metric, value, session.endedAt!);
    }
  }

  completePlanItem(planItemId: string): void {
    this.db.prepare("UPDATE training_plan_items SET status = 'completed' WHERE id = ?").run(planItemId);
  }

  refreshPlanStatus(planId: string, updatedAt: string): void {
    this.db.prepare(`
      UPDATE training_plans SET status = 'completed', version = version + 1, updated_at = ?
      WHERE id = ? AND status = 'active' AND NOT EXISTS (
        SELECT 1 FROM training_plan_items WHERE plan_id = ? AND status != 'completed'
      )
    `).run(updatedAt, planId, planId);
  }

  private withItems(plan: StoredTrainingPlan): StoredPlanWithItems {
    const rows = this.db.prepare(`
      SELECT * FROM training_plan_items WHERE plan_id = ?
      ORDER BY scheduled_date, sort_order, id
    `).all(plan.id) as unknown as PlanItemRow[];
    return { ...plan, items: rows.map(mapPlanItem) };
  }

  private mapDrill(row: DrillRow): TrainingDrill {
    const steps = this.db.prepare("SELECT * FROM drill_steps WHERE drill_id = ? ORDER BY sort_order")
      .all(row.id) as unknown as {
        id: string;
        sort_order: number;
        instruction: string;
        duration_min: number;
        repetitions: number | null;
      }[];
    return {
      id: row.id,
      skillId: row.skill_id,
      name: row.name_zh,
      nameZh: row.name_zh,
      nameEn: row.name_en,
      purpose: row.purpose,
      applicableLevels: JSON.parse(row.applicable_levels_json) as string[],
      durationMin: row.duration_min,
      equipment: row.equipment,
      needsPartner: Boolean(row.needs_partner),
      needsCourt: Boolean(row.needs_court),
      difficulty: row.difficulty,
      repetitions: row.repetitions,
      successCriteria: row.success_criteria,
      commonErrors: JSON.parse(row.common_errors_json) as string[],
      ...(row.progression ? { progression: row.progression } : {}),
      goalKeywords: JSON.parse(row.goal_keywords_json) as string[],
      steps: steps.map((step) => ({
        id: step.id,
        sortOrder: step.sort_order,
        instruction: step.instruction,
        durationMin: step.duration_min,
        ...(step.repetitions === null ? {} : { repetitions: step.repetitions }),
      })),
      status: row.status,
      version: row.version,
    };
  }
}

function mapPlan(row: PlanRow): StoredTrainingPlan {
  return {
    id: row.id,
    profileId: row.profile_id,
    name: row.name,
    type: row.type,
    startDate: row.start_date,
    endDate: row.end_date,
    status: row.status,
    sourceAssessmentId: row.source_assessment_id,
    availableMinutes: row.available_minutes,
    hasPartner: Boolean(row.has_partner),
    hasCourt: Boolean(row.has_court),
    clientEventId: row.client_event_id,
    version: row.version,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapPlanItem(row: PlanItemRow): StoredTrainingPlanItem {
  return {
    id: row.id,
    planId: row.plan_id,
    drillId: row.drill_id,
    skillId: row.skill_id,
    scheduledDate: row.scheduled_date,
    sortOrder: row.sort_order,
    targetReps: row.target_reps,
    targetDurationMin: row.target_duration_min,
    recommendationReason: row.recommendation_reason,
    status: row.status,
    createdAt: row.created_at,
  };
}

function mapSession(row: SessionRow): StoredTrainingSession {
  return {
    id: row.id,
    profileId: row.profile_id,
    planItemId: row.plan_item_id,
    drillId: row.drill_id,
    skillId: row.skill_id,
    startedAt: row.started_at,
    endedAt: row.ended_at,
    status: row.status,
    completedReps: row.completed_reps,
    successfulReps: row.successful_reps,
    completionRate: row.completion_rate,
    subjectiveRating: row.subjective_rating,
    notes: row.notes,
    durationSeconds: row.duration_seconds,
    pausedAt: row.paused_at,
    pausedSeconds: row.paused_seconds,
    clientEventId: row.client_event_id,
    version: row.version,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
