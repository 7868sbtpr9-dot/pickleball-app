import { randomUUID } from "node:crypto";
import {
  ASSESSMENT_SKILL_IDS,
  RATING_VERSION,
  SKILLS,
  computeRating,
  type RatingResult,
  type SkillScoreInput,
  type SkillTestDefinition,
} from "@pickleball/core";
import { AppError } from "../errors.js";
import {
  SqliteAssessmentRepository,
  type StoredAssessment,
  type StoredTestResult,
} from "../repositories/assessmentRepository.js";

export interface AssessmentReport {
  id: string;
  overallRating: number;
  confidence: number;
  status: "preliminary" | "rated";
  ratingVersion: string;
  triggerType: "self" | "test";
  weaknesses: { skillId: string; skillNameZh: string; skillNameEn: string; shortfall: number }[];
  keySkillsMet: string[];
  keySkillsMissed: string[];
  explanation: string[];
  inputs: SkillScoreInput[];
  testResultCount: number;
  createdAt: string;
  recalculated?: boolean;
}

export interface TestResultView extends StoredTestResult {
  testNameZh: string;
  skillNameZh: string;
  normalizedScore: number;
}

const DIMENSIONS = new Set(["mastery", "stability", "practice"]);

export class AssessmentService {
  constructor(private readonly repo: SqliteAssessmentRepository) {}

  listTests(): (SkillTestDefinition & { skillNameZh: string; skillNameEn: string })[] {
    return this.repo.listTests().map((test) => ({
      ...test,
      skillNameZh: skillName(test.skillId).nameZh,
      skillNameEn: skillName(test.skillId).nameEn,
    }));
  }

  submitSelf(
    profileId: string,
    rawScores: unknown,
    clientEventId: string,
  ): AssessmentReport {
    const existing = this.repo.findAssessmentByClientEvent(profileId, clientEventId);
    if (existing) return this.toReport(existing, this.repo.listInputs(existing.id));
    const selfScores = validateSelfScores(rawScores);

    return this.repo.transaction(() => {
      const duplicate = this.repo.findAssessmentByClientEvent(profileId, clientEventId);
      if (duplicate) return this.toReport(duplicate, this.repo.listInputs(duplicate.id));
      const testInputs = this.currentTestInputs(profileId);
      const assessment = this.createAssessment(
        profileId,
        "self",
        clientEventId,
        selfScores,
        testInputs,
      );
      this.repo.insertAssessment(assessment, [...selfScores, ...testInputs], this.requiredConfig(RATING_VERSION));
      return this.toReport(assessment, [...selfScores, ...testInputs]);
    });
  }

  submitTestResult(
    profileId: string,
    testId: string,
    body: {
      attempts: unknown;
      successes: unknown;
      tester?: unknown;
      environment?: unknown;
      testedAt?: unknown;
    },
    clientEventId: string,
  ): { result: TestResultView; report: AssessmentReport } {
    const existing = this.repo.findTestResultByClientEvent(profileId, clientEventId);
    if (existing) {
      if (!existing.assessmentId) throw new AppError(500, "ASSESSMENT_MISSING", "测试关联评估不存在");
      const assessment = this.repo.findAssessment(existing.assessmentId, profileId)!;
      return {
        result: this.toTestResultView(existing),
        report: this.toReport(assessment, this.repo.listInputs(assessment.id)),
      };
    }

    const test = this.repo.findTest(testId);
    if (!test) throw new AppError(404, "TEST_NOT_FOUND", "专项测试不存在");
    const attempts = Number(body.attempts);
    const successes = Number(body.successes);
    if (!Number.isInteger(attempts) || attempts < 1 || attempts > 200) {
      throw new AppError(400, "INVALID_ATTEMPTS", "尝试次数需为 1~200 的整数");
    }
    if (!Number.isInteger(successes) || successes < 0 || successes > attempts) {
      throw new AppError(400, "INVALID_SUCCESSES", "成功次数必须在 0 与尝试次数之间");
    }
    const tester = typeof body.tester === "string" && body.tester.trim() ? body.tester.trim() : "本人";
    const environment = typeof body.environment === "string" && body.environment.trim()
      ? body.environment.trim()
      : "球场";
    if (tester.length > 50 || environment.length > 100) {
      throw new AppError(400, "INVALID_TEST_CONTEXT", "测试者或环境信息过长");
    }
    const testedAt = parseTestedAt(body.testedAt);
    const now = new Date().toISOString();
    const result: StoredTestResult = {
      id: randomUUID(),
      testId,
      skillId: test.skillId,
      profileId,
      assessmentId: null,
      attempts,
      successes,
      successRate: successes / attempts,
      tester,
      environment,
      version: test.version,
      testedAt,
      clientEventId,
      createdAt: now,
    };

    return this.repo.transaction(() => {
      const duplicate = this.repo.findTestResultByClientEvent(profileId, clientEventId);
      if (duplicate) {
        const assessment = this.repo.findAssessment(duplicate.assessmentId!, profileId)!;
        return {
          result: this.toTestResultView(duplicate),
          report: this.toReport(assessment, this.repo.listInputs(assessment.id)),
        };
      }

      const selfScores = this.repo.latestSelfScores(profileId);
      const testInputs = this.currentTestInputs(profileId, result);
      const assessment = this.createAssessment(
        profileId,
        "test",
        clientEventId,
        selfScores,
        testInputs,
      );
      result.assessmentId = assessment.id;
      assessment.data.testResultIds.push(result.id);
      this.repo.insertTestResult(result);
      this.repo.insertAssessment(assessment, [...selfScores, ...testInputs], this.requiredConfig(RATING_VERSION));
      return {
        result: this.toTestResultView(result),
        report: this.toReport(assessment, [...selfScores, ...testInputs]),
      };
    });
  }

  history(profileId: string): AssessmentReport[] {
    return this.repo.listAssessments(profileId).map((assessment) =>
      this.toReport(assessment, this.repo.listInputs(assessment.id)),
    );
  }

  report(id: string, profileId: string): AssessmentReport {
    const assessment = this.repo.findAssessment(id, profileId);
    if (!assessment) throw new AppError(404, "ASSESSMENT_NOT_FOUND", "评估记录不存在");
    return this.toReport(assessment, this.repo.listInputs(id));
  }

  recalculate(id: string, profileId: string): AssessmentReport {
    const assessment = this.repo.findAssessment(id, profileId);
    if (!assessment) throw new AppError(404, "ASSESSMENT_NOT_FOUND", "评估记录不存在");
    const config = this.requiredConfig(assessment.ratingVersion);
    const result = computeRating(this.repo.listInputs(id), config);
    return {
      ...this.toReport(assessment, this.repo.listInputs(id), result),
      overallRating: result.rating,
      recalculated: true,
    };
  }

  testHistory(profileId: string): TestResultView[] {
    return this.repo.listTestResults(profileId).reverse().map((result) => this.toTestResultView(result));
  }

  private createAssessment(
    profileId: string,
    triggerType: "self" | "test",
    clientEventId: string,
    selfScores: SkillScoreInput[],
    testInputs: SkillScoreInput[],
  ): StoredAssessment {
    const inputs = [...selfScores, ...testInputs];
    const config = this.requiredConfig(RATING_VERSION);
    const result = computeRating(inputs, config);
    return {
      id: randomUUID(),
      profileId,
      assessmentType: "combined",
      triggerType,
      overallRating: result.rating,
      ratingVersion: RATING_VERSION,
      confidence: result.confidence,
      status: result.status,
      result,
      data: {
        selfScores,
        testResultIds: this.repo.listTestResults(profileId)
          .filter((item) => testInputs.some((input) => input.skillId === item.skillId))
          .map((item) => item.id),
      },
      clientEventId,
      createdAt: new Date().toISOString(),
    };
  }

  private currentTestInputs(profileId: string, pending?: StoredTestResult): SkillScoreInput[] {
    const latestBySkill = new Map<string, StoredTestResult>();
    const results = [...this.repo.listTestResults(profileId), ...(pending ? [pending] : [])];
    for (const result of results) latestBySkill.set(result.skillId, result);
    return [...latestBySkill.values()].map((result) => ({
      skillId: result.skillId,
      dimension: "stability",
      score: 1 + 4 * result.successRate,
      source: "test",
      confidence: Math.min(0.9, 0.5 + result.attempts / 100),
      sampleSize: result.attempts,
    }));
  }

  private requiredConfig(version: string) {
    const config = this.repo.getRatingConfig(version);
    if (!config) throw new AppError(500, "RATING_CONFIG_MISSING", `评级配置 ${version} 不存在`);
    return config;
  }

  private toTestResultView(result: StoredTestResult): TestResultView {
    const test = this.repo.findTest(result.testId);
    return {
      ...result,
      testNameZh: test?.nameZh ?? result.testId,
      skillNameZh: skillName(result.skillId).nameZh,
      normalizedScore: 1 + 4 * result.successRate,
    };
  }

  private toReport(
    assessment: StoredAssessment,
    inputs: SkillScoreInput[],
    result: RatingResult = assessment.result,
  ): AssessmentReport {
    return {
      id: assessment.id,
      overallRating: result.rating,
      confidence: result.confidence,
      status: result.status,
      ratingVersion: assessment.ratingVersion,
      triggerType: assessment.triggerType,
      weaknesses: result.weaknesses.map((weakness) => ({
        ...weakness,
        skillNameZh: skillName(weakness.skillId).nameZh,
        skillNameEn: skillName(weakness.skillId).nameEn,
      })),
      keySkillsMet: result.keySkillsMet,
      keySkillsMissed: result.keySkillsMissed,
      explanation: result.explanation.map((line) => {
        let text = line;
        for (const skill of SKILLS) text = text.replaceAll(skill.id, `${skill.nameZh}（${skill.nameEn}）`);
        return text;
      }),
      inputs,
      testResultCount: new Set(inputs.filter((input) => input.source === "test").map((input) => input.skillId)).size,
      createdAt: assessment.createdAt,
    };
  }
}

function validateSelfScores(raw: unknown): SkillScoreInput[] {
  if (!Array.isArray(raw)) throw new AppError(400, "INVALID_SCORES", "scores 必须为数组");
  const seen = new Set<string>();
  const scores: SkillScoreInput[] = raw.map((item) => {
    const value = item as { skillId?: unknown; dimension?: unknown; score?: unknown };
    if (typeof value.skillId !== "string" || !ASSESSMENT_SKILL_IDS.includes(value.skillId as never)) {
      throw new AppError(400, "INVALID_SKILL", "自评包含不支持的技能");
    }
    if (typeof value.dimension !== "string" || !DIMENSIONS.has(value.dimension)) {
      throw new AppError(400, "INVALID_DIMENSION", "自评维度无效");
    }
    const score = Number(value.score);
    if (!Number.isInteger(score) || score < 1 || score > 5) {
      throw new AppError(400, "INVALID_SCORE", "自评分需为 1~5 的整数");
    }
    const key = `${value.skillId}:${value.dimension}`;
    if (seen.has(key)) throw new AppError(400, "DUPLICATE_SCORE", "同一技能维度不能重复提交");
    seen.add(key);
    return {
      skillId: value.skillId,
      dimension: value.dimension as SkillScoreInput["dimension"],
      score,
      source: "self",
      confidence: 0.6,
    };
  });

  const expectedCount = ASSESSMENT_SKILL_IDS.length * DIMENSIONS.size;
  if (scores.length !== expectedCount) {
    throw new AppError(400, "INCOMPLETE_SELF_ASSESSMENT", `请完成全部 ${expectedCount} 项自评`);
  }
  return scores;
}

function parseTestedAt(value: unknown): string {
  if (value === undefined) return new Date().toISOString();
  if (typeof value !== "string" || !Number.isFinite(Date.parse(value))) {
    throw new AppError(400, "INVALID_TEST_DATE", "测试日期无效");
  }
  const date = new Date(value);
  if (date.getTime() > Date.now() + 24 * 60 * 60 * 1000) {
    throw new AppError(400, "INVALID_TEST_DATE", "测试日期不能晚于当前时间");
  }
  return date.toISOString();
}

function skillName(skillId: string): { nameZh: string; nameEn: string } {
  const skill = SKILLS.find((item) => item.id === skillId);
  return skill ? { nameZh: skill.nameZh, nameEn: skill.nameEn } : { nameZh: skillId, nameEn: skillId };
}
