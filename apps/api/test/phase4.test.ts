import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import type { FastifyInstance } from "fastify";
import { buildServer } from "../src/server.js";

interface Registered {
  token: string;
  profileId: string;
}

interface TournamentBody {
  id: string;
  status: string;
  organizerProfileId: string;
  participantCount: number;
  targetScore: number;
  estimatedRounds: number;
}

interface MatchPlayer {
  profileId: string;
  displayName: string;
}

interface MatchBody {
  id: string;
  status: string;
  scoreA: number;
  scoreB: number;
  winner: string | null;
  teamA: MatchPlayer[];
  teamB: MatchPlayer[];
  eventCount: number;
}

interface RoundBody {
  id: string;
  roundNumber: number;
  matches: MatchBody[];
  byes: { profileId: string; displayName: string }[];
}

interface StandingBody {
  profileId: string;
  rank: number;
  score: number;
  played: number;
  wins: number;
  pointDiff: number;
}

async function createApp(databasePath = ":memory:"): Promise<FastifyInstance> {
  const app = buildServer({ databasePath, jwtSecret: "phase4-test-secret", logger: false });
  await app.ready();
  return app;
}

async function register(app: FastifyInstance, email: string, nickname: string): Promise<Registered> {
  const response = await app.inject({
    method: "POST",
    url: "/api/v1/auth/register",
    payload: { email, password: "password123", nickname },
  });
  assert.equal(response.statusCode, 201, response.body);
  const body = response.json() as { token: string; user: { profile: { id: string } } };
  return { token: body.token, profileId: body.user.profile.id };
}

function auth(token: string): Record<string, string> {
  return { authorization: `Bearer ${token}` };
}

async function createTournament(
  app: FastifyInstance,
  token: string,
  payload: Record<string, unknown> = {},
): Promise<TournamentBody> {
  const response = await app.inject({
    method: "POST",
    url: "/api/v1/tournaments",
    headers: auth(token),
    payload: {
      name: "周五轮转赛",
      courtsCount: 1,
      maxParticipants: 4,
      targetScore: 5,
      winMargin: 1,
      estimatedRounds: 1,
      ...payload,
    },
  });
  assert.equal(response.statusCode, 201, response.body);
  return response.json() as TournamentBody;
}

async function joinTournament(app: FastifyInstance, token: string, code: string) {
  return app.inject({
    method: "POST",
    url: "/api/v1/tournaments/join",
    headers: auth(token),
    payload: { code },
  });
}

async function getInviteCode(app: FastifyInstance, token: string, tournamentId: string): Promise<string> {
  const response = await app.inject({ url: `/api/v1/tournaments/${tournamentId}/invite`, headers: auth(token) });
  assert.equal(response.statusCode, 200, response.body);
  return (response.json() as { code: string }).code;
}

async function startTournament(app: FastifyInstance, token: string, tournamentId: string): Promise<RoundBody[]> {
  const response = await app.inject({
    method: "POST",
    url: `/api/v1/tournaments/${tournamentId}/start`,
    headers: auth(token),
  });
  assert.equal(response.statusCode, 200, response.body);
  return response.json() as RoundBody[];
}

async function startMatch(app: FastifyInstance, token: string, matchId: string): Promise<MatchBody> {
  const response = await app.inject({
    method: "POST",
    url: `/api/v1/matches/${matchId}/start`,
    headers: auth(token),
  });
  assert.equal(response.statusCode, 200, response.body);
  return response.json() as MatchBody;
}

async function score(app: FastifyInstance, token: string, matchId: string, team: string, clientEventId: string) {
  return app.inject({
    method: "POST",
    url: `/api/v1/matches/${matchId}/score`,
    headers: { ...auth(token), "x-client-event-id": clientEventId },
    payload: { team },
  });
}

async function scoreToWin(app: FastifyInstance, token: string, matchId: string, team: string, times: number): Promise<MatchBody> {
  let last: MatchBody | undefined;
  for (let index = 0; index < times; index += 1) {
    const response = await score(app, token, matchId, team, randomUUID());
    assert.equal(response.statusCode, 200, response.body);
    last = response.json() as MatchBody;
  }
  assert.ok(last);
  return last;
}

async function seedFourPlayers(app: FastifyInstance, prefix: string) {
  const organizer = await register(app, `${prefix}-organizer@example.com`, "组织者");
  const tournament = await createTournament(app, organizer.token);
  const code = await getInviteCode(app, organizer.token, tournament.id);
  const players: Registered[] = [];
  for (const index of [1, 2, 3]) {
    const player = await register(app, `${prefix}-player${index}@example.com`, `球员${index}`);
    const joined = await joinTournament(app, player.token, code);
    assert.equal(joined.statusCode, 200, joined.body);
    players.push(player);
  }
  return { organizer, tournament, code, players };
}

test("创建比赛自动成为参赛者，邀请码加入，开赛生成合法赛程", async (t) => {
  const app = await createApp();
  t.after(() => app.close());
  const organizer = await register(app, "organizer@example.com", "组织者");
  const tournament = await createTournament(app, organizer.token);
  assert.equal(tournament.status, "draft");
  assert.equal(tournament.participantCount, 1);
  assert.equal(tournament.organizerProfileId, organizer.profileId);

  const code = await getInviteCode(app, organizer.token, tournament.id);
  assert.match(code, /^[A-Z0-9]{6}$/);

  const other = await register(app, "other@example.com", "球员A");
  const joined = await joinTournament(app, other.token, code);
  assert.equal(joined.statusCode, 200, joined.body);
  assert.equal((joined.json() as TournamentBody).participantCount, 2);
  const duplicate = await joinTournament(app, other.token, code);
  assert.equal(duplicate.statusCode, 409);
  assert.equal(duplicate.json().error.code, "ALREADY_JOINED");

  const playerB = await register(app, "playb@example.com", "球员B");
  const playerC = await register(app, "playc@example.com", "球员C");
  assert.equal((await joinTournament(app, playerB.token, code)).statusCode, 200);
  assert.equal((await joinTournament(app, playerC.token, code)).statusCode, 200);

  const playerD = await register(app, "playd@example.com", "球员D");
  const full = await joinTournament(app, playerD.token, code);
  assert.equal(full.statusCode, 409);
  assert.equal(full.json().error.code, "TOURNAMENT_FULL");

  const notOrganizer = await app.inject({
    method: "POST",
    url: `/api/v1/tournaments/${tournament.id}/start`,
    headers: auth(other.token),
  });
  assert.equal(notOrganizer.statusCode, 403);

  const rounds = await startTournament(app, organizer.token, tournament.id);
  assert.equal(rounds.length, 1);
  const round = rounds[0];
  assert.equal(round.matches.length, 1);
  assert.equal(round.byes.length, 0);
  const match = round.matches[0];
  assert.equal(match.teamA.length, 2);
  assert.equal(match.teamB.length, 2);
  const ids = [...match.teamA, ...match.teamB].map((player) => player.profileId);
  assert.equal(new Set(ids).size, 4);

  const repeated = await startTournament(app, organizer.token, tournament.id);
  assert.deepEqual(repeated.map((item) => item.id), rounds.map((item) => item.id));

  const regenerated = await app.inject({
    method: "POST",
    url: `/api/v1/tournaments/${tournament.id}/rounds/${round.id}/regenerate`,
    headers: auth(organizer.token),
    payload: {},
  });
  assert.equal(regenerated.statusCode, 200, regenerated.body);
  const regeneratedRounds = regenerated.json() as RoundBody[];
  assert.equal(regeneratedRounds.length, 1);
  assert.notEqual(regeneratedRounds[0].matches[0].id, match.id);
  const regeneratedIds = [...regeneratedRounds[0].matches[0].teamA, ...regeneratedRounds[0].matches[0].teamB]
    .map((player) => player.profileId);
  assert.equal(new Set(regeneratedIds).size, 4);
});

test("记分幂等、撤销 append-only、确认后重算排名且锁定赛果", async (t) => {
  const app = await createApp();
  t.after(() => app.close());
  const { organizer, tournament, players } = await seedFourPlayers(app, "score");
  const rounds = await startTournament(app, organizer.token, tournament.id);
  const roundId = rounds[0].id;
  const matchId = rounds[0].matches[0].id;

  const notStarted = await score(app, organizer.token, matchId, "a", randomUUID());
  assert.equal(notStarted.statusCode, 409);
  assert.equal(notStarted.json().error.code, "MATCH_NOT_IN_PROGRESS");

  const started = await startMatch(app, organizer.token, matchId);
  assert.equal(started.status, "in_progress");

  const winningEvent = randomUUID();
  for (let index = 0; index < 4; index += 1) {
    const response = await score(app, organizer.token, matchId, "a", randomUUID());
    assert.equal(response.statusCode, 200, response.body);
  }
  const finalPoint = await score(app, organizer.token, matchId, "a", winningEvent);
  assert.equal(finalPoint.statusCode, 200, finalPoint.body);
  const completed = finalPoint.json() as MatchBody;
  assert.equal(completed.status, "completed");
  assert.equal(completed.scoreA, 5);
  assert.equal(completed.scoreB, 0);
  assert.equal(completed.winner, "a");
  assert.equal(completed.eventCount, 5);

  const replayed = await score(app, organizer.token, matchId, "a", winningEvent);
  assert.equal(replayed.statusCode, 200, replayed.body);
  const replayedBody = replayed.json() as MatchBody;
  assert.equal(replayedBody.scoreA, 5);
  assert.equal(replayedBody.eventCount, 5);

  const undoEvent = randomUUID();
  const undone = await app.inject({
    method: "POST",
    url: `/api/v1/matches/${matchId}/undo`,
    headers: { ...auth(organizer.token), "x-client-event-id": undoEvent },
  });
  assert.equal(undone.statusCode, 200, undone.body);
  const undoneBody = undone.json() as MatchBody;
  assert.equal(undoneBody.status, "in_progress");
  assert.equal(undoneBody.scoreA, 4);
  assert.equal(undoneBody.eventCount, 6);
  const undoneAgain = await app.inject({
    method: "POST",
    url: `/api/v1/matches/${matchId}/undo`,
    headers: { ...auth(organizer.token), "x-client-event-id": undoEvent },
  });
  assert.equal(undoneAgain.json().eventCount, 6);

  const reCompleted = await scoreToWin(app, organizer.token, matchId, "a", 1);
  assert.equal(reCompleted.status, "completed");
  assert.equal(reCompleted.scoreA, 5);
  assert.equal(reCompleted.eventCount, 7);

  const confirmed = await app.inject({
    method: "POST",
    url: `/api/v1/matches/${matchId}/confirm`,
    headers: auth(organizer.token),
  });
  assert.equal(confirmed.statusCode, 200, confirmed.body);
  const confirmedBody = confirmed.json() as { match: MatchBody; standings: StandingBody[] };
  assert.equal(confirmedBody.match.status, "confirmed");
  assert.equal(confirmedBody.standings.length, 4);
  const winners = confirmedBody.match.teamA.map((player) => player.profileId);
  for (const profileId of winners) {
    const row = confirmedBody.standings.find((entry) => entry.profileId === profileId);
    assert.ok(row);
    assert.equal(row.score, 3);
    assert.equal(row.wins, 1);
    assert.equal(row.rank, 1);
  }
  const repeatedConfirm = await app.inject({
    method: "POST",
    url: `/api/v1/matches/${matchId}/confirm`,
    headers: auth(organizer.token),
  });
  assert.equal(repeatedConfirm.statusCode, 200);
  assert.equal((repeatedConfirm.json() as { standings: StandingBody[] }).standings.length, 4);

  const scoreAfterConfirm = await score(app, organizer.token, matchId, "a", randomUUID());
  assert.equal(scoreAfterConfirm.statusCode, 409);

  const nonOrganizerConfirm = await app.inject({
    method: "POST",
    url: `/api/v1/matches/${matchId}/confirm`,
    headers: auth(players[0].token),
  });
  assert.equal(nonOrganizerConfirm.statusCode, 403);

  const regenerateLocked = await app.inject({
    method: "POST",
    url: `/api/v1/tournaments/${tournament.id}/rounds/${roundId}/regenerate`,
    headers: auth(organizer.token),
    payload: {},
  });
  assert.equal(regenerateLocked.statusCode, 409);
  assert.equal(regenerateLocked.json().error.code, "ROUND_IN_PROGRESS");

  const standings = await app.inject({
    url: `/api/v1/tournaments/${tournament.id}/standings`,
    headers: auth(organizer.token),
  });
  assert.equal(standings.statusCode, 200, standings.body);
  assert.equal(standings.json().length, 4);

  const events = await app.inject({
    url: `/api/v1/matches/${matchId}/events`,
    headers: auth(organizer.token),
  });
  assert.equal(events.statusCode, 200, events.body);
  assert.equal(events.json().length, 7);
  assert.ok(events.json().some((event: { undoOf: string | null }) => event.undoOf));
});

test("越权、非法输入与人数不足均被拒绝", async (t) => {
  const app = await createApp();
  t.after(() => app.close());
  const organizer = await register(app, "guard-organizer@example.com", "组织者");
  const stranger = await register(app, "stranger@example.com", "路人");

  const invalidCourts = await app.inject({
    method: "POST",
    url: "/api/v1/tournaments",
    headers: auth(organizer.token),
    payload: { name: "非法场地", courtsCount: 0 },
  });
  assert.equal(invalidCourts.statusCode, 400);

  const missingCode = await app.inject({
    method: "POST",
    url: "/api/v1/tournaments/join",
    headers: auth(stranger.token),
    payload: {},
  });
  assert.equal(missingCode.statusCode, 400);
  const wrongCode = await joinTournament(app, stranger.token, "ZZZZZZ");
  assert.equal(wrongCode.statusCode, 404);
  assert.equal(wrongCode.json().error.code, "INVITE_NOT_FOUND");

  const soloTournament = await createTournament(app, organizer.token, { name: "单人赛" });
  const strangerStart = await app.inject({
    method: "POST",
    url: `/api/v1/tournaments/${soloTournament.id}/start`,
    headers: auth(stranger.token),
  });
  assert.equal(strangerStart.statusCode, 403);
  const tooFew = await app.inject({
    method: "POST",
    url: `/api/v1/tournaments/${soloTournament.id}/start`,
    headers: auth(organizer.token),
  });
  assert.equal(tooFew.statusCode, 422);
  assert.equal(tooFew.json().error.code, "NOT_ENOUGH_PARTICIPANTS");

  const { organizer: seededOrganizer, tournament, players } = await seedFourPlayers(app, "guardplay");
  const rounds = await startTournament(app, seededOrganizer.token, tournament.id);
  const matchId = rounds[0].matches[0].id;

  const strangerScore = await score(app, stranger.token, matchId, "a", randomUUID());
  assert.equal(strangerScore.statusCode, 403);
  const playerMatchStart = await app.inject({
    method: "POST",
    url: `/api/v1/matches/${matchId}/start`,
    headers: auth(players[0].token),
  });
  assert.equal(playerMatchStart.statusCode, 200, playerMatchStart.body);

  const badTeam = await score(app, seededOrganizer.token, matchId, "c", randomUUID());
  assert.equal(badTeam.statusCode, 400);
  const missingEventId = await app.inject({
    method: "POST",
    url: `/api/v1/matches/${matchId}/score`,
    headers: auth(seededOrganizer.token),
    payload: { team: "a" },
  });
  assert.equal(missingEventId.statusCode, 400);
  assert.equal(missingEventId.json().error.code, "CLIENT_EVENT_ID_REQUIRED");
});

test("SQLite 重启保留赛程、比分与排名，审计记录可追溯", async (t) => {
  const directory = mkdtempSync(join(tmpdir(), "pickleball-phase4-"));
  const databasePath = join(directory, "test.db");
  t.after(() => rmSync(directory, { recursive: true, force: true }));

  const first = await createApp(databasePath);
  const organizer = await register(first, "persist-organizer@example.com", "组织者");
  const tournament = await createTournament(first, organizer.token);
  const code = await getInviteCode(first, organizer.token, tournament.id);
  for (const index of [1, 2, 3]) {
    const player = await register(first, `persist-player${index}@example.com`, `球员${index}`);
    assert.equal((await joinTournament(first, player.token, code)).statusCode, 200);
  }
  const rounds = await startTournament(first, organizer.token, tournament.id);
  const matchId = rounds[0].matches[0].id;
  await startMatch(first, organizer.token, matchId);
  await scoreToWin(first, organizer.token, matchId, "a", 2);
  await first.close();

  const db = new DatabaseSync(databasePath, { readOnly: true });
  const eventCount = db.prepare("SELECT COUNT(*) AS count FROM score_events WHERE match_id = ?")
    .get(matchId) as { count: number };
  assert.equal(eventCount.count, 2);
  const roundCount = db.prepare("SELECT COUNT(*) AS count FROM tournament_rounds WHERE tournament_id = ?")
    .get(tournament.id) as { count: number };
  assert.equal(roundCount.count, 1);
  const generationCount = db.prepare("SELECT COUNT(*) AS count FROM schedule_generations WHERE tournament_id = ?")
    .get(tournament.id) as { count: number };
  assert.equal(generationCount.count, 1);
  const auditCount = db.prepare("SELECT COUNT(*) AS count FROM tournament_audit_logs WHERE tournament_id = ?")
    .get(tournament.id) as { count: number };
  assert.ok(auditCount.count >= 4);
  db.close();

  const second = await createApp(databasePath);
  const resumedRounds = await second.inject({
    url: `/api/v1/tournaments/${tournament.id}/rounds`,
    headers: auth(organizer.token),
  });
  assert.equal(resumedRounds.statusCode, 200, resumedRounds.body);
  const resumed = resumedRounds.json() as RoundBody[];
  assert.equal(resumed.length, 1);
  assert.equal(resumed[0].matches[0].id, matchId);
  assert.equal(resumed[0].matches[0].scoreA, 2);
  assert.equal(resumed[0].matches[0].status, "in_progress");

  const finished = await scoreToWin(second, organizer.token, matchId, "a", 3);
  assert.equal(finished.status, "completed");
  const confirmed = await second.inject({
    method: "POST",
    url: `/api/v1/matches/${matchId}/confirm`,
    headers: auth(organizer.token),
  });
  assert.equal(confirmed.statusCode, 200, confirmed.body);
  await second.close();

  const third = await createApp(databasePath);
  t.after(() => third.close());
  const standings = await third.inject({
    url: `/api/v1/tournaments/${tournament.id}/standings`,
    headers: auth(organizer.token),
  });
  assert.equal(standings.statusCode, 200, standings.body);
  const rows = standings.json() as StandingBody[];
  assert.equal(rows.length, 4);
  assert.equal(rows[0].score, 3);
  const report = await third.inject({
    url: `/api/v1/tournaments/${tournament.id}/report`,
    headers: auth(organizer.token),
  });
  assert.equal(report.statusCode, 200, report.body);
  assert.equal(report.json().tournament.id, tournament.id);
  assert.equal(report.json().rounds.length, 1);
  assert.ok(report.json().partnerHistory.length > 0);
});
