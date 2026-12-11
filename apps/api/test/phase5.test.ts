import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import type { FastifyInstance } from "fastify";
import { ASSESSMENT_SKILL_IDS } from "@pickleball/core";
import { buildServer } from "../src/server.js";

interface AuthResponse {
  token: string;
}

interface PeerReport {
  id: string;
  subjectName: string;
  overallRating: number;
  confidence: number;
  status: string;
  matchType: string;
  scoreFor: number | null;
  scoreAgainst: number | null;
  skills: { skillId: string; score: number; nameZh: string }[];
  strengths: { skillId: string; score: number }[];
  weaknesses: { skillId: string; score: number; shortfall: number }[];
  analysis: string[];
  trainingGoals: { skillId: string; drillId: string | null; title: string }[];
}

async function createApp(): Promise<FastifyInstance> {
  const app = buildServer({ databasePath: ":memory:", jwtSecret: "phase5-test-secret", logger: false });
  await app.ready();
  return app;
}

async function register(app: FastifyInstance, email = "peer@example.com"): Promise<AuthResponse> {
  const response = await app.inject({
    method: "POST",
    url: "/api/v1/auth/register",
    payload: { email, password: "password123", nickname: "评估员" },
  });
  assert.equal(response.statusCode, 201, response.body);
  return response.json() as AuthResponse;
}

function peerScores(overrides: Record<string, number> = {}) {
  const defaults: Record<string, number> = {
    sk_serve_deep: 4,
    sk_return_deep: 4,
    sk_ground_fh: 4,
    sk_dink_basic: 3,
    sk_drop_3rd: 2,
    sk_drive_basic: 3,
    sk_volley_basic: 3,
    sk_reset_basic: 2,
  };
  return ASSESSMENT_SKILL_IDS.map((skillId) => ({ skillId, score: overrides[skillId] ?? defaults[skillId] }));
}

async function submitPeer(
  app: FastifyInstance,
  token: string,
  payload: Record<string, unknown> = {},
  eventId = randomUUID(),
) {
  return app.inject({
    method: "POST",
    url: "/api/v1/assessments/peer",
    headers: { authorization: `Bearer ${token}`, "x-client-event-id": eventId },
    payload: {
      subjectName: "小王",
      matchType: "doubles",
      partnerName: "阿杰",
      opponentNames: "小李 / 老陈",
      scoreFor: 9,
      scoreAgainst: 11,
      scores: peerScores(),
      ...payload,
    },
  });
}

test("球友评估：记录一场比赛并生成等级、分析与训练目标", async (t) => {
  const app = await createApp();
  t.after(() => app.close());
  const { token } = await register(app);

  const response = await submitPeer(app, token);
  assert.equal(response.statusCode, 201, response.body);
  const report = response.json() as PeerReport;

  assert.equal(report.subjectName, "小王");
  assert.equal(report.matchType, "doubles");
  assert.equal(report.scoreFor, 9);
  assert.equal(report.scoreAgainst, 11);
  assert.equal(report.skills.length, 8);
  assert.equal(report.overallRating, 2.5);
  assert.equal(report.status, "preliminary");
  assert.ok(report.confidence > 0.4, `confidence=${report.confidence}`);
  assert.equal(report.strengths.length, 3);
  assert.ok(report.weaknesses.some((item) => item.skillId === "sk_drop_3rd"));
  assert.ok(report.analysis.some((line) => line.includes("整体观察得分")));
  assert.ok(report.analysis.some((line) => line.includes("强项")));
  assert.ok(report.analysis.some((line) => line.includes("本场比分 9:11")));
  assert.ok(report.trainingGoals.length >= 2);
  assert.ok(report.trainingGoals.every((goal) => goal.title.length > 0));
  assert.ok(report.trainingGoals.some((goal) => goal.drillId));

  const list = await app.inject({
    url: "/api/v1/assessments/peer",
    headers: { authorization: `Bearer ${token}` },
  });
  assert.equal(list.statusCode, 200, list.body);
  assert.equal((list.json() as PeerReport[]).length, 1);

  const detail = await app.inject({
    url: `/api/v1/assessments/peer/${report.id}`,
    headers: { authorization: `Bearer ${token}` },
  });
  assert.equal(detail.statusCode, 200, detail.body);
  assert.equal((detail.json() as PeerReport).id, report.id);
});

test("球友评估：同一 client event 幂等，可省略比分", async (t) => {
  const app = await createApp();
  t.after(() => app.close());
  const { token } = await register(app, "peer-idempotent@example.com");
  const eventId = randomUUID();

  const first = await submitPeer(app, token, { scoreFor: undefined, scoreAgainst: undefined }, eventId);
  assert.equal(first.statusCode, 201, first.body);
  const report = first.json() as PeerReport;
  assert.equal(report.scoreFor, null);
  assert.equal(report.scoreAgainst, null);

  const second = await submitPeer(app, token, { scoreFor: undefined, scoreAgainst: undefined }, eventId);
  assert.equal(second.statusCode, 201, second.body);
  assert.equal((second.json() as PeerReport).id, report.id);
  assert.equal((second.json() as PeerReport).scoreFor, null);
});

test("球友评估：校验完整评分、登录与数据归属", async (t) => {
  const app = await createApp();
  t.after(() => app.close());
  const { token } = await register(app, "peer-validation@example.com");

  const incomplete = await submitPeer(app, token, { scores: peerScores().slice(0, 7) });
  assert.equal(incomplete.statusCode, 400, incomplete.body);
  assert.equal(incomplete.json().error.code, "INCOMPLETE_PEER_ASSESSMENT");

  const invalidScore = await submitPeer(app, token, { scores: peerScores({ sk_serve_deep: 6 }) });
  assert.equal(invalidScore.statusCode, 400, invalidScore.body);
  assert.equal(invalidScore.json().error.code, "INVALID_SCORE");

  const unauthorized = await app.inject({
    method: "POST",
    url: "/api/v1/assessments/peer",
    headers: { "x-client-event-id": randomUUID() },
    payload: { subjectName: "小王", scores: peerScores() },
  });
  assert.equal(unauthorized.statusCode, 401);

  const created = await submitPeer(app, token);
  const report = created.json() as PeerReport;
  const other = await register(app, "peer-other@example.com");
  const forbidden = await app.inject({
    url: `/api/v1/assessments/peer/${report.id}`,
    headers: { authorization: `Bearer ${other.token}` },
  });
  assert.equal(forbidden.statusCode, 404);
});
