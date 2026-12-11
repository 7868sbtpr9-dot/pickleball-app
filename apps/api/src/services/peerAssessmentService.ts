import { randomUUID } from "node:crypto";
import {
  ASSESSMENT_SKILL_IDS,
  RATING_VERSION,
  SKILLS,
  TRAINING_DRILLS,
  computeRating,
  type SkillScoreInput,
  type VersionedRatingConfig,
} from "@pickleball/core";
import { AppError } from "../errors.js";
import {
  SqlitePeerAssessmentRepository,
  type StoredPeerAssessment,
} from "../repositories/peerAssessmentRepository.js";

/** 每项技术的稳定基准成功率：达到基准记 3 分，高于基准向 5 分递增。 */
const SKILL_BENCHMARKS: Record<string, number> = {
  sk_serve_deep: 0.7,
  sk_return_deep: 0.75,
  sk_ground_fh: 0.7,
  sk_dink_basic: 0.8,
  sk_drop_3rd: 0.65,
  sk_drive_basic: 0.6,
  sk_volley_basic: 0.65,
  sk_reset_basic: 0.6,
};

interface PeerSkillInput extends SkillScoreInput {
  attempts: number;
  successes: number;
}

export interface PeerSkillView {
  skillId: string;
  nameZh: string;
  nameEn: string;
  score: number;
  normalized: number;
  isKey: boolean;
  attempts: number | null;
  successes: number | null;
  successRate: number | null;
  benchmark: number;
}

export interface PeerWeaknessView extends PeerSkillView {
  shortfall: number;
}

export interface PeerTrainingGoal {
  skillId: string;
  skillNameZh: string;
  title: string;
  detail: string;
  drillId: string | null;
  drillNameZh: string | null;
}

export interface PeerAssessmentReport {
  id: string;
  subjectName: string;
  subjectNote: string;
  matchType: "singles" | "doubles";
  partnerName: string;
  opponentNames: string;
  scoreFor: number | null;
  scoreAgainst: number | null;
  playedAt: string;
  overallRating: number;
  confidence: number;
  status: "preliminary" | "rated";
  ratingVersion: string;
  createdAt: string;
  skills: PeerSkillView[];
  strengths: PeerSkillView[];
  weaknesses: PeerWeaknessView[];
  keySkillsMet: string[];
  keySkillsMissed: string[];
  analysis: string[];
  trainingGoals: PeerTrainingGoal[];
  totals: { attempts: number; successes: number; successRate: number | null };
  inputs: SkillScoreInput[];
}

export interface PeerAssessmentBody {
  subjectName?: unknown;
  subjectNote?: unknown;
  matchType?: unknown;
  partnerName?: unknown;
  opponentNames?: unknown;
  scoreFor?: unknown;
  scoreAgainst?: unknown;
  playedAt?: unknown;
  scores?: unknown;
}

const MATCH_TYPES = new Set(["singles", "doubles"]);

export class PeerAssessmentService {
  constructor(private readonly repo: SqlitePeerAssessmentRepository) {}

  submit(
    assessorProfileId: string,
    body: PeerAssessmentBody,
    clientEventId: string,
  ): PeerAssessmentReport {
    const existing = this.repo.findByClientEvent(assessorProfileId, clientEventId);
    if (existing) return this.toReport(existing);

    const subjectName = requiredText(body.subjectName, "INVALID_SUBJECT_NAME", "请填写球友昵称", 30);
    const subjectNote = optionalText(body.subjectNote, "INVALID_SUBJECT_NOTE", "备注过长", 200);
    const matchType = parseMatchType(body.matchType);
    const partnerName = matchType === "doubles"
      ? optionalText(body.partnerName, "INVALID_PARTNER_NAME", "搭档昵称过长", 30)
      : "";
    const opponentNames = optionalText(body.opponentNames, "INVALID_OPPONENTS", "对手信息过长", 60);
    const { scoreFor, scoreAgainst } = parseScorePair(body.scoreFor, body.scoreAgainst);
    const playedAt = parsePlayedAt(body.playedAt);
    const inputs = parseSkillScores(body.scores);

    const config = this.requiredConfig(RATING_VERSION);
    const result = computeRating(inputs, config);
    const record: StoredPeerAssessment = {
      id: randomUUID(),
      assessorProfileId,
      subjectName,
      subjectNote,
      matchType,
      partnerName,
      opponentNames,
      scoreFor,
      scoreAgainst,
      playedAt,
      overallRating: result.rating,
      confidence: result.confidence,
      status: result.status,
      ratingVersion: RATING_VERSION,
      inputs,
      result,
      clientEventId,
      createdAt: new Date().toISOString(),
    };
    this.repo.insert(record);
    return this.toReport(record);
  }

  history(assessorProfileId: string): PeerAssessmentReport[] {
    return this.repo.list(assessorProfileId).map((record) => this.toReport(record));
  }

  report(id: string, assessorProfileId: string): PeerAssessmentReport {
    const record = this.repo.findById(assessorProfileId, id);
    if (!record) throw new AppError(404, "PEER_ASSESSMENT_NOT_FOUND", "球友评估记录不存在");
    return this.toReport(record);
  }

  private requiredConfig(version: string): VersionedRatingConfig {
    const config = this.repo.getRatingConfig(version);
    if (!config) throw new AppError(500, "RATING_CONFIG_MISSING", `评级配置 ${version} 不存在`);
    return config;
  }

  private toReport(record: StoredPeerAssessment): PeerAssessmentReport {
    const skills: PeerSkillView[] = record.inputs.map((input) => {
      const extended = input as Partial<PeerSkillInput>;
      const attempts = typeof extended.attempts === "number" ? extended.attempts : null;
      const successes = typeof extended.successes === "number" ? extended.successes : null;
      const skill = skillName(input.skillId);
      return {
        skillId: input.skillId,
        nameZh: skill.nameZh,
        nameEn: skill.nameEn,
        score: input.score,
        normalized: (input.score - 1) / 4,
        isKey: record.result.keySkillsMet.includes(input.skillId)
          || record.result.keySkillsMissed.includes(input.skillId),
        attempts,
        successes,
        successRate: attempts && successes !== null ? successes / attempts : null,
        benchmark: benchmarkFor(input.skillId),
      };
    });

    const strengths = [...skills]
      .filter((skill) => skill.score >= 4)
      .sort((a, b) => b.score - a.score)
      .slice(0, 3);

    const gapMap = new Map(record.result.weaknesses.map((item) => [item.skillId, item.shortfall]));
    const weaknesses = [...skills]
      .filter((skill) => gapMap.has(skill.skillId) || skill.score < 3)
      .sort((a, b) => (gapMap.get(b.skillId) ?? 0) - (gapMap.get(a.skillId) ?? 0) || a.score - b.score)
      .slice(0, 3)
      .map((skill) => ({ ...skill, shortfall: gapMap.get(skill.skillId) ?? 0 }));

    const observed = skills.filter((skill) => skill.attempts !== null && skill.attempts > 0);
    const totalAttempts = observed.reduce((sum, skill) => sum + (skill.attempts ?? 0), 0);
    const totalSuccesses = observed.reduce((sum, skill) => sum + (skill.successes ?? 0), 0);
    const totals = {
      attempts: totalAttempts,
      successes: totalSuccesses,
      successRate: totalAttempts > 0 ? totalSuccesses / totalAttempts : null,
    };

    return {
      id: record.id,
      subjectName: record.subjectName,
      subjectNote: record.subjectNote,
      matchType: record.matchType,
      partnerName: record.partnerName,
      opponentNames: record.opponentNames,
      scoreFor: record.scoreFor,
      scoreAgainst: record.scoreAgainst,
      playedAt: record.playedAt,
      overallRating: record.overallRating,
      confidence: record.confidence,
      status: record.status,
      ratingVersion: record.ratingVersion,
      createdAt: record.createdAt,
      skills,
      strengths,
      weaknesses,
      keySkillsMet: record.result.keySkillsMet,
      keySkillsMissed: record.result.keySkillsMissed,
      analysis: buildAnalysis(record, skills, strengths, weaknesses, totals),
      trainingGoals: this.buildGoals(skills, weaknesses),
      totals,
      inputs: record.inputs,
    };
  }

  private buildGoals(skills: PeerSkillView[], weaknesses: PeerWeaknessView[]): PeerTrainingGoal[] {
    const targetIds: string[] = [];
    for (const weakness of weaknesses) {
      if (targetIds.length >= 3) break;
      if (!targetIds.includes(weakness.skillId)) targetIds.push(weakness.skillId);
    }
    if (targetIds.length < 2) {
      for (const skill of [...skills].sort((a, b) => a.score - b.score)) {
        if (targetIds.length >= 3) break;
        if (!targetIds.includes(skill.skillId)) targetIds.push(skill.skillId);
      }
    }
    return targetIds.map((skillId) => {
      const skill = skillName(skillId);
      const view = skills.find((item) => item.skillId === skillId);
      const benchmark = benchmarkFor(skillId);
      const rateHint = view?.successRate !== null && view?.successRate !== undefined
        ? `当前成功率 ${formatPercent(view.successRate)}，先把目标定在 ${formatPercent(benchmark)} 以上。`
        : "";
      const drill = TRAINING_DRILLS.find((item) => item.skillId === skillId && item.status === "published")
        ?? TRAINING_DRILLS.find((item) => item.skillId === skillId);
      return {
        skillId,
        skillNameZh: skill.nameZh,
        title: `提升${skill.nameZh}`,
        detail: drill
          ? `建议训练「${drill.nameZh}」：${drill.purpose}${rateHint ? ` ${rateHint}` : ""}`
          : `围绕${skill.nameZh}安排专项练习。${rateHint}`,
        drillId: drill?.id ?? null,
        drillNameZh: drill?.nameZh ?? null,
      };
    });
  }
}

function buildAnalysis(
  record: StoredPeerAssessment,
  skills: PeerSkillView[],
  strengths: PeerSkillView[],
  weaknesses: PeerWeaknessView[],
  totals: { attempts: number; successes: number; successRate: number | null },
): string[] {
  const average = skills.reduce((sum, skill) => sum + skill.score, 0) / Math.max(1, skills.length);
  const lines: string[] = [];
  if (totals.attempts > 0) {
    lines.push(
      `全场记录 ${totals.attempts} 次击球，成功 ${totals.successes} 次，总成功率 ${formatPercent(totals.successRate ?? 0)}。`,
    );
  }
  lines.push(`整体观察得分 ${average.toFixed(1)}/5，系统推算参考等级 ${record.overallRating.toFixed(1)}。`);
  if (strengths.length) {
    lines.push(
      `强项：${strengths.map((skill) => `${skill.nameZh} ${scoreWithRate(skill)}`).join("、")}，成功率高于技术基准，可以作为稳定的得分或过渡手段。`,
    );
  } else {
    lines.push("强项：暂未形成明显高于基准的技术项，本场各项表现较为均衡。");
  }
  if (weaknesses.length) {
    const gaps = record.result.weaknesses
      .map((item) => `${skillName(item.skillId).nameZh} 还差 ${Math.round(item.shortfall * 100)}%`)
      .join("、");
    lines.push(
      `优先改善：${weaknesses.map((skill) => `${skill.nameZh} ${scoreWithRate(skill)}`).join("、")}${gaps ? `；距离下一等级门槛：${gaps}` : ""}。`,
    );
  }
  if (record.scoreFor !== null && record.scoreAgainst !== null) {
    const outcome = record.scoreFor > record.scoreAgainst
      ? "取胜"
      : record.scoreFor < record.scoreAgainst ? "告负" : "战平";
    lines.push(`本场比分 ${record.scoreFor}:${record.scoreAgainst}，${outcome}；复盘时重点看关键分是否与上述短板有关。`);
  }
  if (record.subjectNote) lines.push(`现场观察：${record.subjectNote}`);
  lines.push("本报告基于单场计数观察，建议累计 2~3 场后再对比，参考价值会更高。");
  return lines;
}

function parseSkillScores(raw: unknown): SkillScoreInput[] {
  if (!Array.isArray(raw)) {
    throw new AppError(400, "INVALID_SCORES", "scores 必须为数组");
  }
  const scoreBySkill = new Map<string, number>();
  for (const item of raw) {
    const value = item as { skillId?: unknown; score?: unknown };
    if (typeof value.skillId !== "string" || !ASSESSMENT_SKILL_IDS.includes(value.skillId as never)) {
      throw new AppError(400, "INVALID_SKILL", "评估包含不支持的技术动作");
    }
    const score = Number(value.score);
    if (!Number.isInteger(score) || score < 1 || score > 5) {
      throw new AppError(400, "INVALID_SCORE", "技术评分需为 1~5 的整数");
    }
    if (scoreBySkill.has(value.skillId)) {
      throw new AppError(400, "DUPLICATE_SCORE", "同一技术动作不能重复评分");
    }
    scoreBySkill.set(value.skillId, score);
  }
  const missing = ASSESSMENT_SKILL_IDS.filter((skillId) => !scoreBySkill.has(skillId));
  if (missing.length > 0) {
    throw new AppError(
      400,
      "INCOMPLETE_PEER_ASSESSMENT",
      `请完成全部 ${ASSESSMENT_SKILL_IDS.length} 项技术评分`,
    );
  }
  return ASSESSMENT_SKILL_IDS.map((skillId) => ({
    skillId,
    dimension: "practice",
    score: scoreBySkill.get(skillId)!,
    source: "match",
    confidence: 0.55,
  }));
}

function benchmarkFor(skillId: string): number {
  return SKILL_BENCHMARKS[skillId] ?? 0.65;
}

function scoreWithRate(skill: PeerSkillView): string {
  if (skill.successRate === null) return `${skill.score}/5`;
  return `${skill.score.toFixed(1)}/5（${formatPercent(skill.successRate)}，基准 ${formatPercent(skill.benchmark)}）`;
}

function formatPercent(value: number): string {
  return `${Math.round(value * 100)}%`;
}

function parseMatchType(raw: unknown): "singles" | "doubles" {
  if (raw === undefined || raw === null) return "doubles";
  if (typeof raw !== "string" || !MATCH_TYPES.has(raw)) {
    throw new AppError(400, "INVALID_MATCH_TYPE", "比赛类型仅支持单打或双打");
  }
  return raw as "singles" | "doubles";
}

function parseScorePair(rawFor: unknown, rawAgainst: unknown): {
  scoreFor: number | null;
  scoreAgainst: number | null;
} {
  const hasFor = rawFor !== undefined && rawFor !== null && rawFor !== "";
  const hasAgainst = rawAgainst !== undefined && rawAgainst !== null && rawAgainst !== "";
  if (!hasFor && !hasAgainst) return { scoreFor: null, scoreAgainst: null };
  if (hasFor !== hasAgainst) {
    throw new AppError(400, "INVALID_MATCH_SCORE", "请同时填写双方比分");
  }
  const scoreFor = Number(rawFor);
  const scoreAgainst = Number(rawAgainst);
  if (!Number.isInteger(scoreFor) || scoreFor < 0 || scoreFor > 99
    || !Number.isInteger(scoreAgainst) || scoreAgainst < 0 || scoreAgainst > 99) {
    throw new AppError(400, "INVALID_MATCH_SCORE", "比分需为 0~99 的整数");
  }
  return { scoreFor, scoreAgainst };
}

function parsePlayedAt(raw: unknown): string {
  if (raw === undefined || raw === null || raw === "") return new Date().toISOString();
  if (typeof raw !== "string" || !Number.isFinite(Date.parse(raw))) {
    throw new AppError(400, "INVALID_PLAYED_AT", "比赛日期无效");
  }
  const date = new Date(raw);
  if (date.getTime() > Date.now() + 24 * 60 * 60 * 1000) {
    throw new AppError(400, "INVALID_PLAYED_AT", "比赛日期不能晚于当前时间");
  }
  return date.toISOString();
}

function requiredText(raw: unknown, code: string, message: string, max: number): string {
  if (typeof raw !== "string" || !raw.trim()) throw new AppError(400, code, message);
  const text = raw.trim();
  if (text.length > max) throw new AppError(400, code, `内容不能超过 ${max} 个字符`);
  return text;
}

function optionalText(raw: unknown, code: string, message: string, max: number): string {
  if (raw === undefined || raw === null) return "";
  if (typeof raw !== "string") throw new AppError(400, code, message);
  const text = raw.trim();
  if (text.length > max) throw new AppError(400, code, `内容不能超过 ${max} 个字符`);
  return text;
}

function skillName(skillId: string): { nameZh: string; nameEn: string } {
  const skill = SKILLS.find((item) => item.id === skillId);
  return skill ? { nameZh: skill.nameZh, nameEn: skill.nameEn } : { nameZh: skillId, nameEn: skillId };
}
