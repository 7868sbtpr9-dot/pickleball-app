export interface TrainingSessionMetric {
  id: string;
  skillId: string;
  status: "active" | "paused" | "completed" | "abandoned";
  completedAt: string | null;
  completedReps: number;
  successfulReps: number;
  durationSeconds: number;
}

export interface AssessmentMetric {
  id: string;
  createdAt: string;
  overallRating: number;
  /** Scores use the shared 1..5 assessment scale. */
  skillScores: { skillId: string; score: number }[];
}

export interface TrainingAnalytics {
  totalSessions: number;
  completedSessions: number;
  completionRate: number;
  totalDurationMin: number;
  totalReps: number;
  overallSuccessRate: number | null;
  ratingChange: { first: number; latest: number; change: number } | null;
  abilityChanges: {
    skillId: string;
    firstScore: number;
    latestScore: number;
    change: number;
    sampleSize: number;
  }[];
  successTrends: {
    skillId: string;
    firstSuccessRate: number;
    latestSuccessRate: number;
    change: number;
    totalReps: number;
    successfulReps: number;
    points: { sessionId: string; completedAt: string; successRate: number }[];
  }[];
  mostImprovedSkillId: string | null;
}

/** Pure aggregation shared by API responses and rule tests. */
export function computeTrainingAnalytics(
  sessions: readonly TrainingSessionMetric[],
  assessments: readonly AssessmentMetric[],
): TrainingAnalytics {
  const completed = sessions
    .filter((session) => session.status === "completed" && session.completedAt)
    .sort(compareByCompletedAt);
  const totalReps = completed.reduce((sum, session) => sum + session.completedReps, 0);
  const successfulReps = completed.reduce((sum, session) => sum + session.successfulReps, 0);
  const orderedAssessments = [...assessments].sort((a, b) =>
    a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id),
  );

  const abilityBySkill = new Map<string, { score: number; createdAt: string; assessmentId: string }[]>();
  for (const assessment of orderedAssessments) {
    for (const item of assessment.skillScores) {
      const entries = abilityBySkill.get(item.skillId) ?? [];
      entries.push({ score: item.score, createdAt: assessment.createdAt, assessmentId: assessment.id });
      abilityBySkill.set(item.skillId, entries);
    }
  }
  const abilityChanges = [...abilityBySkill.entries()].map(([skillId, entries]) => {
    const first = entries[0];
    const latest = entries[entries.length - 1];
    return {
      skillId,
      firstScore: first.score,
      latestScore: latest.score,
      change: latest.score - first.score,
      sampleSize: entries.length,
    };
  }).sort((a, b) => a.skillId.localeCompare(b.skillId));

  const sessionsBySkill = new Map<string, TrainingSessionMetric[]>();
  for (const session of completed) {
    const entries = sessionsBySkill.get(session.skillId) ?? [];
    entries.push(session);
    sessionsBySkill.set(session.skillId, entries);
  }
  const successTrends = [...sessionsBySkill.entries()].map(([skillId, entries]) => {
    const points = entries.map((session) => ({
      sessionId: session.id,
      completedAt: session.completedAt!,
      successRate: session.successfulReps / session.completedReps,
    }));
    const reps = entries.reduce((sum, session) => sum + session.completedReps, 0);
    const successes = entries.reduce((sum, session) => sum + session.successfulReps, 0);
    return {
      skillId,
      firstSuccessRate: points[0].successRate,
      latestSuccessRate: points[points.length - 1].successRate,
      change: points[points.length - 1].successRate - points[0].successRate,
      totalReps: reps,
      successfulReps: successes,
      points,
    };
  }).sort((a, b) => a.skillId.localeCompare(b.skillId));

  const bestAbility = [...abilityChanges]
    .filter((item) => item.sampleSize >= 2 && item.change > 0)
    .sort((a, b) => b.change - a.change || a.skillId.localeCompare(b.skillId))[0];
  const bestSuccess = [...successTrends]
    .filter((item) => item.points.length >= 2 && item.change > 0)
    .sort((a, b) => b.change - a.change || a.skillId.localeCompare(b.skillId))[0];
  const firstAssessment = orderedAssessments[0];
  const latestAssessment = orderedAssessments[orderedAssessments.length - 1];

  return {
    totalSessions: sessions.length,
    completedSessions: completed.length,
    completionRate: sessions.length ? completed.length / sessions.length : 0,
    totalDurationMin: completed.reduce((sum, session) => sum + session.durationSeconds, 0) / 60,
    totalReps,
    overallSuccessRate: totalReps ? successfulReps / totalReps : null,
    ratingChange: firstAssessment ? {
      first: firstAssessment.overallRating,
      latest: latestAssessment.overallRating,
      change: latestAssessment.overallRating - firstAssessment.overallRating,
    } : null,
    abilityChanges,
    successTrends,
    mostImprovedSkillId: bestAbility?.skillId ?? bestSuccess?.skillId ?? null,
  };
}

function compareByCompletedAt(a: TrainingSessionMetric, b: TrainingSessionMetric): number {
  return a.completedAt!.localeCompare(b.completedAt!) || a.id.localeCompare(b.id);
}
