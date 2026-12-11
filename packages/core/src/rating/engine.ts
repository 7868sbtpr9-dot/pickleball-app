import {
  DEFAULT_RATING_CONFIG,
  LevelRequirement,
  RatingConfig,
  RatingResult,
  SkillScoreInput,
} from "../domain/types.js";

const LEVELS = [2.0, 2.5, 3.0, 3.5, 4.0, 4.5, 5.0, 5.5];

/** Normalize a 1..5 score to 0..1. */
function norm5(score: number): number {
  return Math.max(0, Math.min(1, (score - 1) / 4));
}

interface SkillAgg {
  skillId: string;
  /** normalized 0..1 blended score across sources (dynamic weight normalization) */
  score: number;
  confidence: number;
  /** which sources contributed */
  sources: Set<string>;
}

function aggregateSkills(inputs: readonly SkillScoreInput[], config: RatingConfig): Map<string, SkillAgg> {
  const bySkill = new Map<string, SkillScoreInput[]>();
  for (const i of inputs) {
    const arr = bySkill.get(i.skillId) ?? [];
    arr.push(i);
    bySkill.set(i.skillId, arr);
  }
  const out = new Map<string, SkillAgg>();
  for (const [skillId, arr] of bySkill) {
    const bySource = new Map<string, { weighted: number; weight: number; conf: number }>();
    for (const item of arr) {
      const w = config.weights[item.source] ?? 0;
      const cur = bySource.get(item.source) ?? { weighted: 0, weight: 0, conf: 0 };
      cur.weighted += norm5(item.score) * item.confidence * w;
      cur.weight += w * item.confidence;
      cur.conf = Math.max(cur.conf, item.confidence);
      bySource.set(item.source, cur);
    }
    // Dynamic normalization: only sources with effective weight contribute.
    let num = 0;
    let den = 0;
    const sources = new Set<string>();
    for (const [src, v] of bySource) {
      if (v.weight > 0) {
        num += v.weighted;
        den += v.weight;
        sources.add(src);
      }
    }
    const score = den > 0 ? num / den : 0;
    // Confidence grows with number of contributing sources and their confidence.
    const srcFactor = Math.min(1, sources.size / 3);
    const avgConf = [...bySource.values()].reduce((s, v) => s + v.conf, 0) / Math.max(1, bySource.size);
    const confidence = Math.min(1, 0.4 * avgConf + 0.6 * srcFactor);
    out.set(skillId, { skillId, score, confidence, sources });
  }
  return out;
}

/** Highest level whose all key-skills requirements are met by the skill aggregates. */
function highestLevelMet(
  agg: Map<string, SkillAgg>,
  requirements: readonly LevelRequirement[],
): { level: number; met: string[]; missed: { skillId: string; shortfall: number }[] } {
  let best = -1;
  let bestMet: string[] = [];
  // Blockers = missed key skills at the first level that fails (the next tier to reach).
  let nextMissed: { skillId: string; shortfall: number }[] = [];
  let foundFailed = false;
  const sorted = [...requirements].sort((a, b) => a.level - b.level);
  for (const req of sorted) {
    const met: string[] = [];
    const missed: { skillId: string; shortfall: number }[] = [];
    for (const [skillId, min] of Object.entries(req.keySkills)) {
      const s = agg.get(skillId);
      const actual = s?.score ?? 0;
      if (actual >= min) met.push(skillId);
      else missed.push({ skillId, shortfall: min - actual });
    }
    if (missed.length === 0) {
      best = req.level;
      bestMet = met;
    } else if (!foundFailed) {
      nextMissed = missed;
      foundFailed = true;
    }
  }
  if (requirements.length === 0) {
    return { level: -1, met: [], missed: [] };
  }
  return { level: best, met: bestMet, missed: nextMissed };
}

function overallScore(agg: Map<string, SkillAgg>): number {
  const vals = [...agg.values()];
  if (vals.length === 0) return 0;
  return vals.reduce((s, v) => s + v.score, 0) / vals.length;
}

/** Map an overall 0..1 score to a level using linear mapping across the level ladder. */
function levelFromOverall(overall: number): number {
  const idx = Math.min(LEVELS.length - 1, Math.max(0, Math.round(overall * (LEVELS.length - 1))));
  return LEVELS[idx];
}

/** Weakness cap: find the lowest level with any missed key skill; cap rating at that level - 0.5. */
function weaknessCap(requirements: readonly LevelRequirement[], agg: Map<string, SkillAgg>): number | null {
  const sorted = [...requirements].sort((a, b) => a.level - b.level);
  for (const req of sorted) {
    for (const [skillId, min] of Object.entries(req.keySkills)) {
      const actual = agg.get(skillId)?.score ?? 0;
      if (actual < min) {
        return Math.max(LEVELS[0], req.level - 0.5);
      }
    }
  }
  return null;
}

export function computeRating(
  inputs: readonly SkillScoreInput[],
  config: RatingConfig = DEFAULT_RATING_CONFIG,
): RatingResult {
  const agg = aggregateSkills(inputs, config);
  const overall = overallScore(agg);
  const lvlMet = highestLevelMet(agg, config.levelRequirements);
  const cap = weaknessCap(config.levelRequirements, agg);

  // Combine: key-gate level (if requirements exist) and overall-derived level, then apply weakness cap.
  let rating: number;
  if (config.levelRequirements.length > 0 && lvlMet.level >= 0) {
    rating = Math.min(lvlMet.level, levelFromOverall(overall));
  } else {
    rating = levelFromOverall(overall);
  }
  if (cap !== null) rating = Math.min(rating, cap);

  // Round to nearest 0.5
  rating = Math.round(rating * 2) / 2;
  rating = Math.max(LEVELS[0], Math.min(5.5, rating));

  // Confidence: average skill confidence, scaled by data volume.
  const confs = [...agg.values()].map((v) => v.confidence);
  const confidence =
    confs.length > 0 ? confs.reduce((s, c) => s + c, 0) / confs.length : 0;
  const dataFactor = Math.min(1, inputs.length / 12);
  const finalConfidence = Math.min(1, confidence * 0.7 + dataFactor * 0.3);

  // "rated" requires standardized test data (the backbone of the rating) AND sufficient confidence.
  // Self-assessment alone always yields a "preliminary" rating.
  const hasTestData = [...agg.values()].some((v) => v.sources.has("test"));
  const status: RatingResult["status"] =
    hasTestData && finalConfidence >= config.ratedConfidenceThreshold ? "rated" : "preliminary";

  const explanation: string[] = [];
  explanation.push(
    `整体能力得分 ${overall.toFixed(2)}（0~1），映射等级约 ${levelFromOverall(overall).toFixed(1)}。`,
  );
  if (config.levelRequirements.length > 0) {
    if (lvlMet.level >= 0) {
      explanation.push(`关键动作门槛：已达到 ${lvlMet.level.toFixed(1)} 的全部关键动作要求。`);
    } else {
      explanation.push(`关键动作门槛：暂未达到任何等级的全部关键动作要求，显示初步推算等级。`);
    }
    if (lvlMet.missed.length > 0) {
      explanation.push(
        `短板：${lvlMet.missed.map((m) => `${m.skillId}(缺${m.shortfall.toFixed(2)})`).join("、")}`,
      );
    }
  }
  explanation.push(
    `可信度 ${finalConfidence.toFixed(2)}（${status === "rated" ? "达到展示阈值" : "数据不足，为初步推算"}）。`,
  );
  explanation.push("该等级为系统推算参考评级，不代表 USA Pickleball 官方认证，也不代表 DUPR 评级。");

  return {
    rating,
    confidence: finalConfidence,
    status,
    weaknesses: lvlMet.missed,
    keySkillsMet: lvlMet.met,
    keySkillsMissed: lvlMet.missed.map((m) => m.skillId),
    explanation,
  };
}
