import {
  DrillCandidate,
  Recommendation,
  RecommendationContext,
  SkillState,
} from "../domain/types.js";

interface RecWeights {
  shortfall: number;
  keySkill: number;
  successGap: number;
  goal: number;
  timeMatch: number;
  recency: number;
}

const DEFAULT_REC_WEIGHTS: RecWeights = {
  shortfall: 40,
  keySkill: 20,
  successGap: 15,
  goal: 10,
  timeMatch: 10,
  recency: 5,
};

/**
 * Explainable rule-based training recommendation. Pure function.
 * Returns ranked recommendations; every item carries a reason and ruleKey.
 */
export function recommendDrills(
  drills: readonly DrillCandidate[],
  skills: readonly SkillState[],
  ctx: RecommendationContext,
  weights: RecWeights = DEFAULT_REC_WEIGHTS,
  topN = 5,
): Recommendation[] {
  const skillById = new Map(skills.map((s) => [s.skillId, s]));

  const scored: Recommendation[] = [];
  for (const drill of drills) {
    // Hard filters
    if (drill.needsPartner && !ctx.hasPartner) continue;
    if (drill.needsCourt && !ctx.hasCourt) continue;

    const skill = skillById.get(drill.skillId);
    let score = 0;
    const reasons: string[] = [];
    const ruleKeys: string[] = [];

    // Rule: weakness priority (shortfall)
    if (skill && skill.shortfall > 0) {
      score += skill.shortfall * weights.shortfall;
      reasons.push(`短板补齐：${drill.skillId} 低于目标 ${skill.shortfall.toFixed(2)}`);
      ruleKeys.push("weakness");
    }

    // Rule: key skill maintenance / gate
    if (skill?.isKey) {
      score += weights.keySkill;
      reasons.push(`关键动作：${drill.skillId} 是等级门槛动作`);
      ruleKeys.push("key_skill");
    }

    // Rule: success gap
    if (skill?.recentSuccessRate !== undefined && skill.recentSuccessRate < 0.7) {
      const gap = 0.7 - skill.recentSuccessRate;
      score += gap * weights.successGap;
      reasons.push(`成功率偏低（${(skill.recentSuccessRate * 100).toFixed(0)}%），需巩固`);
      ruleKeys.push("success_gap");
    }

    // Rule: goal alignment against stable drill vocabulary, not a whole-sentence match.
    const matchedGoal = ctx.goal ? matchGoal(drill, ctx.goal) : undefined;
    if (matchedGoal) {
      score += weights.goal;
      reasons.push(`对齐训练目标：${matchedGoal}`);
      ruleKeys.push("goal");
    }

    // Rule: time fit — prefer drills that fit available time; partial-fit gets reduced score
    if (drill.durationMin <= ctx.availableMinutes) {
      score += weights.timeMatch;
      reasons.push(`时长 ${drill.durationMin}min ≤ 可用 ${ctx.availableMinutes}min`);
      ruleKeys.push("time_fit");
    } else {
      // still recommendable but flagged; score penalty
      score -= weights.timeMatch * 0.5;
      reasons.push(`时长 ${drill.durationMin}min 超出可用时间，建议拆分`);
    }

    // Rule: recency — drill not practiced recently is preferred (unless shortfall overrides)
    if (skill?.lastPracticedDaysAgo !== undefined && skill.lastPracticedDaysAgo >= 7) {
      score += weights.recency;
      reasons.push(`近期未训练（${skill.lastPracticedDaysAgo} 天）`);
      ruleKeys.push("recency");
    }
    if (skill?.lastPracticedDaysAgo !== undefined && skill.lastPracticedDaysAgo < 2) {
      score -= weights.recency * 0.5; // recently done, lower priority
    }

    // Avoid zero-score noise: drills with no signal get a small base only if no weakness
    if (reasons.length === 0) {
      score += 1;
      reasons.push("维持性训练");
    }

    scored.push({
      drillId: drill.id,
      skillId: drill.skillId,
      reason: reasons.join("；"),
      ruleKey: ruleKeys[0] ?? "maintenance",
      score,
    });
  }

  scored.sort((a, b) => b.score - a.score || a.drillId.localeCompare(b.drillId));
  return scored.slice(0, topN);
}

function matchGoal(drill: DrillCandidate, goal: string): string | undefined {
  const normalizedGoal = goal.trim().toLocaleLowerCase();
  if (!normalizedGoal) return undefined;
  const candidates = [drill.name, drill.skillId, ...(drill.goalKeywords ?? [])];
  return candidates.find((candidate) => {
    const value = candidate.trim().toLocaleLowerCase();
    return value.length >= 2 && (normalizedGoal.includes(value) || value.includes(normalizedGoal));
  });
}
