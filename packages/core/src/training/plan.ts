import type { Recommendation, TrainingDrill } from "../domain/types.js";

export interface GeneratedTrainingPlanItem {
  drillId: string;
  skillId: string;
  scheduledDate: string;
  sortOrder: number;
  targetReps: number;
  targetDurationMin: number;
  recommendationReason: string;
}

export interface PlanGenerationOptions {
  /** ISO calendar date (YYYY-MM-DD). */
  startDate: string;
  availableMinutes: number;
  horizonDays?: number;
}

/**
 * Builds a deterministic, feasible plan without exceeding either the daily
 * time budget or repeating the same skill on one day.
 */
export function generateTrainingPlan(
  recommendations: readonly Recommendation[],
  drills: readonly TrainingDrill[],
  options: PlanGenerationOptions,
): GeneratedTrainingPlanItem[] {
  const horizonDays = options.horizonDays ?? 1;
  if (!Number.isInteger(horizonDays) || horizonDays < 1 || horizonDays > 7) {
    throw new RangeError("horizonDays must be an integer from 1 to 7");
  }
  if (!Number.isInteger(options.availableMinutes) || options.availableMinutes < 1) {
    throw new RangeError("availableMinutes must be a positive integer");
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(options.startDate) || !Number.isFinite(Date.parse(`${options.startDate}T00:00:00.000Z`))) {
    throw new RangeError("startDate must be a valid YYYY-MM-DD date");
  }

  const drillById = new Map(drills.map((drill) => [drill.id, drill]));
  const days = Array.from({ length: horizonDays }, (_, index) => ({
    remainingMinutes: options.availableMinutes,
    skillIds: new Set<string>(),
    items: [] as GeneratedTrainingPlanItem[],
    date: addCalendarDays(options.startDate, index),
  }));
  const ordered = [...recommendations].sort((a, b) => b.score - a.score || a.drillId.localeCompare(b.drillId));

  for (const recommendation of ordered) {
    const drill = drillById.get(recommendation.drillId);
    if (!drill || drill.status !== "published") continue;
    const day = days.find((candidate) =>
      candidate.remainingMinutes >= drill.durationMin && !candidate.skillIds.has(drill.skillId),
    );
    if (!day) continue;

    day.remainingMinutes -= drill.durationMin;
    day.skillIds.add(drill.skillId);
    day.items.push({
      drillId: drill.id,
      skillId: drill.skillId,
      scheduledDate: day.date,
      sortOrder: day.items.length + 1,
      targetReps: drill.repetitions,
      targetDurationMin: drill.durationMin,
      recommendationReason: recommendation.reason,
    });
  }

  return days.flatMap((day) => day.items);
}

function addCalendarDays(date: string, amount: number): string {
  const value = new Date(`${date}T00:00:00.000Z`);
  value.setUTCDate(value.getUTCDate() + amount);
  return value.toISOString().slice(0, 10);
}
