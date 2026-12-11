import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import type { FastifyInstance } from "fastify";
import { ASSESSMENT_SKILL_IDS } from "@pickleball/core";
import { buildServer } from "../src/server.js";

interface AuthResponse {
  token: string;
}

interface PlanItem {
  id: string;
  drillId: string;
  skillId: string;
  scheduledDate: string;
  targetDurationMin: number;
  targetReps: number;
  status: string;
  drill: { needsPartner: boolean; needsCourt: boolean; steps: unknown[] };
}

interface Plan {
  id: string;
  status: string;
  version: number;
  items: PlanItem[];
}

interface Session {
  id: string;
  status: string;
  version: number;
  completedReps: number;
  successfulReps: number;
  completionRate: number | null;
  durationSeconds: number;
}

async function createApp(databasePath = ":memory:"): Promise<FastifyInstance> {
  const app = buildServer({ databasePath, jwtSecret: "phase3-test-secret", logger: false });
  await app.ready();
  return app;
}

async function register(app: FastifyInstance, email = "training@example.com"): Promise<AuthResponse> {
  const response = await app.inject({
    method: "POST",
    url: "/api/v1/auth/register",
    payload: { email, password: "password123", nickname: "训练球员" },
  });
  assert.equal(response.statusCode, 201, response.body);
  return response.json() as AuthResponse;
}

async function submitSelf(app: FastifyInstance, token: string): Promise<void> {
  const scores = ASSESSMENT_SKILL_IDS.flatMap((skillId) =>
    (["mastery", "stability", "practice"] as const).map((dimension) => ({ skillId, dimension, score: 3 })),
  );
  const response = await app.inject({
    method: "POST",
    url: "/api/v1/assessments/self",
    headers: { authorization: `Bearer ${token}`, "x-client-event-id": randomUUID() },
    payload: { scores },
  });
  assert.equal(response.statusCode, 201, response.body);
}

async function generatePlan(app: FastifyInstance, token: string, eventId = randomUUID(), availableMinutes = 10) {
  return app.inject({
    method: "POST",
    url: "/api/v1/training/plans/generate",
    headers: { authorization: `Bearer ${token}`, "x-client-event-id": eventId },
    payload: { availableMinutes, hasPartner: true, hasCourt: true, horizonDays: 1 },
  });
}

async function startSession(app: FastifyInstance, token: string, body: { planItemId?: string; drillId?: string }, eventId = randomUUID()) {
  return app.inject({
    method: "POST",
    url: "/api/v1/training/sessions",
    headers: { authorization: `Bearer ${token}`, "x-client-event-id": eventId },
    payload: body,
  });
}

async function completeSession(
  app: FastifyInstance,
  token: string,
  sessionId: string,
  successes: number,
  eventId = randomUUID(),
) {
  return app.inject({
    method: "POST",
    url: `/api/v1/training/sessions/${sessionId}/complete`,
    headers: { authorization: `Bearer ${token}`, "x-client-event-id": eventId },
    payload: { completedReps: 20, successfulReps: successes, subjectiveRating: 4, notes: "落点更稳定" },
  });
}

test("训练库可筛选，个性化推荐要求登录与能力基线", async (t) => {
  const app = await createApp();
  t.after(() => app.close());
  const drills = await app.inject({ url: "/api/v1/drills?needsPartner=false&q=Drop" });
  assert.equal(drills.statusCode, 200, drills.body);
  assert.ok(drills.json().length > 0);
  assert.ok(drills.json().every((drill: { needsPartner: boolean }) => drill.needsPartner === false));

  const levelFiltered = await app.inject({ url: "/api/v1/drills?level=3.5&needsPartner=true" });
  assert.equal(levelFiltered.statusCode, 200, levelFiltered.body);
  assert.ok(levelFiltered.json().length > 0);
  assert.ok(levelFiltered.json().every((drill: { applicableLevels: string[] }) => drill.applicableLevels.includes("3.5")));
  const missingDrill = await app.inject({ url: "/api/v1/drills/not-a-drill" });
  assert.equal(missingDrill.statusCode, 404);
  assert.equal(missingDrill.json().error.code, "DRILL_NOT_FOUND");

  const unauthorized = await app.inject({ url: "/api/v1/training/recommendations" });
  assert.equal(unauthorized.statusCode, 401);
  const auth = await register(app);
  const missingAssessment = await app.inject({
    url: "/api/v1/training/recommendations?availableMinutes=30&hasPartner=true&hasCourt=true",
    headers: { authorization: `Bearer ${auth.token}` },
  });
  assert.equal(missingAssessment.statusCode, 409);
  assert.equal(missingAssessment.json().error.code, "ASSESSMENT_REQUIRED");

  await submitSelf(app, auth.token);
  const recommendations = await app.inject({
    url: "/api/v1/training/recommendations?availableMinutes=30&hasPartner=false&hasCourt=false",
    headers: { authorization: `Bearer ${auth.token}` },
  });
  assert.equal(recommendations.statusCode, 200, recommendations.body);
  assert.ok(recommendations.json().items.length > 0);
  for (const item of recommendations.json().items) {
    assert.equal(item.drill.needsPartner, false);
    assert.equal(item.drill.needsCourt, false);
    assert.ok(item.reason.length > 0);
    assert.ok(item.ruleKey.length > 0);
  }
});

test("推荐生成计划受每日时间预算约束，重复请求幂等且用户相互隔离", async (t) => {
  const app = await createApp();
  t.after(() => app.close());
  const owner = await register(app);
  const other = await register(app, "other-training@example.com");
  await submitSelf(app, owner.token);
  const eventId = randomUUID();
  const generated = await generatePlan(app, owner.token, eventId, 30);
  assert.equal(generated.statusCode, 201, generated.body);
  const plan = generated.json() as Plan;
  assert.ok(plan.items.length > 0);
  const minutesByDate = new Map<string, number>();
  for (const item of plan.items) {
    minutesByDate.set(item.scheduledDate, (minutesByDate.get(item.scheduledDate) ?? 0) + item.targetDurationMin);
    assert.ok(item.drill.steps.length > 0);
  }
  assert.ok([...minutesByDate.values()].every((minutes) => minutes <= 30));

  const repeated = await generatePlan(app, owner.token, eventId, 30);
  assert.equal(repeated.statusCode, 201, repeated.body);
  assert.equal(repeated.json().id, plan.id);
  assert.deepEqual(repeated.json().items.map((item: PlanItem) => item.id), plan.items.map((item) => item.id));
  const plans = await app.inject({ url: "/api/v1/training/plans", headers: { authorization: `Bearer ${owner.token}` } });
  assert.equal(plans.json().length, 1);

  const foreignPlan = await app.inject({ url: `/api/v1/training/plans/${plan.id}`, headers: { authorization: `Bearer ${other.token}` } });
  assert.equal(foreignPlan.statusCode, 404);
  const foreignStart = await startSession(app, other.token, { planItemId: plan.items[0].id });
  assert.equal(foreignStart.statusCode, 404);
});

test("计划执行支持暂停恢复完成，事件幂等并实时更新训练分析", async (t) => {
  const app = await createApp();
  t.after(() => app.close());
  const auth = await register(app);
  await submitSelf(app, auth.token);
  const plan = (await generatePlan(app, auth.token)).json() as Plan;
  assert.equal(plan.items.length, 1, "10 分钟计划应只安排一个完整 drill");
  const item = plan.items[0];

  const invalidResume = await app.inject({
    method: "PATCH",
    url: "/api/v1/training/sessions/00000000-0000-4000-8000-000000000000",
    headers: { authorization: `Bearer ${auth.token}`, "x-client-event-id": randomUUID() },
    payload: { action: "resume" },
  });
  assert.equal(invalidResume.statusCode, 404);

  const startEvent = randomUUID();
  const started = await startSession(app, auth.token, { planItemId: item.id }, startEvent);
  assert.equal(started.statusCode, 201, started.body);
  const session = started.json() as Session;
  assert.equal(session.status, "active");
  assert.equal(session.version, 1);
  const repeatedStart = await startSession(app, auth.token, { planItemId: item.id }, startEvent);
  assert.equal(repeatedStart.json().id, session.id);
  const duplicateOpen = await startSession(app, auth.token, { planItemId: item.id });
  assert.equal(duplicateOpen.statusCode, 409);
  assert.equal(duplicateOpen.json().error.code, "OPEN_SESSION_EXISTS");

  const pauseEvent = randomUUID();
  const paused = await app.inject({
    method: "PATCH",
    url: `/api/v1/training/sessions/${session.id}`,
    headers: { authorization: `Bearer ${auth.token}`, "x-client-event-id": pauseEvent },
    payload: { action: "pause" },
  });
  assert.equal(paused.statusCode, 200, paused.body);
  assert.equal(paused.json().status, "paused");
  assert.equal(paused.json().version, 2);
  const repeatedPause = await app.inject({
    method: "PATCH",
    url: `/api/v1/training/sessions/${session.id}`,
    headers: { authorization: `Bearer ${auth.token}`, "x-client-event-id": pauseEvent },
    payload: { action: "pause" },
  });
  assert.equal(repeatedPause.json().version, 2);

  const resumed = await app.inject({
    method: "PATCH",
    url: `/api/v1/training/sessions/${session.id}`,
    headers: { authorization: `Bearer ${auth.token}`, "x-client-event-id": randomUUID() },
    payload: { action: "resume" },
  });
  assert.equal(resumed.statusCode, 200, resumed.body);
  assert.equal(resumed.json().status, "active");
  assert.equal(resumed.json().version, 3);

  const invalidCompletion = await completeSession(app, auth.token, session.id, 21);
  assert.equal(invalidCompletion.statusCode, 400);
  const completeEvent = randomUUID();
  const completed = await completeSession(app, auth.token, session.id, 15, completeEvent);
  assert.equal(completed.statusCode, 200, completed.body);
  assert.equal(completed.json().status, "completed");
  assert.equal(completed.json().version, 4);
  assert.equal(completed.json().completionRate, Math.min(1, 20 / item.targetReps));
  const repeatedCompletion = await completeSession(app, auth.token, session.id, 15, completeEvent);
  assert.equal(repeatedCompletion.json().version, 4);

  const updatedPlan = await app.inject({ url: `/api/v1/training/plans/${plan.id}`, headers: { authorization: `Bearer ${auth.token}` } });
  assert.equal(updatedPlan.json().status, "completed");
  assert.equal(updatedPlan.json().items[0].status, "completed");

  const secondStart = await startSession(app, auth.token, { drillId: item.drillId });
  assert.equal(secondStart.statusCode, 201, secondStart.body);
  const secondCompletion = await completeSession(app, auth.token, secondStart.json().id, 18);
  assert.equal(secondCompletion.statusCode, 200, secondCompletion.body);

  const analytics = await app.inject({ url: "/api/v1/training/analytics?rangeDays=30", headers: { authorization: `Bearer ${auth.token}` } });
  assert.equal(analytics.statusCode, 200, analytics.body);
  assert.equal(analytics.json().completedSessions, 2);
  assert.equal(analytics.json().totalReps, 40);
  assert.equal(analytics.json().overallSuccessRate, 33 / 40);
  const trend = analytics.json().successTrends.find((entry: { skillId: string }) => entry.skillId === item.skillId);
  assert.equal(trend.points.length, 2);
  assert.equal(trend.firstSuccessRate, 0.75);
  assert.equal(trend.latestSuccessRate, 0.9);
  assert.ok(trend.change > 0);
  assert.equal(analytics.json().mostImprovedSkill.skillId, item.skillId);
});

test("训练输入、状态转换和完成后的重复写入均被服务端拒绝", async (t) => {
  const app = await createApp();
  t.after(() => app.close());
  const auth = await register(app);
  await submitSelf(app, auth.token);
  const invalidPlan = await app.inject({
    method: "POST",
    url: "/api/v1/training/plans/generate",
    headers: { authorization: `Bearer ${auth.token}`, "x-client-event-id": randomUUID() },
    payload: { availableMinutes: 30, hasPartner: true, hasCourt: true, horizonDays: 8 },
  });
  assert.equal(invalidPlan.statusCode, 400);
  const missingDrill = await startSession(app, auth.token, {});
  assert.equal(missingDrill.statusCode, 400);
  const started = await startSession(app, auth.token, { drillId: "drill_serve_shadow" });
  const sessionId = started.json().id;
  const invalidPause = await app.inject({
    method: "PATCH",
    url: `/api/v1/training/sessions/${sessionId}`,
    headers: { authorization: `Bearer ${auth.token}`, "x-client-event-id": randomUUID() },
    payload: { action: "resume" },
  });
  assert.equal(invalidPause.statusCode, 409);
  const completed = await completeSession(app, auth.token, sessionId, 10);
  assert.equal(completed.statusCode, 200);
  const secondCompletion = await completeSession(app, auth.token, sessionId, 11);
  assert.equal(secondCompletion.statusCode, 409);
  assert.equal(secondCompletion.json().error.code, "SESSION_ALREADY_COMPLETED");
});

test("生成新计划会归档旧计划，同一时间只保留一个进行中计划", async (t) => {
  const app = await createApp();
  t.after(() => app.close());
  const auth = await register(app);
  await submitSelf(app, auth.token);
  const first = (await generatePlan(app, auth.token, randomUUID(), 30)).json() as Plan;
  const second = (await generatePlan(app, auth.token, randomUUID(), 30)).json() as Plan;
  assert.notEqual(first.id, second.id);
  const plans = (await app.inject({
    url: "/api/v1/training/plans",
    headers: { authorization: `Bearer ${auth.token}` },
  })).json() as Plan[];
  assert.equal(plans.length, 2);
  assert.equal(plans.filter((plan) => plan.status === "active").length, 1);
  assert.equal(plans.find((plan) => plan.id === first.id)?.status, "archived");
  assert.equal(plans.find((plan) => plan.id === second.id)?.status, "active");
});

test("未完成执行可放弃并重新开始，放弃记录不计入成功率", async (t) => {
  const app = await createApp();
  t.after(() => app.close());
  const auth = await register(app);
  await submitSelf(app, auth.token);
  const plan = (await generatePlan(app, auth.token)).json() as Plan;
  const item = plan.items[0];
  const first = (await startSession(app, auth.token, { planItemId: item.id })).json() as Session;
  const abandoned = await app.inject({
    method: "PATCH",
    url: `/api/v1/training/sessions/${first.id}`,
    headers: { authorization: `Bearer ${auth.token}`, "x-client-event-id": randomUUID() },
    payload: { action: "abandon" },
  });
  assert.equal(abandoned.statusCode, 200, abandoned.body);
  assert.equal(abandoned.json().status, "abandoned");
  const completeAbandoned = await completeSession(app, auth.token, first.id, 10);
  assert.equal(completeAbandoned.statusCode, 409);
  assert.equal(completeAbandoned.json().error.code, "SESSION_ABANDONED");

  const restarted = await startSession(app, auth.token, { planItemId: item.id });
  assert.equal(restarted.statusCode, 201, restarted.body);
  const completed = await completeSession(app, auth.token, restarted.json().id, 18);
  assert.equal(completed.statusCode, 200, completed.body);

  const analytics = await app.inject({
    url: "/api/v1/training/analytics",
    headers: { authorization: `Bearer ${auth.token}` },
  });
  assert.equal(analytics.json().completedSessions, 1);
  assert.equal(analytics.json().totalReps, 20);
  assert.equal(analytics.json().overallSuccessRate, 18 / 20);
});

test("SQLite 重启保留计划、执行与分析，训练事件可追溯且不重复", async (t) => {
  const directory = mkdtempSync(join(tmpdir(), "pickleball-phase3-"));
  const databasePath = join(directory, "test.db");
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const firstApp = await createApp(databasePath);
  const auth = await register(firstApp);
  await submitSelf(firstApp, auth.token);
  const planEvent = randomUUID();
  const plan = (await generatePlan(firstApp, auth.token, planEvent)).json() as Plan;
  const started = await startSession(firstApp, auth.token, { planItemId: plan.items[0].id });
  const sessionId = started.json().id;
  await appPause(firstApp, auth.token, sessionId);
  await appResume(firstApp, auth.token, sessionId);
  await completeSession(firstApp, auth.token, sessionId, 14);
  await firstApp.close();

  const db = new DatabaseSync(databasePath, { readOnly: true });
  const eventCount = db.prepare("SELECT COUNT(*) AS count FROM training_session_events WHERE session_id = ?")
    .get(sessionId) as { count: number };
  assert.equal(eventCount.count, 4);
  const resultCount = db.prepare("SELECT COUNT(*) AS count FROM training_session_results WHERE session_id = ?")
    .get(sessionId) as { count: number };
  assert.equal(resultCount.count, 6);
  db.close();

  const restarted = await createApp(databasePath);
  t.after(() => restarted.close());
  const plans = await restarted.inject({ url: "/api/v1/training/plans", headers: { authorization: `Bearer ${auth.token}` } });
  assert.equal(plans.statusCode, 200, plans.body);
  assert.equal(plans.json()[0].id, plan.id);
  assert.equal(plans.json()[0].status, "completed");
  const sessions = await restarted.inject({ url: "/api/v1/training/sessions", headers: { authorization: `Bearer ${auth.token}` } });
  assert.equal(sessions.json().length, 1);
  assert.equal(sessions.json()[0].status, "completed");
  const repeatedPlan = await generatePlan(restarted, auth.token, planEvent);
  assert.equal(repeatedPlan.json().id, plan.id);
  const analytics = await restarted.inject({ url: "/api/v1/training/analytics", headers: { authorization: `Bearer ${auth.token}` } });
  assert.equal(analytics.json().completedSessions, 1);
  assert.equal(analytics.json().totalReps, 20);
});

async function appPause(app: FastifyInstance, token: string, sessionId: string): Promise<void> {
  const response = await app.inject({
    method: "PATCH",
    url: `/api/v1/training/sessions/${sessionId}`,
    headers: { authorization: `Bearer ${token}`, "x-client-event-id": randomUUID() },
    payload: { action: "pause" },
  });
  assert.equal(response.statusCode, 200, response.body);
}

async function appResume(app: FastifyInstance, token: string, sessionId: string): Promise<void> {
  const response = await app.inject({
    method: "PATCH",
    url: `/api/v1/training/sessions/${sessionId}`,
    headers: { authorization: `Bearer ${token}`, "x-client-event-id": randomUUID() },
    payload: { action: "resume" },
  });
  assert.equal(response.statusCode, 200, response.body);
}
