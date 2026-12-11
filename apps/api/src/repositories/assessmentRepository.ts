import { randomUUID } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import type {
  RatingResult,
  SkillScoreInput,
  SkillTestDefinition,
  VersionedRatingConfig,
} from "@pickleball/core";

export interface StoredAssessment {
  id: string;
  profileId: string;
  assessmentType: "combined";
  triggerType: "self" | "test";
  overallRating: number;
  ratingVersion: string;
  confidence: number;
  status: "preliminary" | "rated";
  result: RatingResult;
  data: { selfScores: SkillScoreInput[]; testResultIds: string[] };
  clientEventId: string;
  createdAt: string;
}

export interface StoredTestResult {
  id: string;
  testId: string;
  skillId: string;
  profileId: string;
  assessmentId: string | null;
  attempts: number;
  successes: number;
  successRate: number;
  tester: string;
  environment: string;
  version: string;
  testedAt: string;
  clientEventId: string;
  createdAt: string;
}

interface AssessmentRow {
  id: string;
  profile_id: string;
  assessment_type: "combined";
  trigger_type: "self" | "test";
  overall_rating: number;
  rating_version: string;
  confidence: number;
  status: "preliminary" | "rated";
  result_json: string;
  data_json: string;
  client_event_id: string;
  created_at: string;
}

interface TestResultRow {
  id: string;
  test_id: string;
  skill_id: string;
  profile_id: string;
  assessment_id: string | null;
  attempts: number;
  successes: number;
  success_rate: number;
  tester: string;
  environment: string;
  version: string;
  tested_at: string;
  client_event_id: string;
  created_at: string;
}

interface TestRow {
  id: string;
  skill_id: string;
  name_zh: string;
  name_en: string;
  instructions: string;
  recommended_attempts: number;
  difficulty: number;
  version: string;
}

export class SqliteAssessmentRepository {
  constructor(private readonly db: DatabaseSync) {}

  transaction<T>(work: () => T): T {
    this.db.exec("BEGIN IMMEDIATE");
    try {
      const result = work();
      this.db.exec("COMMIT");
      return result;
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }

  listTests(): SkillTestDefinition[] {
    const rows = this.db.prepare("SELECT * FROM skill_tests ORDER BY rowid").all() as unknown as TestRow[];
    return rows.map(mapTest);
  }

  findTest(id: string): SkillTestDefinition | undefined {
    const row = this.db.prepare("SELECT * FROM skill_tests WHERE id = ?")
      .get(id) as unknown as TestRow | undefined;
    return row ? mapTest(row) : undefined;
  }

  findAssessmentByClientEvent(profileId: string, clientEventId: string): StoredAssessment | undefined {
    const row = this.db.prepare(
      "SELECT * FROM player_skill_assessments WHERE profile_id = ? AND client_event_id = ?",
    ).get(profileId, clientEventId) as unknown as AssessmentRow | undefined;
    return row ? mapAssessment(row) : undefined;
  }

  findTestResultByClientEvent(profileId: string, clientEventId: string): StoredTestResult | undefined {
    const row = this.db.prepare(`
      SELECT tr.*, st.skill_id FROM test_results tr
      JOIN skill_tests st ON st.id = tr.test_id
      WHERE tr.profile_id = ? AND tr.client_event_id = ?
    `).get(profileId, clientEventId) as unknown as TestResultRow | undefined;
    return row ? mapTestResult(row) : undefined;
  }

  findAssessment(id: string, profileId: string): StoredAssessment | undefined {
    const row = this.db.prepare(
      "SELECT * FROM player_skill_assessments WHERE id = ? AND profile_id = ?",
    ).get(id, profileId) as unknown as AssessmentRow | undefined;
    return row ? mapAssessment(row) : undefined;
  }

  listAssessments(profileId: string): StoredAssessment[] {
    const rows = this.db.prepare(
      "SELECT * FROM player_skill_assessments WHERE profile_id = ? ORDER BY created_at DESC, id DESC",
    ).all(profileId) as unknown as AssessmentRow[];
    return rows.map(mapAssessment);
  }

  listInputs(assessmentId: string): SkillScoreInput[] {
    const rows = this.db.prepare(`
      SELECT skill_id, dimension, score, source, confidence, sample_size
      FROM player_skill_scores WHERE assessment_id = ? ORDER BY rowid
    `).all(assessmentId) as unknown as {
      skill_id: string;
      dimension: SkillScoreInput["dimension"];
      score: number;
      source: SkillScoreInput["source"];
      confidence: number;
      sample_size: number | null;
    }[];
    return rows.map((row) => ({
      skillId: row.skill_id,
      dimension: row.dimension,
      score: row.score,
      source: row.source,
      confidence: row.confidence,
      ...(row.sample_size === null ? {} : { sampleSize: row.sample_size }),
    }));
  }

  latestSelfScores(profileId: string): SkillScoreInput[] {
    const row = this.db.prepare(`
      SELECT data_json FROM player_skill_assessments
      WHERE profile_id = ? AND trigger_type = 'self'
      ORDER BY created_at DESC, id DESC LIMIT 1
    `).get(profileId) as unknown as { data_json: string } | undefined;
    if (!row) return [];
    return (JSON.parse(row.data_json) as { selfScores: SkillScoreInput[] }).selfScores;
  }

  listTestResults(profileId: string): StoredTestResult[] {
    const rows = this.db.prepare(`
      SELECT tr.*, st.skill_id FROM test_results tr
      JOIN skill_tests st ON st.id = tr.test_id
      WHERE tr.profile_id = ? ORDER BY tr.tested_at ASC, tr.id ASC
    `).all(profileId) as unknown as TestResultRow[];
    return rows.map(mapTestResult);
  }

  insertTestResult(result: StoredTestResult): void {
    this.db.prepare(`
      INSERT INTO test_results(
        id, test_id, profile_id, assessment_id, attempts, successes, success_rate,
        raw_data, tester, environment, version, tested_at, client_event_id, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      result.id,
      result.testId,
      result.profileId,
      result.assessmentId,
      result.attempts,
      result.successes,
      result.successRate,
      JSON.stringify({ attempts: result.attempts, successes: result.successes }),
      result.tester,
      result.environment,
      result.version,
      result.testedAt,
      result.clientEventId,
      result.createdAt,
    );
  }

  insertAssessment(
    assessment: StoredAssessment,
    inputs: readonly SkillScoreInput[],
    config: VersionedRatingConfig,
  ): void {
    this.db.prepare(`
      INSERT INTO player_skill_assessments(
        id, profile_id, assessment_type, trigger_type, overall_rating, rating_version,
        confidence, status, result_json, data_json, client_event_id, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      assessment.id,
      assessment.profileId,
      assessment.assessmentType,
      assessment.triggerType,
      assessment.overallRating,
      assessment.ratingVersion,
      assessment.confidence,
      assessment.status,
      JSON.stringify(assessment.result),
      JSON.stringify(assessment.data),
      assessment.clientEventId,
      assessment.createdAt,
    );

    const insertScore = this.db.prepare(`
      INSERT INTO player_skill_scores(
        id, assessment_id, skill_id, dimension, score, weight,
        confidence, source, sample_size, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const input of inputs) {
      insertScore.run(
        randomUUID(),
        assessment.id,
        input.skillId,
        input.dimension,
        input.score,
        config.weights[input.source],
        input.confidence,
        input.source,
        input.sampleSize ?? null,
        assessment.createdAt,
      );
    }

    this.db.prepare(`
      UPDATE player_profiles SET current_rating = ?, current_rating_confidence = ?,
        current_rating_status = ?, current_assessment_id = ?, updated_at = ?
      WHERE id = ?
    `).run(
      assessment.overallRating,
      assessment.confidence,
      assessment.status,
      assessment.id,
      assessment.createdAt,
      assessment.profileId,
    );
  }

  getRatingConfig(version: string): VersionedRatingConfig | undefined {
    const row = this.db.prepare("SELECT config_json FROM rating_configs WHERE version = ?")
      .get(version) as unknown as { config_json: string } | undefined;
    return row ? JSON.parse(row.config_json) as VersionedRatingConfig : undefined;
  }
}

function mapAssessment(row: AssessmentRow): StoredAssessment {
  return {
    id: row.id,
    profileId: row.profile_id,
    assessmentType: row.assessment_type,
    triggerType: row.trigger_type,
    overallRating: row.overall_rating,
    ratingVersion: row.rating_version,
    confidence: row.confidence,
    status: row.status,
    result: JSON.parse(row.result_json) as RatingResult,
    data: JSON.parse(row.data_json) as StoredAssessment["data"],
    clientEventId: row.client_event_id,
    createdAt: row.created_at,
  };
}

function mapTestResult(row: TestResultRow): StoredTestResult {
  return {
    id: row.id,
    testId: row.test_id,
    skillId: row.skill_id,
    profileId: row.profile_id,
    assessmentId: row.assessment_id,
    attempts: row.attempts,
    successes: row.successes,
    successRate: row.success_rate,
    tester: row.tester,
    environment: row.environment,
    version: row.version,
    testedAt: row.tested_at,
    clientEventId: row.client_event_id,
    createdAt: row.created_at,
  };
}

function mapTest(row: TestRow): SkillTestDefinition {
  return {
    id: row.id,
    skillId: row.skill_id,
    nameZh: row.name_zh,
    nameEn: row.name_en,
    instructions: row.instructions,
    recommendedAttempts: row.recommended_attempts,
    difficulty: row.difficulty,
    version: row.version,
  };
}
