import { describe, expect, it } from "vitest";
import { generateTrainingPlan } from "../../src/training/plan.js";
import type { Recommendation, TrainingDrill } from "../../src/index.js";

const drills: TrainingDrill[] = [
  drill("d1", "sk_dink_basic", 20, 30),
  drill("d2", "sk_drop_3rd", 15, 20),
  drill("d3", "sk_serve_deep", 10, 20),
  drill("d4", "sk_volley_basic", 25, 20),
];
const recommendations: Recommendation[] = [
  { drillId: "d1", skillId: "sk_dink_basic", reason: "短板", ruleKey: "weakness", score: 20 },
  { drillId: "d2", skillId: "sk_drop_3rd", reason: "门槛", ruleKey: "key_skill", score: 15 },
  { drillId: "d3", skillId: "sk_serve_deep", reason: "维持", ruleKey: "maintenance", score: 10 },
  { drillId: "d4", skillId: "sk_volley_basic", reason: "进阶", ruleKey: "progression", score: 5 },
];

describe("训练计划生成", () => {
  it("按推荐优先级装入单日时间预算，不超载", () => {
    const items = generateTrainingPlan(recommendations, drills, { startDate: "2026-12-11", availableMinutes: 35 });
    expect(items.map((item) => item.drillId)).toEqual(["d1", "d2"]);
    expect(items.reduce((sum, item) => sum + item.targetDurationMin, 0)).toBe(35);
    expect(items[0]).toMatchObject({ targetReps: 30, recommendationReason: "短板", sortOrder: 1 });
  });

  it("多日计划分散训练并保留排序与日期", () => {
    const items = generateTrainingPlan(recommendations, drills, {
      startDate: "2026-12-30",
      availableMinutes: 25,
      horizonDays: 2,
    });
    expect(items).toHaveLength(3);
    expect(items.filter((item) => item.scheduledDate === "2026-12-30").map((item) => item.drillId)).toEqual(["d1"]);
    expect(items.filter((item) => item.scheduledDate === "2026-12-31").map((item) => item.drillId)).toEqual(["d2", "d3"]);
  });

  it("相同输入结果确定，无法完整安排的 drill 不伪造拆分记录", () => {
    const options = { startDate: "2026-12-11", availableMinutes: 5 };
    expect(generateTrainingPlan(recommendations, drills, options)).toEqual([]);
    expect(generateTrainingPlan(recommendations, drills, options)).toEqual(generateTrainingPlan(recommendations, drills, options));
  });

  it("拒绝非法周期和时间预算", () => {
    expect(() => generateTrainingPlan(recommendations, drills, { startDate: "2026-12-11", availableMinutes: 0 })).toThrow(RangeError);
    expect(() => generateTrainingPlan(recommendations, drills, { startDate: "2026-12-11", availableMinutes: 30, horizonDays: 8 })).toThrow(RangeError);
  });
});

function drill(id: string, skillId: string, durationMin: number, repetitions: number): TrainingDrill {
  return {
    id,
    skillId,
    name: id,
    nameZh: id,
    nameEn: id,
    purpose: "测试",
    applicableLevels: ["3.0"],
    durationMin,
    equipment: "球与球拍",
    needsPartner: false,
    needsCourt: true,
    difficulty: 2,
    repetitions,
    successCriteria: "完成目标",
    commonErrors: [],
    steps: [],
    status: "published",
    version: "drill-v1",
  };
}
