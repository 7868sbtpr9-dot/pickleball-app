import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import type { FastifyInstance } from "fastify";
import { ASSESSMENT_SKILL_IDS } from "@pickleball/core";
import { buildServer } from "../src/server.js";

interface AuthResponse {
  token: string;
  user: { id: string; profile: { id: string; currentRating: number | null } };
}

interface Report {
  id: string;
  overallRating: number;
  status: string;
  ratingVersion: string;
  testResultCount: number;
  weaknesses: { skillId: string }[];
  inputs: unknown[];
  recalculated?: boolean;
}

async function createApp(databasePath = ":memory:"): Promise<FastifyInstance> {
  const app = buildServer({ databasePath, jwtSecret: "phase2-test-secret", logger: false });
  await app.ready();
  return app;
}

async function register(app: FastifyInstance, email = "player@example.com"): Promise<AuthResponse> {
  const response = await app.inject({
    method: "POST",
    url: "/api/v1/auth/register",
    payload: { email, password: "password123", nickname: "测试球员" },
  });
  assert.equal(response.statusCode, 201, response.body);
  return response.json() as AuthResponse;
}

function selfScores(score = 3) {
  return ASSESSMENT_SKILL_IDS.flatMap((skillId) =>
    (["mastery", "stability", "practice"] as const).map((dimension) => ({ skillId, dimension, score })),
  );
}

async function submitSelf(app: FastifyInstance, token: string, eventId = "self-event-0001") {
  return app.inject({
    method: "POST",
    url: "/api/v1/assessments/self",
    headers: { authorization: `Bearer ${token}`, "x-client-event-id": eventId },
    payload: { scores: selfScores() },
  });
}

test("公开测试目录与注册/档案/登录/退出形成真实认证链路", async (t) => {
  const app = await createApp();
  t.after(() => app.close());

  const tests = await app.inject({ url: "/api/v1/tests" });
  assert.equal(tests.statusCode, 200);
  assert.equal(tests.json().length, 8);

  const auth = await register(app);
  assert.ok(auth.token);
  assert.equal(auth.user.profile.currentRating, null);

  const patched = await app.inject({
    method: "PATCH",
    url: "/api/v1/profiles/me",
    headers: { authorization: `Bearer ${auth.token}` },
    payload: { displayName: "新昵称", experienceYears: 1.5, trainingGoal: "提高第三拍 Drop" },
  });
  assert.equal(patched.statusCode, 200, patched.body);
  assert.equal(patched.json().displayName, "新昵称");
  assert.equal(patched.json().experienceYears, 1.5);

  const login = await app.inject({
    method: "POST",
    url: "/api/v1/auth/login",
    payload: { email: "player@example.com", password: "password123" },
  });
  assert.equal(login.statusCode, 200, login.body);

  const logout = await app.inject({
    method: "POST",
    url: "/api/v1/auth/logout",
    headers: { authorization: `Bearer ${auth.token}` },
  });
  assert.equal(logout.statusCode, 204);
  const me = await app.inject({
    url: "/api/v1/auth/me",
    headers: { authorization: `Bearer ${auth.token}` },
  });
  assert.equal(me.statusCode, 401);
});

test("完整自评生成可解释快照，相同幂等键不会重复记录", async (t) => {
  const app = await createApp();
  t.after(() => app.close());
  const auth = await register(app);

  const first = await submitSelf(app, auth.token);
  assert.equal(first.statusCode, 201, first.body);
  const report = first.json() as Report;
  assert.equal(report.overallRating, 3.0);
  assert.equal(report.status, "preliminary");
  assert.equal(report.ratingVersion, "rating-v1");
  assert.equal(report.inputs.length, 24);

  const repeated = await submitSelf(app, auth.token);
  assert.equal(repeated.statusCode, 201, repeated.body);
  assert.equal((repeated.json() as Report).id, report.id);

  const history = await app.inject({
    url: "/api/v1/assessments/me",
    headers: { authorization: `Bearer ${auth.token}` },
  });
  assert.equal(history.json().length, 1);

  const profile = await app.inject({
    url: "/api/v1/profiles/me",
    headers: { authorization: `Bearer ${auth.token}` },
  });
  assert.equal(profile.json().currentRating, 3.0);
  assert.equal(profile.json().currentAssessmentId, report.id);
});

test("专项实测参与服务端评级，短板、历史、测试记录与幂等均正确", async (t) => {
  const app = await createApp();
  t.after(() => app.close());
  const auth = await register(app);
  await submitSelf(app, auth.token);

  let latest!: { result: { normalizedScore: number }; report: Report };
  const submissions = [
    ["test_serve_deep_v1", 9],
    ["test_dink_basic_v1", 8],
    ["test_drop_3rd_v1", 4],
  ] as const;
  for (const [testId, successes] of submissions) {
    const response = await app.inject({
      method: "POST",
      url: `/api/v1/tests/${testId}/results`,
      headers: { authorization: `Bearer ${auth.token}`, "x-client-event-id": `event-${testId}` },
      payload: { attempts: 10, successes, tester: "教练", environment: "室内球场" },
    });
    assert.equal(response.statusCode, 201, response.body);
    latest = response.json();
  }

  assert.equal(latest.report.testResultCount, 3);
  assert.equal(latest.report.status, "rated");
  assert.ok(latest.report.weaknesses.some((item) => item.skillId === "sk_drop_3rd"));
  assert.equal(latest.result.normalizedScore, 2.6);

  const repeated = await app.inject({
    method: "POST",
    url: "/api/v1/tests/test_drop_3rd_v1/results",
    headers: { authorization: `Bearer ${auth.token}`, "x-client-event-id": "event-test_drop_3rd_v1" },
    payload: { attempts: 10, successes: 4 },
  });
  assert.equal(repeated.json().report.id, latest.report.id);

  const testHistory = await app.inject({
    url: "/api/v1/tests/results/me",
    headers: { authorization: `Bearer ${auth.token}` },
  });
  assert.equal(testHistory.json().length, 3);
  const history = await app.inject({
    url: "/api/v1/assessments/me",
    headers: { authorization: `Bearer ${auth.token}` },
  });
  assert.equal(history.json().length, 4);
});

test("用户只能读取自己的报告，历史按保存版本重算且输入非法时返回 400", async (t) => {
  const app = await createApp();
  t.after(() => app.close());
  const owner = await register(app, "owner@example.com");
  const other = await register(app, "other@example.com");
  const report = (await submitSelf(app, owner.token)).json() as Report;

  const forbidden = await app.inject({
    url: `/api/v1/assessments/${report.id}/report`,
    headers: { authorization: `Bearer ${other.token}` },
  });
  assert.equal(forbidden.statusCode, 404);

  const recalculated = await app.inject({
    method: "POST",
    url: `/api/v1/assessments/${report.id}/recalculate`,
    headers: { authorization: `Bearer ${owner.token}` },
  });
  assert.equal(recalculated.statusCode, 200, recalculated.body);
  assert.equal(recalculated.json().overallRating, report.overallRating);
  assert.equal(recalculated.json().recalculated, true);

  const invalid = await app.inject({
    method: "POST",
    url: "/api/v1/tests/test_serve_deep_v1/results",
    headers: { authorization: `Bearer ${owner.token}`, "x-client-event-id": "invalid-result-1" },
    payload: { attempts: 10, successes: 11 },
  });
  assert.equal(invalid.statusCode, 400);
  assert.equal(invalid.json().error.code, "INVALID_SUCCESSES");
});

test("SQLite 在服务重启后仍保留登录会话与评估历史", async (t) => {
  const directory = mkdtempSync(join(tmpdir(), "pickleball-phase2-"));
  const databasePath = join(directory, "test.db");
  t.after(() => rmSync(directory, { recursive: true, force: true }));

  const firstApp = await createApp(databasePath);
  const auth = await register(firstApp);
  const report = (await submitSelf(firstApp, auth.token)).json() as Report;
  await firstApp.close();

  const restarted = await createApp(databasePath);
  t.after(() => restarted.close());
  const me = await restarted.inject({
    url: "/api/v1/auth/me",
    headers: { authorization: `Bearer ${auth.token}` },
  });
  assert.equal(me.statusCode, 200, me.body);
  const history = await restarted.inject({
    url: "/api/v1/assessments/me",
    headers: { authorization: `Bearer ${auth.token}` },
  });
  assert.equal(history.statusCode, 200);
  assert.equal(history.json()[0].id, report.id);
});
