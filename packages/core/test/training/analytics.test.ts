import { describe, expect, it } from "vitest";
import { computeTrainingAnalytics, type TrainingSessionMetric } from "../../src/training/analytics.js";

const sessions: TrainingSessionMetric[] = [
  { id: "s2", skillId: "sk_drop_3rd", status: "completed", completedAt: "2026-12-10T10:00:00.000Z", completedReps: 20, successfulReps: 16, durationSeconds: 900 },
  { id: "s1", skillId: "sk_drop_3rd", status: "completed", completedAt: "2026-12-08T10:00:00.000Z", completedReps: 20, successfulReps: 10, durationSeconds: 600 },
  { id: "s3", skillId: "sk_dink_basic", status: "completed", completedAt: "2026-12-09T10:00:00.000Z", completedReps: 30, successfulReps: 24, durationSeconds: 300 },
  { id: "s4", skillId: "sk_serve_deep", status: "paused", completedAt: null, completedReps: 0, successfulReps: 0, durationSeconds: 0 },
];

const assessments = [
  {
    id: "a2",
    createdAt: "2026-12-10T12:00:00.000Z",
    overallRating: 3.5,
    skillScores: [{ skillId: "sk_drop_3rd", score: 3.5 }, { skillId: "sk_dink_basic", score: 3 }],
  },
  {
    id: "a1",
    createdAt: "2026-12-08T12:00:00.000Z",
    overallRating: 3,
    skillScores: [{ skillId: "sk_drop_3rd", score: 2.5 }, { skillId: "sk_dink_basic", score: 3 }],
  },
];

describe("训练分析", () => {
  it("汇总完成率、时长、次数和加权成功率，只统计已完成训练效果", () => {
    const result = computeTrainingAnalytics(sessions, assessments);
    expect(result).toMatchObject({
      totalSessions: 4,
      completedSessions: 3,
      completionRate: 0.75,
      totalDurationMin: 30,
      totalReps: 70,
    });
    expect(result.overallSuccessRate).toBe(50 / 70);
  });

  it("按时间排序计算能力与成功率变化，并选出进步最大动作", () => {
    const result = computeTrainingAnalytics(sessions, assessments);
    expect(result.ratingChange).toEqual({ first: 3, latest: 3.5, change: 0.5 });
    expect(result.abilityChanges.find((item) => item.skillId === "sk_drop_3rd")).toMatchObject({ change: 1, sampleSize: 2 });
    const drop = result.successTrends.find((item) => item.skillId === "sk_drop_3rd");
    expect(drop?.firstSuccessRate).toBe(0.5);
    expect(drop?.latestSuccessRate).toBe(0.8);
    expect(drop?.change).toBeCloseTo(0.3);
    expect(result.mostImprovedSkillId).toBe("sk_drop_3rd");
  });

  it("没有训练或评估时返回可渲染的空状态", () => {
    expect(computeTrainingAnalytics([], [])).toEqual({
      totalSessions: 0,
      completedSessions: 0,
      completionRate: 0,
      totalDurationMin: 0,
      totalReps: 0,
      overallSuccessRate: null,
      ratingChange: null,
      abilityChanges: [],
      successTrends: [],
      mostImprovedSkillId: null,
    });
  });
});
