import { describe, it, expect } from "vitest";
import { computeRating, DEFAULT_RATING_CONFIG } from "../../src/index.js";
import type { LevelRequirement, RatingConfig, SkillScoreInput } from "../../src/index.js";

const reqs: LevelRequirement[] = [
  { level: 3.0, keySkills: { serve: 0.5, dink: 0.5, return: 0.5 } },
  { level: 3.5, keySkills: { serve: 0.65, dink: 0.65, drop: 0.5, return: 0.6 } },
  { level: 4.0, keySkills: { serve: 0.8, dink: 0.8, drop: 0.7, volley: 0.7, return: 0.75 } },
];

const cfg: RatingConfig = { ...DEFAULT_RATING_CONFIG, levelRequirements: reqs };

function self(skillId: string, score: number): SkillScoreInput {
  return { skillId, dimension: "mastery", score, source: "self", confidence: 0.6 };
}
function test(skillId: string, score: number, n = 8): SkillScoreInput {
  return { skillId, dimension: "stability", score, source: "test", confidence: 0.85, sampleSize: n };
}

describe("定级：仅自评 => 初步推算等级，可信度低", () => {
  it("全部自评 3 分，数据不足显示 preliminary", () => {
    const inputs = ["serve", "dink", "return", "drop", "volley"].map((s) => self(s, 3));
    const r = computeRating(inputs, cfg);
    // 仅自评：无论数值可信度如何，因缺少标准化实测，必须标记为 preliminary
    expect(r.status).toBe("preliminary");
    expect(r.confidence).toBeGreaterThanOrEqual(0);
    expect(r.confidence).toBeLessThanOrEqual(1);
    expect(r.rating).toBeGreaterThanOrEqual(2.0);
    expect(r.rating).toBeLessThanOrEqual(5.5);
    expect(r.explanation.length).toBeGreaterThan(0);
  });
});

describe("定级：补齐实测提升可信度并影响等级", () => {
  it("实测高分 + 自评 => rated 且短板识别正确", () => {
    const inputs = [
      self("serve", 4), test("serve", 4.2),
      self("dink", 4), test("dink", 4.0),
      self("return", 3), test("return", 3.0),
      self("drop", 2), test("drop", 2.0), // 短板
      self("volley", 3), test("volley", 3.0),
    ];
    const r = computeRating(inputs, cfg);
    expect(r.confidence).toBeGreaterThan(0);
    // drop 是短板
    expect(r.weaknesses.some((w) => w.skillId === "drop")).toBe(true);
    // 评级受短板封顶
    expect(r.rating).toBeLessThanOrEqual(4.0);
  });
});

describe("定级：缺数据动态归一化，不被 0 错误拉低", () => {
  it("某动作无实测时，不把该动作按 0 计入拉低整体", () => {
    const onlySelf = ["serve", "dink", "return"].map((s) => self(s, 5));
    const r1 = computeRating(onlySelf, cfg);
    // 加入一个全 5 实测不应降低，且不应出现因缺测导致的异常下降
    const withTest = [...onlySelf, test("serve", 5), test("dink", 5), test("return", 5)];
    const r2 = computeRating(withTest, cfg);
    expect(r2.confidence).toBeGreaterThan(r1.confidence);
    expect(r2.rating).toBeGreaterThanOrEqual(r1.rating);
  });
});

describe("定级：关键门槛与短板封顶（偏科不虛高）", () => {
  it("多数动作高分但关键动作 volley 不达标，等级被封顶", () => {
    const inputs = [
      self("serve", 5), test("serve", 5),
      self("dink", 5), test("dink", 5),
      self("return", 5), test("return", 5),
      self("drop", 5), test("drop", 5),
      self("volley", 2), test("volley", 2), // 4.0 要求 volley 0.7，不达标
    ];
    const r = computeRating(inputs, cfg);
    // 因 volley 未达 4.0 关键门槛，等级应被封顶在 3.5
    expect(r.rating).toBeLessThanOrEqual(3.5);
    expect(r.weaknesses.some((w) => w.skillId === "volley")).toBe(true);
  });
});

describe("定级：确定性与版本重算", () => {
  it("相同输入 => 相同结果", () => {
    const inputs = ["serve", "dink", "return"].map((s) => self(s, 3));
    expect(computeRating(inputs, cfg)).toEqual(computeRating(inputs, cfg));
  });

  it("输出含非空解释与声明（非官方认证）", () => {
    const r = computeRating([self("serve", 3)], cfg);
    expect(r.explanation.join(" ")).toContain("系统推算参考评级");
  });
});
