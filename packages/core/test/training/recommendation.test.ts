import { describe, it, expect } from "vitest";
import { recommendDrills } from "../../src/index.js";
import type { DrillCandidate, RecommendationContext, SkillState } from "../../src/index.js";

const drills: DrillCandidate[] = [
  { id: "d1", skillId: "dink", name: "固定位置 Dink", durationMin: 15, needsPartner: true, needsCourt: true, difficulty: 2 },
  { id: "d2", skillId: "dink", name: "移动 Dink", durationMin: 20, needsPartner: true, needsCourt: true, difficulty: 3 },
  { id: "d3", skillId: "serve", name: "发球落点", durationMin: 10, needsPartner: false, needsCourt: true, difficulty: 2 },
  { id: "d4", skillId: "drop", name: "第三拍 Drop", durationMin: 25, needsPartner: true, needsCourt: true, difficulty: 4 },
  { id: "d5", skillId: "volley", name: "截击", durationMin: 15, needsPartner: true, needsCourt: true, difficulty: 3 },
];

const skills: SkillState[] = [
  { skillId: "dink", score: 0.4, shortfall: 0.3, isKey: true, recentSuccessRate: 0.5, lastPracticedDaysAgo: 10 },
  { skillId: "serve", score: 0.7, shortfall: 0.0, isKey: true, recentSuccessRate: 0.8, lastPracticedDaysAgo: 3 },
  { skillId: "drop", score: 0.3, shortfall: 0.4, isKey: true, recentSuccessRate: 0.4, lastPracticedDaysAgo: 14 },
  { skillId: "volley", score: 0.6, shortfall: 0.1, isKey: false, recentSuccessRate: 0.7, lastPracticedDaysAgo: 1 },
];

describe("训练推荐：可解释规则", () => {
  it("无搭档时过滤掉需搭档的 drill", () => {
    const ctx: RecommendationContext = { availableMinutes: 60, hasPartner: false, hasCourt: true };
    const recs = recommendDrills(drills, skills, ctx);
    const ids = new Set(recs.map((r) => r.drillId));
    expect(ids.has("d3")).toBe(true); // serve 不需搭档
    expect(ids.has("d1")).toBe(false); // dink 需搭档
  });

  it("无球场时过滤掉需球场的 drill（全部需球场 => 空）", () => {
    const ctx: RecommendationContext = { availableMinutes: 60, hasPartner: true, hasCourt: false };
    const recs = recommendDrills(drills, skills, ctx);
    expect(recs.length).toBe(0);
  });

  it("短板优先：drop 短欠最大应排在前列", () => {
    const ctx: RecommendationContext = { availableMinutes: 60, hasPartner: true, hasCourt: true };
    const recs = recommendDrills(drills, skills, ctx);
    expect(recs[0].skillId).toBe("drop"); // d4, shortfall 0.4
    // 每条都有非空 reason 与 ruleKey
    for (const r of recs) {
      expect(r.reason.length).toBeGreaterThan(0);
      expect(r.ruleKey.length).toBeGreaterThan(0);
    }
  });

  it("可用时间不足时给出可完成子集并标注", () => {
    const ctx: RecommendationContext = { availableMinutes: 12, hasPartner: true, hasCourt: true };
    const recs = recommendDrills(drills, skills, ctx, undefined, 10);
    // d3 (10min) 完全适配；d1 (15) 超时时被标注但仍可出现（扣分）
    const d3 = recs.find((r) => r.drillId === "d3");
    expect(d3).toBeTruthy();
  });

  it("训练目标使用关键词对齐，并给出具体规则标识", () => {
    const contextualDrills = drills.map((drill) => drill.id === "d4"
      ? { ...drill, goalKeywords: ["第三拍", "Drop"] }
      : drill);
    const recs = recommendDrills(contextualDrills, skills, {
      availableMinutes: 60,
      hasPartner: true,
      hasCourt: true,
      goal: "提高第三拍 Drop 稳定性",
    });
    const drop = recs.find((item) => item.drillId === "d4");
    expect(drop?.reason).toContain("对齐训练目标");
    expect(drop?.ruleKey).toBe("weakness");
  });

  it("确定性：相同输入相同排序", () => {
    const ctx: RecommendationContext = { availableMinutes: 60, hasPartner: true, hasCourt: true };
    const a = recommendDrills(drills, skills, ctx);
    const b = recommendDrills(drills, skills, ctx);
    expect(a).toEqual(b);
  });
});
