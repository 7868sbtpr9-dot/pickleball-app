import { describe, expect, it } from "vitest";
import {
  ASSESSMENT_SKILL_IDS,
  computeRating,
  getRatingConfig,
  RATING_CONFIG_V1,
  RATING_VERSION,
  SKILL_TESTS,
} from "../../src/index.js";
import type { SkillScoreInput } from "../../src/index.js";

const inputs: SkillScoreInput[] = ASSESSMENT_SKILL_IDS.flatMap((skillId) => [
  { skillId, dimension: "mastery" as const, score: 3, source: "self" as const, confidence: 0.6 },
  { skillId, dimension: "stability" as const, score: 3, source: "self" as const, confidence: 0.6 },
]);

describe("评级配置与版本重算", () => {
  it("相同原始输入使用相同版本配置可得到完全相同的快照结果", () => {
    const first = computeRating(inputs, getRatingConfig(RATING_VERSION));
    const recalculated = computeRating(inputs, getRatingConfig(RATING_VERSION));
    expect(recalculated).toEqual(first);
    expect(RATING_CONFIG_V1.version).toBe(RATING_VERSION);
  });

  it("未知版本会明确失败而不是静默换用新算法", () => {
    expect(() => getRatingConfig("rating-unknown")).toThrow("UNKNOWN_RATING_VERSION");
  });

  it("首版自评覆盖全部关键基础动作，八项三分不会虚高", () => {
    const result = computeRating(inputs, RATING_CONFIG_V1);
    expect(result.rating).toBe(3.0);
    expect(result.status).toBe("preliminary");
  });

  it("每个评估关键动作都有对应标准化测试", () => {
    for (const skillId of ASSESSMENT_SKILL_IDS) {
      expect(SKILL_TESTS.some((test) => test.skillId === skillId)).toBe(true);
    }
  });
});
