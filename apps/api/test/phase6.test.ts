import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import type { FastifyInstance } from "fastify";
import { buildServer } from "../src/server.js";

interface AuthResponse {
  token: string;
}

interface V2View {
  id: string;
  status: "draft" | "completed";
  overallLevel: number | null;
  confidence: number | null;
  result: {
    categoryScores: { categoryId: string; score: number | null; evaluated: number }[];
    skillScores: { skillId: string; finalScore: number | null; evaluated: boolean; selfTestGap: number | null }[];
    strengths: { skillId: string }[];
    weaknesses: { skillId: string }[];
    explanation: string[];
    trainingGoals: { drillIds: string[] }[];
    coverage: { self: number; test: number; match: number };
  } | null;
}

async function createApp(): Promise<FastifyInstance> {
  const app = buildServer({ databasePath: ":memory:", jwtSecret: "phase6-test-secret", logger: false });
  await app.ready();
  return app;
}

async function register(app: FastifyInstance, email = "v2@example.com"): Promise<AuthResponse> {
  const response = await app.inject({
    method: "POST",
    url: "/api/v1/auth/register",
    payload: { email, password: "password123", nickname: "V2评估员" },
  });
  assert.equal(response.statusCode, 201, response.body);
  return response.json() as AuthResponse;
}

const SELF_SCORES = [
  { skillId: "v2_a01", mastery: 4, consistency: 4, application: 3 },
  { skillId: "v2_a03", mastery: 4, consistency: 4, application: 4 },
  { skillId: "v2_b01", mastery: 3, consistency: 3, application: 3 },
  { skillId: "v2_d01", mastery: 3, consistency: 3, application: 3 },
  { skillId: "v2_e03", mastery: 2, consistency: 2, application: 2 },
  { skillId: "v2_k01", mastery: 4, consistency: 4, application: 4 },
];

const TEST_RESULTS = [
  { skillId: "v2_a03", attempts: 10, successes: 8, invalidAttempts: 1 },
  { skillId: "v2_d08", attempts: 10, successes: 7, invalidAttempts: 0 },
];

test("V2 评估：目录包含 12 分类、115 项技能与 14 个测试", async (t) => {
  const app = await createApp();
  t.after(() => app.close());
  const response = await app.inject({ url: "/api/v1/assessments/v2/catalog" });
  assert.equal(response.statusCode, 200, response.body);
  const catalog = response.json() as {
    version: string;
    categories: unknown[];
    items: { id: string; categoryId: string; isCore: boolean }[];
    tests: unknown[];
    weights: { self: number; test: number; match: number };
  };
  assert.equal(catalog.version, "assessment-v2.0");
  assert.equal(catalog.categories.length, 12);
  assert.equal(catalog.items.length, 115);
  assert.equal(catalog.tests.length, 14);
  assert.deepEqual(catalog.weights, { self: 0.2, test: 0.5, match: 0.3 });
  assert.ok(catalog.items.filter((item) => item.isCore).length > 30);
});

test("V2 评估：草稿保存、补全数据并生成报告", async (t) => {
  const app = await createApp();
  t.after(() => app.close());
  const { token } = await register(app);

  const created = await app.inject({
    method: "POST",
    url: "/api/v1/assessments/v2/sessions",
    headers: { authorization: `Bearer ${token}`, "x-client-event-id": randomUUID() },
    payload: {
      profile: { yearsPlaying: 1, weeklySessions: 3, goal: "提升到 3.5", hasPartner: true },
      goalLevel: 3.5,
      selfScores: SELF_SCORES,
    },
  });
  assert.equal(created.statusCode, 201, created.body);
  const draft = created.json() as V2View;
  assert.equal(draft.status, "draft");
  assert.equal(draft.result, null);

  const drafts = await app.inject({
    url: "/api/v1/assessments/v2/drafts",
    headers: { authorization: `Bearer ${token}` },
  });
  assert.equal(drafts.statusCode, 200, drafts.body);
  assert.equal((drafts.json() as V2View[]).length, 1);

  const updated = await app.inject({
    method: "PATCH",
    url: `/api/v1/assessments/v2/sessions/${draft.id}`,
    headers: { authorization: `Bearer ${token}` },
    payload: {
      testResults: TEST_RESULTS,
      matchScores: [{ skillId: "v2_a01", score: 4 }],
      complete: true,
    },
  });
  assert.equal(updated.statusCode, 200, updated.body);
  const completed = updated.json() as V2View;
  assert.equal(completed.status, "completed");
  assert.ok(completed.overallLevel && completed.overallLevel >= 2);
  assert.ok(completed.confidence && completed.confidence > 0);
  assert.ok(completed.result);

  const result = completed.result!;
  assert.equal(result.categoryScores.length, 12);
  assert.ok((result.categoryScores.find((item) => item.categoryId === "cat_serve")?.score ?? 0) > 0);
  assert.equal(result.coverage.self, 6);
  assert.equal(result.coverage.test, 2);
  assert.equal(result.coverage.match, 1);
  assert.ok(result.strengths.length >= 1);
  assert.ok(result.weaknesses.some((item) => item.skillId === "v2_e03"));
  assert.ok(result.explanation.some((line) => line.includes("动态归一化")));
  assert.ok(result.trainingGoals.length >= 1);
  assert.ok(result.trainingGoals[0].drillIds.length >= 1);

  const skipped = result.skillScores.find((item) => item.skillId === "v2_l12")!;
  assert.equal(skipped.evaluated, false);
  assert.equal(skipped.finalScore, null);

  const gapItem = result.skillScores.find((item) => item.skillId === "v2_a03")!;
  assert.ok(gapItem.selfTestGap !== null);

  const history = await app.inject({
    url: "/api/v1/assessments/v2/history",
    headers: { authorization: `Bearer ${token}` },
  });
  assert.equal(history.statusCode, 200, history.body);
  assert.equal((history.json() as V2View[]).length, 1);

  const draftsAfter = await app.inject({
    url: "/api/v1/assessments/v2/drafts",
    headers: { authorization: `Bearer ${token}` },
  });
  assert.equal(draftsAfter.statusCode, 200, draftsAfter.body);
  assert.equal((draftsAfter.json() as V2View[]).length, 0);
});

test("V2 评估：无实战数据可计算、未评项不按 0 分处理", async (t) => {
  const app = await createApp();
  t.after(() => app.close());
  const { token } = await register(app, "v2-nomatch@example.com");

  const response = await app.inject({
    method: "POST",
    url: "/api/v1/assessments/v2/sessions",
    headers: { authorization: `Bearer ${token}`, "x-client-event-id": randomUUID() },
    payload: { selfScores: SELF_SCORES.slice(0, 3), complete: true },
  });
  assert.equal(response.statusCode, 201, response.body);
  const view = response.json() as V2View;
  assert.equal(view.status, "completed");
  assert.equal(view.result?.coverage.match, 0);
  assert.ok((view.overallLevel ?? 0) <= 2.5, `coverage cap failed: ${view.overallLevel}`);
  assert.ok(view.result!.explanation.some((line) => line.includes("封顶")));
  assert.ok(view.result!.categoryScores.some((item) => item.score === null));
  assert.ok(view.result!.skillScores.every((item) => item.finalScore === null || item.finalScore >= 1));
  assert.equal(view.result!.skillScores.find((item) => item.skillId === "v2_e03")?.finalScore, null);
});

test("V2 评估：校验、完成后不可覆盖、数据归属", async (t) => {
  const app = await createApp();
  t.after(() => app.close());
  const { token } = await register(app, "v2-validation@example.com");

  const invalidSkill = await app.inject({
    method: "POST",
    url: "/api/v1/assessments/v2/sessions",
    headers: { authorization: `Bearer ${token}`, "x-client-event-id": randomUUID() },
    payload: { selfScores: [{ skillId: "unknown", mastery: 3 }] },
  });
  assert.equal(invalidSkill.statusCode, 400, invalidSkill.body);
  assert.equal(invalidSkill.json().error.code, "INVALID_SKILL");

  const duplicate = await app.inject({
    method: "POST",
    url: "/api/v1/assessments/v2/sessions",
    headers: { authorization: `Bearer ${token}`, "x-client-event-id": randomUUID() },
    payload: { selfScores: [SELF_SCORES[0], SELF_SCORES[0]] },
  });
  assert.equal(duplicate.statusCode, 400, duplicate.body);
  assert.equal(duplicate.json().error.code, "DUPLICATE_SELF_SCORE");

  const badTest = await app.inject({
    method: "POST",
    url: "/api/v1/assessments/v2/sessions",
    headers: { authorization: `Bearer ${token}`, "x-client-event-id": randomUUID() },
    payload: { testResults: [{ skillId: "v2_a03", attempts: 5, successes: 4, invalidAttempts: 2 }] },
  });
  assert.equal(badTest.statusCode, 400, badTest.body);
  assert.equal(badTest.json().error.code, "INVALID_TEST_TOTAL");

  const empty = await app.inject({
    method: "POST",
    url: "/api/v1/assessments/v2/sessions",
    headers: { authorization: `Bearer ${token}`, "x-client-event-id": randomUUID() },
    payload: { selfScores: [], complete: true },
  });
  assert.equal(empty.statusCode, 400, empty.body);
  assert.equal(empty.json().error.code, "EMPTY_ASSESSMENT");

  const created = await app.inject({
    method: "POST",
    url: "/api/v1/assessments/v2/sessions",
    headers: { authorization: `Bearer ${token}`, "x-client-event-id": randomUUID() },
    payload: { selfScores: SELF_SCORES, complete: true },
  });
  const view = created.json() as V2View;
  const overwrite = await app.inject({
    method: "PATCH",
    url: `/api/v1/assessments/v2/sessions/${view.id}`,
    headers: { authorization: `Bearer ${token}` },
    payload: { selfScores: SELF_SCORES.slice(0, 1) },
  });
  assert.equal(overwrite.statusCode, 409, overwrite.body);
  assert.equal(overwrite.json().error.code, "ASSESSMENT_V2_COMPLETED");

  const other = await register(app, "v2-other@example.com");
  const forbidden = await app.inject({
    url: `/api/v1/assessments/v2/sessions/${view.id}`,
    headers: { authorization: `Bearer ${other.token}` },
  });
  assert.equal(forbidden.statusCode, 404);
});
