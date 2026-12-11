import {
  ASSESSMENT_CATEGORIES_V2,
  ASSESSMENT_ITEMS_V2,
  ASSESSMENT_VERSION_V2,
  type AssessmentItemV2,
} from "../data/assessmentV2.js";
import { TRAINING_DRILLS } from "../data/drills.js";

export interface SelfScoreV2 {
  skillId: string;
  mastery?: number | null;
  consistency?: number | null;
  application?: number | null;
}

export interface TestResultV2 {
  skillId: string;
  attempts: number;
  successes: number;
  invalidAttempts?: number;
  difficulty?: number;
}

export interface MatchScoreV2 {
  skillId: string;
  score: number;
}

export interface AssessmentInputV2 {
  selfScores: SelfScoreV2[];
  testResults: TestResultV2[];
  matchScores: MatchScoreV2[];
  goalLevel?: number | null;
}

export interface SkillScoreV2 {
  skillId: string;
  code: string;
  nameZh: string;
  nameEn: string;
  categoryId: string;
  selfScore: number | null;
  selfConfidence: number;
  testScore: number | null;
  testConfidence: number;
  matchScore: number | null;
  matchConfidence: number;
  finalScore: number | null;
  normalized: number | null;
  confidence: number;
  isCore: boolean;
  isAdvanced: boolean;
  evaluated: boolean;
  selfTestGap: number | null;
}

export interface CategoryScoreV2 {
  categoryId: string;
  code: string;
  nameZh: string;
  nameEn: string;
  score: number | null;
  evaluated: number;
  total: number;
}

export interface TrainingGoalV2 {
  skillId: string;
  skillNameZh: string;
  title: string;
  detail: string;
  drillIds: string[];
}

export interface AssessmentResultV2 {
  version: string;
  overallLevel: number;
  confidence: number;
  status: "preliminary" | "rated";
  categoryScores: CategoryScoreV2[];
  skillScores: SkillScoreV2[];
  strengths: SkillScoreV2[];
  weaknesses: SkillScoreV2[];
  selfTestGaps: { skillId: string; nameZh: string; selfScore: number; testScore: number; gap: number }[];
  keySkillsMet: string[];
  keySkillsMissed: string[];
  coverage: { self: number; test: number; match: number; total: number };
  nextLevel: number | null;
  goalLevel: number | null;
  explanation: string[];
  trainingGoals: TrainingGoalV2[];
}

export const LEVEL_LADDER_V2 = [2.0, 2.5, 3.0, 3.5, 4.0, 4.5, 5.0, 5.5];

export const SOURCE_WEIGHTS_V2 = { self: 0.2, test: 0.5, match: 0.3 } as const;

/** 各等级的关键技术最低归一化要求（只使用核心项，特殊技术不参与升级门槛）。 */
const LEVEL_REQUIREMENTS: { level: number; thresholds: Record<string, number> }[] = [
  {
    level: 2.0,
    thresholds: { v2_a01: 0.25, v2_a03: 0.25, v2_b01: 0.25, v2_b04: 0.25, v2_c01: 0.2, v2_d01: 0.2, v2_k01: 0.3 },
  },
  {
    level: 2.5,
    thresholds: { v2_a03: 0.4, v2_a09: 0.4, v2_b04: 0.4, v2_c01: 0.4, v2_d01: 0.35, v2_d08: 0.35, v2_k03: 0.4 },
  },
  {
    level: 3.0,
    thresholds: {
      v2_a03: 0.5, v2_a09: 0.5, v2_b04: 0.5, v2_b06: 0.5, v2_c03: 0.5,
      v2_d01: 0.5, v2_d08: 0.5, v2_e03: 0.45, v2_g01: 0.5, v2_g07: 0.5,
      v2_h07: 0.45, v2_k05: 0.5, v2_l01: 0.5,
    },
  },
  {
    level: 3.5,
    thresholds: {
      v2_a04: 0.6, v2_a09: 0.6, v2_b05: 0.6, v2_b06: 0.6, v2_c03: 0.6,
      v2_c05: 0.6, v2_d08: 0.6, v2_e03: 0.55, v2_e06: 0.55, v2_g07: 0.6,
      v2_h07: 0.55, v2_k05: 0.6, v2_k07: 0.6, v2_l03: 0.55,
    },
  },
  {
    level: 4.0,
    thresholds: {
      v2_a05: 0.7, v2_a08: 0.7, v2_b06: 0.7, v2_c05: 0.7, v2_c07: 0.65,
      v2_d08: 0.7, v2_d09: 0.65, v2_e03: 0.65, v2_e09: 0.7, v2_g07: 0.7,
      v2_g08: 0.65, v2_h07: 0.65, v2_k06: 0.7, v2_l04: 0.65,
    },
  },
  {
    level: 4.5,
    thresholds: {
      v2_a08: 0.8, v2_b06: 0.8, v2_c07: 0.75, v2_d09: 0.75, v2_d10: 0.75,
      v2_e09: 0.8, v2_g08: 0.75, v2_h08: 0.75, v2_k09: 0.75, v2_l05: 0.75,
      v2_l06: 0.75,
    },
  },
  {
    level: 5.0,
    thresholds: {
      v2_a08: 0.88, v2_a10: 0.85, v2_b06: 0.88, v2_c07: 0.85, v2_c08: 0.85,
      v2_d09: 0.85, v2_e09: 0.88, v2_g08: 0.85, v2_g10: 0.85, v2_h08: 0.85,
      v2_k12: 0.85, v2_l06: 0.85, v2_l07: 0.85,
    },
  },
];

export function computeAssessmentV2(input: AssessmentInputV2): AssessmentResultV2 {
  const selfMap = new Map(input.selfScores.map((item) => [item.skillId, item]));
  const testMap = new Map(input.testResults.map((item) => [item.skillId, item]));
  const matchMap = new Map(input.matchScores.map((item) => [item.skillId, item]));

  const skillScores: SkillScoreV2[] = ASSESSMENT_ITEMS_V2.map((item) => {
    const self = selfMap.get(item.id);
    const selfValues = [self?.mastery, self?.consistency, self?.application]
      .filter((value): value is number => typeof value === "number" && value >= 1 && value <= 5);
    const selfAvg = selfValues.length
      ? selfValues.reduce((sum, value) => sum + value, 0) / selfValues.length
      : null;
    const selfNorm = selfAvg === null ? null : (selfAvg - 1) / 4;

    const test = testMap.get(item.id);
    const validAttempts = test ? Math.max(0, test.attempts - (test.invalidAttempts ?? 0)) : 0;
    const testNorm = test && validAttempts > 0
      ? Math.min(1, Math.max(0, test.successes / validAttempts))
      : null;
    const testScore = testNorm === null ? null : 1 + 4 * testNorm;

    const match = matchMap.get(item.id);
    const matchNorm = match && match.score >= 1 && match.score <= 5 ? (match.score - 1) / 4 : null;

    let weightTotal = 0;
    let weighted = 0;
    if (selfNorm !== null) {
      weightTotal += SOURCE_WEIGHTS_V2.self * 0.6;
      weighted += selfNorm * SOURCE_WEIGHTS_V2.self * 0.6;
    }
    if (testNorm !== null) {
      const testConfidence = Math.min(0.95, 0.45 + validAttempts / 40);
      weightTotal += SOURCE_WEIGHTS_V2.test * testConfidence;
      weighted += testNorm * SOURCE_WEIGHTS_V2.test * testConfidence;
    }
    if (matchNorm !== null) {
      weightTotal += SOURCE_WEIGHTS_V2.match * 0.7;
      weighted += matchNorm * SOURCE_WEIGHTS_V2.match * 0.7;
    }
    const normalized = weightTotal > 0 ? weighted / weightTotal : null;
    const confidence = normalized === null ? 0 : Math.min(0.95, weightTotal / 0.5);
    const finalScore = normalized === null ? null : 1 + 4 * normalized;

    return {
      skillId: item.id,
      code: item.code,
      nameZh: item.nameZh,
      nameEn: item.nameEn,
      categoryId: item.categoryId,
      selfScore: selfAvg,
      selfConfidence: selfNorm === null ? 0 : 0.6,
      testScore: testScore === null ? null : Math.round(testScore * 100) / 100,
      testConfidence: testNorm === null ? 0 : Math.min(0.95, 0.45 + validAttempts / 40),
      matchScore: matchNorm === null ? null : match?.score ?? null,
      matchConfidence: matchNorm === null ? 0 : 0.7,
      finalScore: finalScore === null ? null : Math.round(finalScore * 100) / 100,
      normalized,
      confidence,
      isCore: item.isCore,
      isAdvanced: item.isAdvanced,
      evaluated: normalized !== null,
      selfTestGap: selfNorm !== null && testNorm !== null
        ? Math.round((testNorm - selfNorm) * 400) / 100
        : null,
    };
  });

  const categoryScores: CategoryScoreV2[] = ASSESSMENT_CATEGORIES_V2.map((category) => {
    const items = skillScores.filter((item) => item.categoryId === category.id);
    const evaluated = items.filter((item) => item.evaluated && item.normalized !== null);
    return {
      categoryId: category.id,
      code: category.code,
      nameZh: category.nameZh,
      nameEn: category.nameEn,
      score: evaluated.length
        ? Math.round((evaluated.reduce((sum, item) => sum + (item.normalized ?? 0), 0) / evaluated.length) * 100)
        : null,
      evaluated: evaluated.length,
      total: items.length,
    };
  });

  const evaluatedCore = skillScores.filter((item) => item.evaluated && !item.isAdvanced && item.isCore);
  const allEvaluated = skillScores.filter((item) => item.evaluated);
  const avgNorm = evaluatedCore.length
    ? evaluatedCore.reduce((sum, item) => sum + (item.normalized ?? 0), 0) / evaluatedCore.length
    : 0;
  const avgLevel = avgNorm > 0
    ? LEVEL_LADDER_V2[Math.min(LEVEL_LADDER_V2.length - 1, Math.round(avgNorm * (LEVEL_LADDER_V2.length - 1)))]
    : 2.0;

  let gateLevel = 0;
  let firstFailedLevel: number | null = null;
  const keySkillsMet = new Set<string>();
  const keySkillsMissed = new Set<string>();
  for (const requirement of LEVEL_REQUIREMENTS) {
    const failed = Object.entries(requirement.thresholds).filter(([skillId, threshold]) => {
      const skill = skillScores.find((item) => item.skillId === skillId);
      return !skill || skill.normalized === null || skill.normalized < threshold;
    });
    if (failed.length === 0) {
      gateLevel = requirement.level;
      for (const skillId of Object.keys(requirement.thresholds)) keySkillsMet.add(skillId);
    } else {
      if (firstFailedLevel === null) firstFailedLevel = requirement.level;
      for (const [skillId] of failed) keySkillsMissed.add(skillId);
    }
  }
  for (const skillId of keySkillsMet) keySkillsMissed.delete(skillId);

  let overallLevel = gateLevel > 0 ? Math.min(gateLevel, avgLevel) : avgLevel;
  if (gateLevel > 0 && firstFailedLevel !== null) {
    overallLevel = Math.min(overallLevel, firstFailedLevel - 0.5);
  }
  const coverageCap = evaluatedCore.length >= 35
    ? 5.5
    : evaluatedCore.length >= 20
      ? 4.0
      : evaluatedCore.length >= 10
        ? 3.5
        : evaluatedCore.length >= 5 ? 3.0 : 2.5;
  overallLevel = Math.max(2.0, Math.min(overallLevel, coverageCap));
  overallLevel = Math.round(overallLevel * 10) / 10;

  const scored = allEvaluated.filter((item) => item.normalized !== null);
  const strengths = [...scored]
    .filter((item) => !item.isAdvanced)
    .sort((a, b) => (b.normalized ?? 0) - (a.normalized ?? 0))
    .slice(0, 3);

  const requirementForCap = LEVEL_REQUIREMENTS.find((item) => item.level === firstFailedLevel);
  const shortfalls = new Map<string, number>();
  if (requirementForCap) {
    for (const [skillId, threshold] of Object.entries(requirementForCap.thresholds)) {
      const skill = skillScores.find((item) => item.skillId === skillId);
      if (skill && skill.normalized !== null && skill.normalized < threshold) {
        shortfalls.set(skillId, threshold - skill.normalized);
      }
    }
  }
  const weaknesses = [...scored]
    .filter((item) => {
      if (item.isAdvanced) return false;
      return shortfalls.has(item.skillId) || (item.isCore && (item.normalized ?? 1) < 0.5);
    })
    .sort((a, b) => {
      const scoreA = (1 - (a.normalized ?? 0)) + (shortfalls.get(a.skillId) ?? 0) * 2 + (a.isCore ? 0.1 : 0);
      const scoreB = (1 - (b.normalized ?? 0)) + (shortfalls.get(b.skillId) ?? 0) * 2 + (b.isCore ? 0.1 : 0);
      return scoreB - scoreA;
    })
    .slice(0, 3);

  const selfTestGaps = skillScores
    .filter((item) => item.selfTestGap !== null && item.selfScore !== null && item.testScore !== null)
    .sort((a, b) => Math.abs(b.selfTestGap ?? 0) - Math.abs(a.selfTestGap ?? 0))
    .slice(0, 3)
    .map((item) => ({
      skillId: item.skillId,
      nameZh: item.nameZh,
      selfScore: Math.round((item.selfScore ?? 0) * 10) / 10,
      testScore: Math.round((item.testScore ?? 0) * 10) / 10,
      gap: item.selfTestGap ?? 0,
    }));

  const coverage = {
    self: skillScores.filter((item) => item.selfScore !== null).length,
    test: skillScores.filter((item) => item.testScore !== null).length,
    match: skillScores.filter((item) => item.matchScore !== null).length,
    total: skillScores.length,
  };
  const averageConfidence = scored.length
    ? scored.reduce((sum, item) => sum + item.confidence, 0) / scored.length
    : 0;
  const testCoverage = scored.length ? coverage.test / scored.length : 0;
  const dataCoverage = Math.min(1, scored.length / 40);
  const confidence = Math.min(0.95, Math.round((averageConfidence * 0.55 + testCoverage * 0.25 + dataCoverage * 0.2) * 100) / 100);
  const status = coverage.test >= 8 && testCoverage >= 0.2 && confidence >= 0.55 ? "rated" : "preliminary";

  const nextLevel = LEVEL_LADDER_V2.find((level) => level > overallLevel) ?? null;
  const goalLevel = input.goalLevel ?? nextLevel;

  const trainingGoals = buildTrainingGoals(weaknesses, goalLevel);
  const explanation: string[] = [];
  explanation.push(`已评估 ${coverage.total ? scored.length : 0}/${coverage.total} 项技术，其中自评 ${coverage.self} 项、实测 ${coverage.test} 项、实战 ${coverage.match} 项。`);
  explanation.push(`按自评 20% / 实测 50% / 实战 30% 动态归一化计算，参考等级 ${overallLevel.toFixed(1)}，数据可信度 ${Math.round(confidence * 100)}%。`);
  if (strengths.length) {
    explanation.push(`优势技术：${strengths.map((item) => item.nameZh).join("、")}，可以继续作为比赛中的稳定得分手段。`);
  }
  if (weaknesses.length) {
    explanation.push(`优先改善：${weaknesses.map((item) => item.nameZh).join("、")}，已关联训练库中的针对性 Drill。`);
  }
  if (selfTestGaps.length) {
    explanation.push("自评与实测差异最大的项目已单独列出，建议用实测结果校正自我认知。");
  }
  if (status === "preliminary") {
    explanation.push("实测样本不足，当前为初步推算等级；完成至少 8 项专项测试后可提升可信度。");
  }
  if (evaluatedCore.length < 10) {
    explanation.push(`已评估核心项仅 ${evaluatedCore.length} 项，样本有限，等级暂按 ${coverageCap.toFixed(1)} 封顶。`);
  }
  explanation.push("该等级是系统推算的参考等级，不代表 USA Pickleball 官方认证，也不等于 DUPR。");

  return {
    version: ASSESSMENT_VERSION_V2,
    overallLevel,
    confidence,
    status,
    categoryScores,
    skillScores,
    strengths,
    weaknesses,
    selfTestGaps,
    keySkillsMet: [...keySkillsMet],
    keySkillsMissed: [...keySkillsMissed],
    coverage,
    nextLevel,
    goalLevel,
    explanation,
    trainingGoals,
  };
}

function buildTrainingGoals(weaknesses: SkillScoreV2[], goalLevel: number | null): TrainingGoalV2[] {
  return weaknesses.map((skill) => {
    const item = ASSESSMENT_ITEMS_V2.find((entry) => entry.id === skill.skillId) as AssessmentItemV2;
    const drills = TRAINING_DRILLS
      .filter((drill) => drill.skillId === item.relatedSkillId && drill.status === "published")
      .slice(0, 2);
    const current = skill.finalScore === null ? "未评估" : `${skill.finalScore.toFixed(1)}/5`;
    const target = goalLevel ? `目标等级 ${goalLevel.toFixed(1)}` : "目标：稳定进入下一等级";
    return {
      skillId: skill.skillId,
      skillNameZh: skill.nameZh,
      title: `提升${skill.nameZh}`,
      detail: `当前 ${current}，${target}。${drills.length ? `建议先完成「${drills[0].nameZh}」。` : "建议安排专项重复练习并记录成功率。"}`,
      drillIds: drills.map((drill) => drill.id),
    };
  });
}
