import { randomUUID } from "node:crypto";
import {
  DEFAULT_WEIGHTS,
  applyScore,
  computeStandings,
  currentScore,
  generateSchedule,
  isMatchComplete,
  regenerateSchedule,
  undoLastScore,
  validateScheduleHardConstraints,
  type ConfirmedMatch,
  type MatchAssignment,
  type Player,
  type RoundSchedule,
  type ScoreEvent,
  type ScoringRule,
  type StandingRule,
  type Team,
} from "@pickleball/core";
import { AppError } from "../errors.js";
import {
  SqliteTournamentRepository,
  type MatchStatus,
  type StandingView,
  type StoredInvite,
  type StoredMatch,
  type StoredRound,
  type StoredScoreEvent,
  type StoredTournament,
} from "../repositories/tournamentRepository.js";

export interface TournamentView extends StoredTournament {
  participantCount: number;
}

export interface MatchPlayerView {
  profileId: string;
  displayName: string;
  avatarUrl: string | null;
}

export interface MatchView {
  id: string;
  tournamentId: string;
  roundId: string;
  courtName: string | null;
  status: MatchStatus;
  scoreA: number;
  scoreB: number;
  winner: "a" | "b" | "draw" | null;
  startedAt: string | null;
  endedAt: string | null;
  teamA: MatchPlayerView[];
  teamB: MatchPlayerView[];
  eventCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface RoundView extends Omit<StoredRound, never> {
  matches: MatchView[];
  byes: { profileId: string; displayName: string }[];
}

export interface MatchDetailView extends MatchView {
  events: StoredScoreEvent[];
  confirmations: { status: string; note: string; confirmedByProfileId: string; createdAt: string }[];
}

export interface HistoryEntry {
  profileId: string;
  displayName: string;
  partners: { profileId: string; displayName: string; count: number }[];
}

export interface OpponentHistoryEntry {
  profileId: string;
  displayName: string;
  opponents: { profileId: string; displayName: string; count: number }[];
}

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const ALGORITHM_VERSION = "schedule-v1";

export class TournamentService {
  constructor(private readonly repo: SqliteTournamentRepository) {}

  // ---- queries ----
  list(profileId: string): TournamentView[] {
    return this.repo.listTournamentsForProfile(profileId).map((tournament) => this.toTournamentView(tournament));
  }

  detail(id: string): TournamentView {
    return this.toTournamentView(this.requireTournament(id));
  }

  participants(id: string): ReturnType<SqliteTournamentRepository["listParticipants"]> {
    this.requireTournament(id);
    return this.repo.listParticipants(id);
  }

  // ---- create / update ----
  create(profileId: string, body: Record<string, unknown>): TournamentView {
    const profile = this.repo.profileSummary(profileId);
    if (!profile) throw new AppError(404, "PROFILE_NOT_FOUND", "球员档案不存在");

    const name = requiredString(body.name, "name", 60);
    const location = optionalString(body.location, "location", 120) ?? "";
    const maxParticipants = integerInRange(body.maxParticipants ?? 32, "maxParticipants", 4, 64);
    const courtsCount = integerInRange(body.courtsCount ?? 1, "courtsCount", 1, 8);
    const scoringMode = requiredEnum(body.scoringMode ?? "sideout", "scoringMode", ["sideout", "rally"] as const);
    const defaultTargetScore = scoringMode === "rally" ? 21 : 11;
    const targetScore = integerInRange(body.targetScore ?? defaultTargetScore, "targetScore", 5, 21);
    const winMargin = integerInRange(body.winMargin ?? 2, "winMargin", 1, 5);
    const defaultCap = scoringMode === "rally" ? 30 : null;
    const maxScoreCap = body.maxScoreCap === undefined || body.maxScoreCap === null
      ? defaultCap
      : integerInRange(body.maxScoreCap, "maxScoreCap", 5, 40);
    const winPoints = integerInRange(body.winPoints ?? 3, "winPoints", 0, 10);
    const drawPoints = integerInRange(body.drawPoints ?? 1, "drawPoints", 0, 10);
    const lossPoints = integerInRange(body.lossPoints ?? 0, "lossPoints", 0, 10);
    const estimatedRounds = integerInRange(body.estimatedRounds ?? 3, "estimatedRounds", 1, 20);
    const estimatedDurationMin = integerInRange(body.estimatedDurationMin ?? 60, "estimatedDurationMin", 10, 480);
    const format = requiredEnum(body.format ?? "rotating_doubles", "format", ["rotating_doubles"] as const);
    const pointDiffRule = requiredEnum(body.pointDiffRule ?? "enabled", "pointDiffRule", ["enabled", "disabled"] as const);
    const balanceLevels = booleanValue(body.balanceLevels ?? false, "balanceLevels");
    const startAt = optionalDate(body.startAt, "startAt");
    const endAt = optionalDate(body.endAt, "endAt");

    return this.repo.transaction(() => {
      const now = new Date().toISOString();
      const id = randomUUID();
      const tournament: StoredTournament = {
        id,
        organizerProfileId: profileId,
        name,
        location,
        startAt,
        endAt,
        maxParticipants,
        courtsCount,
        format,
        targetScore,
        winMargin,
        maxScoreCap,
        winPoints,
        drawPoints,
        lossPoints,
        pointDiffRule,
        balanceLevels,
        estimatedRounds,
        estimatedDurationMin,
        scoringRuleVersion: "v1",
        status: "draft",
        createdAt: now,
        updatedAt: now,
      };
      this.repo.insertTournament(tournament);
      this.repo.insertParticipant({
        id: randomUUID(),
        tournamentId: id,
        profileId,
        joinedAt: now,
        status: "active",
        isBye: false,
        seedRating: profile.currentRating ?? 3,
        createdAt: now,
      });
      this.repo.insertStaff(id, profileId, "organizer", now);
      for (let index = 0; index < courtsCount; index += 1) {
        this.repo.insertCourt({
          id: randomUUID(),
          tournamentId: id,
          name: `场地${index + 1}`,
          sortOrder: index,
          status: "available",
        });
      }
      this.createInvite(id, now);
      this.repo.insertAuditLog({
        tournamentId: id,
        actorProfileId: profileId,
        action: "tournament.created",
        entityType: "tournament",
        entityId: id,
        after: { name, courtsCount, targetScore },
        createdAt: now,
      });
      return this.toTournamentView(tournament);
    });
  }

  update(profileId: string, id: string, body: Record<string, unknown>): TournamentView {
    const tournament = this.requireTournament(id);
    this.requireOrganizer(tournament, profileId);
    if (tournament.status !== "draft") throw new AppError(409, "TOURNAMENT_LOCKED", "比赛已开始，无法修改配置");
    const name = body.name === undefined ? tournament.name : requiredString(body.name, "name", 60);
    const location = body.location === undefined ? tournament.location : optionalString(body.location, "location", 120) ?? "";
    const updated: StoredTournament = {
      ...tournament,
      name,
      location,
      startAt: body.startAt === undefined ? tournament.startAt : optionalDate(body.startAt, "startAt"),
      endAt: body.endAt === undefined ? tournament.endAt : optionalDate(body.endAt, "endAt"),
      updatedAt: new Date().toISOString(),
    };
    return this.repo.transaction(() => {
      this.repo.updateTournamentDetails(updated);
      this.repo.insertAuditLog({
        tournamentId: id,
        actorProfileId: profileId,
        action: "tournament.updated",
        entityType: "tournament",
        entityId: id,
        before: { name: tournament.name, location: tournament.location },
        after: { name: updated.name, location: updated.location },
        createdAt: updated.updatedAt,
      });
      return this.toTournamentView(updated);
    });
  }

  cancel(profileId: string, id: string): { status: string } {
    const tournament = this.requireTournament(id);
    this.requireOrganizer(tournament, profileId);
    if (tournament.status === "cancelled") return { status: "cancelled" };
    if (tournament.status === "completed") throw new AppError(409, "TOURNAMENT_COMPLETED", "已结束的比赛无法取消");
    return this.repo.transaction(() => {
      const now = new Date().toISOString();
      this.repo.updateTournamentStatus(id, "cancelled", now);
      this.repo.insertAuditLog({
        tournamentId: id,
        actorProfileId: profileId,
        action: "tournament.cancelled",
        entityType: "tournament",
        entityId: id,
        createdAt: now,
      });
      return { status: "cancelled" };
    });
  }

  // ---- invites / participants ----
  invite(profileId: string, id: string): {
    code: string;
    token: string;
    link: string;
    status: string;
    usedCount: number;
    maxUses: number;
  } {
    const tournament = this.requireTournament(id);
    this.requireOrganizer(tournament, profileId);
    const existing = this.repo.findActiveInvite(id);
    const invite = existing ?? this.repo.transaction(() => this.createInvite(id, new Date().toISOString()));
    return {
      code: invite.code,
      token: invite.token,
      link: invite.link,
      status: invite.status,
      usedCount: invite.usedCount,
      maxUses: invite.maxUses,
    };
  }

  revokeInvite(profileId: string, id: string): { status: string } {
    const tournament = this.requireTournament(id);
    this.requireOrganizer(tournament, profileId);
    return this.repo.transaction(() => {
      this.repo.revokeInvite(id);
      this.repo.insertAuditLog({
        tournamentId: id,
        actorProfileId: profileId,
        action: "invite.revoked",
        entityType: "tournament_invite",
        entityId: id,
        createdAt: new Date().toISOString(),
      });
      return { status: "revoked" };
    });
  }

  join(profileId: string, body: { code?: unknown; token?: unknown }): TournamentView {
    const code = optionalString(body.code, "code", 20)?.toUpperCase();
    const token = optionalString(body.token, "token", 64);
    if (!code && !token) throw new AppError(400, "INVITE_REQUIRED", "请提供邀请码或邀请链接");
    const invite = code ? this.repo.findInviteByCode(code) : this.repo.findInviteByToken(token!);
    if (!invite || invite.status !== "active") throw new AppError(404, "INVITE_NOT_FOUND", "邀请码无效或已撤销");
    if (invite.expiresAt && Date.parse(invite.expiresAt) < Date.now()) {
      throw new AppError(409, "INVITE_EXPIRED", "邀请码已过期");
    }
    const tournament = this.requireTournament(invite.tournamentId);
    if (tournament.status === "completed" || tournament.status === "cancelled") {
      throw new AppError(409, "TOURNAMENT_CLOSED", "比赛已结束或取消，无法加入");
    }
    if (this.repo.findParticipant(tournament.id, profileId)) {
      throw new AppError(409, "ALREADY_JOINED", "你已加入该比赛");
    }
    if (invite.usedCount >= invite.maxUses) throw new AppError(409, "INVITE_EXHAUSTED", "邀请码使用次数已达上限");
    if (this.repo.countActiveParticipants(tournament.id) >= tournament.maxParticipants) {
      throw new AppError(409, "TOURNAMENT_FULL", "参赛人数已满");
    }
    const profile = this.repo.profileSummary(profileId);
    if (!profile) throw new AppError(404, "PROFILE_NOT_FOUND", "球员档案不存在");

    return this.repo.transaction(() => {
      const now = new Date().toISOString();
      this.repo.insertParticipant({
        id: randomUUID(),
        tournamentId: tournament.id,
        profileId,
        joinedAt: now,
        status: "active",
        isBye: false,
        seedRating: profile.currentRating ?? 3,
        createdAt: now,
      });
      this.repo.incrementInviteUse(invite.id);
      this.repo.insertAuditLog({
        tournamentId: tournament.id,
        actorProfileId: profileId,
        action: "participant.joined",
        entityType: "tournament_participant",
        entityId: profileId,
        createdAt: now,
      });
      return this.toTournamentView(this.requireTournament(tournament.id));
    });
  }

  leave(profileId: string, id: string): { status: string } {
    const tournament = this.requireTournament(id);
    if (tournament.organizerProfileId === profileId) {
      throw new AppError(409, "ORGANIZER_CANNOT_LEAVE", "组织者不能退出比赛，请取消比赛");
    }
    const participant = this.repo.findParticipant(id, profileId);
    if (!participant) throw new AppError(404, "PARTICIPANT_NOT_FOUND", "你不是该比赛的参赛者");
    return this.repo.transaction(() => {
      this.repo.updateParticipantStatus(participant.id, "withdrew");
      this.repo.insertAuditLog({
        tournamentId: id,
        actorProfileId: profileId,
        action: "participant.left",
        entityType: "tournament_participant",
        entityId: participant.id,
        createdAt: new Date().toISOString(),
      });
      return { status: "withdrew" };
    });
  }

  updateParticipant(actorProfileId: string, id: string, participantId: string, status: unknown): { status: string } {
    const tournament = this.requireTournament(id);
    this.requireOrganizer(tournament, actorProfileId);
    const next = requiredEnum(status, "status", ["active", "withdrew", "paused"] as const);
    const participant = this.repo.listParticipants(id).find((item) => item.id === participantId);
    if (!participant) throw new AppError(404, "PARTICIPANT_NOT_FOUND", "参赛者不存在");
    return this.repo.transaction(() => {
      this.repo.updateParticipantStatus(participant.id, next);
      this.repo.insertAuditLog({
        tournamentId: id,
        actorProfileId,
        action: "participant.status_changed",
        entityType: "tournament_participant",
        entityId: participant.id,
        before: { status: participant.status },
        after: { status: next },
        createdAt: new Date().toISOString(),
      });
      return { status: next };
    });
  }

  // ---- schedule ----
  start(profileId: string, id: string): RoundView[] {
    const tournament = this.requireTournament(id);
    this.requireOrganizer(tournament, profileId);
    if (tournament.status === "active") return this.rounds(id);
    if (tournament.status !== "draft") throw new AppError(409, "TOURNAMENT_NOT_STARTABLE", "当前状态无法开赛");
    const participants = this.repo.listActiveParticipants(id);
    if (participants.length < 4) throw new AppError(422, "NOT_ENOUGH_PARTICIPANTS", "至少需要 4 名参赛者才能开赛");
    const courts = this.repo.listCourts(id);
    if (!courts.length) throw new AppError(422, "NO_COURTS", "请先配置比赛场地");
    const players: Player[] = participants.map((participant) => ({
      id: participant.profileId,
      rating: participant.seedRating ?? 3,
      status: "active",
    }));
    const params = {
      seed: seedFromString(id),
      balance: tournament.balanceLevels,
      weights: { ...DEFAULT_WEIGHTS },
    };
    const schedule = generateSchedule(players, courts.length, tournament.estimatedRounds, params);
    const violations = validateScheduleHardConstraints(schedule, players, courts.length);
    if (violations.length) throw new AppError(500, "SCHEDULE_INVALID", violations[0]);

    return this.repo.transaction(() => {
      const now = new Date().toISOString();
      const generationId = this.repo.insertScheduleGeneration({
        tournamentId: id,
        roundId: null,
        seed: params.seed,
        algorithmVersion: ALGORITHM_VERSION,
        params,
        generatedBy: profileId,
        createdAt: now,
      });
      this.persistSchedule(tournament, schedule, courts.map((court) => court.id), generationId, now);
      this.repo.updateTournamentStatus(id, "active", now);
      this.repo.insertAuditLog({
        tournamentId: id,
        actorProfileId: profileId,
        action: "schedule.generated",
        entityType: "tournament",
        entityId: id,
        after: { rounds: schedule.length },
        createdAt: now,
      });
      return this.rounds(id);
    });
  }

  regenerate(profileId: string, id: string, roundId: string, body: { fromRound?: unknown }): RoundView[] {
    const tournament = this.requireTournament(id);
    this.requireOrganizer(tournament, profileId);
    const target = this.repo.findRound(roundId);
    if (!target || target.tournamentId !== id) throw new AppError(404, "ROUND_NOT_FOUND", "轮次不存在");
    const fromRound = body.fromRound === undefined
      ? target.roundNumber
      : integerInRange(body.fromRound, "fromRound", 1, 999);
    const rounds = this.repo.listRounds(id);
    const regenerating = rounds.filter((round) => round.roundNumber >= fromRound);
    if (!regenerating.length) throw new AppError(409, "NOTHING_TO_REGENERATE", "没有可重新生成的轮次");
    const matches = this.repo.listMatches(id);
    const protectedStatuses = new Set<MatchStatus>(["in_progress", "completed", "confirmed", "disputed"]);
    const hasProtected = matches.some((match) =>
      regenerating.some((round) => round.id === match.roundId) && protectedStatuses.has(match.status),
    );
    if (hasProtected) throw new AppError(409, "ROUND_IN_PROGRESS", "存在已开始或已确认的比赛，无法重排该轮次");

    const participants = this.repo.listActiveParticipants(id);
    if (participants.length < 4) throw new AppError(422, "NOT_ENOUGH_PARTICIPANTS", "至少需要 4 名参赛者才能排赛");
    const courts = this.repo.listCourts(id);
    const players: Player[] = participants.map((participant) => ({
      id: participant.profileId,
      rating: participant.seedRating ?? 3,
      status: "active",
    }));
    const lockedSchedule: RoundSchedule[] = rounds.map((round) => this.roundToSchedule(round, matches));
    const params = {
      seed: seedFromString(id),
      balance: tournament.balanceLevels,
      weights: { ...DEFAULT_WEIGHTS },
    };
    const schedule = regenerateSchedule(players, courts.length, lockedSchedule, fromRound, params);
    const violations = validateScheduleHardConstraints(schedule, players, courts.length);
    if (violations.length) throw new AppError(500, "SCHEDULE_INVALID", violations[0]);

    return this.repo.transaction(() => {
      const now = new Date().toISOString();
      this.repo.deleteRoundsFrom(id, fromRound);
      const generationId = this.repo.insertScheduleGeneration({
        tournamentId: id,
        roundId: null,
        seed: params.seed + fromRound * 7919,
        algorithmVersion: ALGORITHM_VERSION,
        params,
        generatedBy: profileId,
        createdAt: now,
      });
      const regenerated = schedule.filter((round) => round.roundNumber >= fromRound);
      this.persistSchedule(tournament, regenerated, courts.map((court) => court.id), generationId, now);
      this.repo.insertAuditLog({
        tournamentId: id,
        actorProfileId: profileId,
        action: "schedule.regenerated",
        entityType: "tournament",
        entityId: id,
        after: { fromRound },
        createdAt: now,
      });
      return this.rounds(id);
    });
  }

  rounds(id: string): RoundView[] {
    this.requireTournament(id);
    const rounds = this.repo.listRounds(id);
    const matches = this.repo.listMatches(id);
    const courts = this.repo.listCourts(id);
    const courtById = new Map(courts.map((court) => [court.id, court.name]));
    return rounds.map((round) => ({
      ...round,
      matches: matches
        .filter((match) => match.roundId === round.id)
        .map((match) => this.toMatchView(match, courtById.get(match.courtId ?? "") ?? null)),
      byes: this.repo.listByes(round.id),
    }));
  }

  matches(id: string, roundId?: string): MatchView[] {
    this.requireTournament(id);
    const courts = new Map(this.repo.listCourts(id).map((court) => [court.id, court.name]));
    return this.repo.listMatches(id, roundId).map((match) => this.toMatchView(match, courts.get(match.courtId ?? "") ?? null));
  }

  myMatches(profileId: string, id: string): { matches: MatchView[]; byes: { roundNumber: number }[] } {
    this.requireTournament(id);
    const myMatchIds = new Set(
      this.repo.listMatchPlayerRowsForTournament(id)
        .filter((row) => row.profileId === profileId)
        .map((row) => row.matchId),
    );
    const rounds = this.repo.listRounds(id);
    const roundById = new Map(rounds.map((round) => [round.id, round]));
    const courts = new Map(this.repo.listCourts(id).map((court) => [court.id, court.name]));
    const matches = this.repo.listMatches(id)
      .filter((match) => myMatchIds.has(match.id))
      .map((match) => this.toMatchView(match, courts.get(match.courtId ?? "") ?? null))
      .sort((a, b) => (roundById.get(a.roundId)?.roundNumber ?? 0) - (roundById.get(b.roundId)?.roundNumber ?? 0));
    const byes = rounds
      .filter((round) => this.repo.listByes(round.id).some((bye) => bye.profileId === profileId))
      .map((round) => ({ roundNumber: round.roundNumber }));
    return { matches, byes };
  }

  // ---- matches / scoring ----
  matchDetail(matchId: string): MatchDetailView {
    const match = this.requireMatch(matchId);
    const courts = new Map(this.repo.listCourts(match.tournamentId).map((court) => [court.id, court.name]));
    const base = this.toMatchView(match, courts.get(match.courtId ?? "") ?? null);
    return {
      ...base,
      events: this.repo.listScoreEvents(match.id),
      confirmations: this.repo.listConfirmations(match.id),
    };
  }

  startMatch(profileId: string, matchId: string): MatchView {
    const match = this.requireMatch(matchId);
    const tournament = this.requireTournament(match.tournamentId);
    this.requireMatchOperator(tournament, match, profileId);
    if (match.status === "in_progress") return this.matchView(match);
    if (match.status !== "scheduled") throw new AppError(409, "MATCH_NOT_STARTABLE", "该比赛当前无法开始");
    return this.repo.transaction(() => {
      const now = new Date().toISOString();
      this.repo.updateMatch({ ...match, status: "in_progress", startedAt: now, updatedAt: now });
      this.repo.insertAuditLog({
        tournamentId: match.tournamentId,
        actorProfileId: profileId,
        action: "match.started",
        entityType: "match",
        entityId: match.id,
        createdAt: now,
      });
      return this.matchView(this.requireMatch(match.id));
    });
  }

  scorePoint(profileId: string, matchId: string, body: { team?: unknown }, clientEventId: string): MatchDetailView {
    const match = this.requireMatch(matchId);
    const tournament = this.requireTournament(match.tournamentId);
    this.requireMatchOperator(tournament, match, profileId);
    const team = requiredEnum(body.team, "team", ["a", "b"] as const);
    if (this.repo.findScoreEventByClientEvent(clientEventId)) return this.matchDetail(match.id);
    if (match.status !== "in_progress") throw new AppError(409, "MATCH_NOT_IN_PROGRESS", "比赛尚未开始或已结束");
    const rule = this.scoringRule(tournament);
    const events = this.repo.listScoreEvents(match.id).map(toCoreEvent);
    let appended: ScoreEvent;
    try {
      appended = applyScore(events, rule, match.id, team, clientEventId, profileId);
    } catch (error) {
      if (error instanceof Error && error.message.startsWith("MATCH_COMPLETE")) {
        throw new AppError(409, "MATCH_COMPLETE", "比赛已结束，无法继续记分");
      }
      throw error;
    }
    const outcome = isMatchComplete([...events, appended], rule);
    return this.repo.transaction(() => {
      const now = new Date().toISOString();
      this.repo.insertScoreEvent(toStoredEvent(appended));
      this.repo.updateMatch({
        ...match,
        scoreA: outcome.scoreA,
        scoreB: outcome.scoreB,
        winner: outcome.complete ? outcome.winner : match.winner,
        status: outcome.complete ? "completed" : "in_progress",
        endedAt: outcome.complete ? now : match.endedAt,
        updatedAt: now,
      });
      this.repo.insertAuditLog({
        tournamentId: match.tournamentId,
        actorProfileId: profileId,
        action: "match.scored",
        entityType: "match",
        entityId: match.id,
        after: { team, scoreA: outcome.scoreA, scoreB: outcome.scoreB },
        createdAt: now,
      });
      return this.matchDetail(match.id);
    });
  }

  undoScore(profileId: string, matchId: string, clientEventId: string): MatchDetailView {
    const match = this.requireMatch(matchId);
    const tournament = this.requireTournament(match.tournamentId);
    this.requireMatchOperator(tournament, match, profileId);
    if (this.repo.findScoreEventByClientEvent(clientEventId)) return this.matchDetail(match.id);
    if (match.status === "confirmed" || match.status === "disputed") {
      throw new AppError(409, "MATCH_LOCKED", "比赛结果已锁定，无法撤销");
    }
    if (match.status !== "in_progress" && match.status !== "completed") {
      throw new AppError(409, "MATCH_NOT_STARTED", "比赛尚未开始，无法撤销");
    }
    const rule = this.scoringRule(tournament);
    const events = this.repo.listScoreEvents(match.id).map(toCoreEvent);
    const undo = undoLastScore(events, match.id, clientEventId, profileId);
    const outcome = isMatchComplete([...events, undo], rule);
    return this.repo.transaction(() => {
      const now = new Date().toISOString();
      this.repo.insertScoreEvent(toStoredEvent(undo));
      this.repo.updateMatch({
        ...match,
        scoreA: outcome.scoreA,
        scoreB: outcome.scoreB,
        winner: outcome.complete ? outcome.winner : null,
        status: outcome.complete ? "completed" : "in_progress",
        endedAt: outcome.complete ? now : null,
        updatedAt: now,
      });
      this.repo.insertAuditLog({
        tournamentId: match.tournamentId,
        actorProfileId: profileId,
        action: "match.undo",
        entityType: "match",
        entityId: match.id,
        after: { scoreA: outcome.scoreA, scoreB: outcome.scoreB },
        createdAt: now,
      });
      return this.matchDetail(match.id);
    });
  }

  endMatch(profileId: string, matchId: string): MatchView {
    const match = this.requireMatch(matchId);
    const tournament = this.requireTournament(match.tournamentId);
    this.requireMatchOperator(tournament, match, profileId);
    if (match.status === "confirmed") throw new AppError(409, "MATCH_CONFIRMED", "比赛结果已确认");
    if (match.status === "completed") return this.matchView(match);
    if (match.status !== "in_progress") throw new AppError(409, "MATCH_NOT_STARTED", "比赛尚未开始");
    const score = currentScore(this.repo.listScoreEvents(match.id).map(toCoreEvent));
    const winner: "a" | "b" | "draw" = score.a === score.b ? "draw" : score.a > score.b ? "a" : "b";
    return this.repo.transaction(() => {
      const now = new Date().toISOString();
      this.repo.updateMatch({
        ...match,
        status: "completed",
        scoreA: score.a,
        scoreB: score.b,
        winner,
        endedAt: now,
        updatedAt: now,
      });
      this.repo.insertAuditLog({
        tournamentId: match.tournamentId,
        actorProfileId: profileId,
        action: "match.ended",
        entityType: "match",
        entityId: match.id,
        after: { scoreA: score.a, scoreB: score.b, winner },
        createdAt: now,
      });
      return this.matchView(this.requireMatch(match.id));
    });
  }

  confirmMatch(profileId: string, matchId: string): { match: MatchView; standings: StandingView[] } {
    const match = this.requireMatch(matchId);
    const tournament = this.requireTournament(match.tournamentId);
    this.requireOrganizer(tournament, profileId);
    if (match.status === "confirmed") {
      return { match: this.matchView(match), standings: this.repo.listStandings(tournament.id) };
    }
    if (match.status !== "completed" && match.status !== "disputed") {
      throw new AppError(409, "MATCH_NOT_COMPLETED", "只有已结束的比赛才能确认结果");
    }
    return this.repo.transaction(() => {
      const now = new Date().toISOString();
      this.repo.updateMatch({ ...match, status: "confirmed", updatedAt: now });
      this.repo.insertConfirmation(match.id, profileId, "confirmed", "", now);
      this.repo.insertAuditLog({
        tournamentId: tournament.id,
        actorProfileId: profileId,
        action: "match.confirmed",
        entityType: "match",
        entityId: match.id,
        after: { scoreA: match.scoreA, scoreB: match.scoreB, winner: match.winner },
        createdAt: now,
      });
      const standings = this.recalculateStandingsInternal(tournament, profileId, now);
      return { match: this.matchView(this.requireMatch(match.id)), standings };
    });
  }

  disputeMatch(profileId: string, matchId: string): MatchView {
    const match = this.requireMatch(matchId);
    const tournament = this.requireTournament(match.tournamentId);
    const isParticipant = this.repo.listMatchPlayers(match.id).some((player) => player.profileId === profileId);
    if (tournament.organizerProfileId !== profileId && !isParticipant) {
      throw new AppError(403, "FORBIDDEN", "只有参赛者或组织者可以提出争议");
    }
    if (match.status === "confirmed") throw new AppError(409, "MATCH_CONFIRMED", "比赛结果已确认，无法争议");
    if (match.status !== "completed" && match.status !== "disputed") {
      throw new AppError(409, "MATCH_NOT_COMPLETED", "比赛尚未结束，无法提出争议");
    }
    return this.repo.transaction(() => {
      const now = new Date().toISOString();
      if (match.status !== "disputed") {
        this.repo.updateMatch({ ...match, status: "disputed", updatedAt: now });
        this.repo.insertConfirmation(match.id, profileId, "disputed", "", now);
      }
      this.repo.insertAuditLog({
        tournamentId: tournament.id,
        actorProfileId: profileId,
        action: "match.disputed",
        entityType: "match",
        entityId: match.id,
        createdAt: now,
      });
      return this.matchView(this.requireMatch(match.id));
    });
  }

  // ---- standings ----
  standings(id: string): StandingView[] {
    this.requireTournament(id);
    return this.repo.listStandings(id);
  }

  recalculateStandings(profileId: string, id: string): StandingView[] {
    const tournament = this.requireTournament(id);
    this.requireOrganizer(tournament, profileId);
    return this.repo.transaction(() => this.recalculateStandingsInternal(tournament, profileId, new Date().toISOString()));
  }

  snapshots(id: string) {
    this.requireTournament(id);
    return this.repo.listSnapshots(id);
  }

  complete(profileId: string, id: string) {
    const tournament = this.requireTournament(id);
    this.requireOrganizer(tournament, profileId);
    if (tournament.status === "completed") {
      return { tournament: this.toTournamentView(tournament), standings: this.repo.listStandings(id) };
    }
    if (tournament.status !== "active") throw new AppError(409, "TOURNAMENT_NOT_ACTIVE", "只有进行中的比赛才能结束");
    return this.repo.transaction(() => {
      const now = new Date().toISOString();
      this.repo.updateTournamentStatus(id, "completed", now);
      this.repo.insertAuditLog({
        tournamentId: id,
        actorProfileId: profileId,
        action: "tournament.completed",
        entityType: "tournament",
        entityId: id,
        createdAt: now,
      });
      const standings = this.recalculateStandingsInternal(this.requireTournament(id), profileId, now);
      return { tournament: this.toTournamentView(this.requireTournament(id)), standings };
    });
  }

  // ---- history / report ----
  history(id: string): { partners: HistoryEntry[]; opponents: OpponentHistoryEntry[] } {
    this.requireTournament(id);
    return this.computeHistory(id);
  }

  report(id: string) {
    const tournament = this.requireTournament(id);
    const participants = this.repo.listParticipants(id);
    const history = this.computeHistory(id);
    return {
      tournament: this.toTournamentView(tournament),
      participants,
      standings: this.repo.listStandings(id),
      rounds: this.rounds(id),
      partnerHistory: history.partners,
      opponentHistory: history.opponents,
    };
  }

  // ---- internals ----
  private requireTournament(id: string): StoredTournament {
    const tournament = this.repo.findTournament(id);
    if (!tournament) throw new AppError(404, "TOURNAMENT_NOT_FOUND", "比赛不存在");
    return tournament;
  }

  private requireMatch(id: string): StoredMatch {
    const match = this.repo.findMatch(id);
    if (!match) throw new AppError(404, "MATCH_NOT_FOUND", "比赛场次不存在");
    return match;
  }

  private requireOrganizer(tournament: StoredTournament, profileId: string): void {
    if (tournament.organizerProfileId !== profileId) {
      throw new AppError(403, "FORBIDDEN", "只有组织者可以执行该操作");
    }
  }

  private requireMatchOperator(tournament: StoredTournament, match: StoredMatch, profileId: string): void {
    if (tournament.organizerProfileId === profileId) return;
    if (this.repo.hasStaffRole(tournament.id, profileId, ["organizer", "scorer", "referee"])) return;
    if (this.repo.listMatchPlayers(match.id).some((player) => player.profileId === profileId)) return;
    throw new AppError(403, "FORBIDDEN", "你不是该场比赛的授权记分员");
  }

  private scoringRule(tournament: StoredTournament): ScoringRule {
    return tournament.maxScoreCap === null
      ? { targetScore: tournament.targetScore, winMargin: tournament.winMargin }
      : { targetScore: tournament.targetScore, winMargin: tournament.winMargin, maxScoreCap: tournament.maxScoreCap };
  }

  private standingRule(tournament: StoredTournament): StandingRule {
    return {
      winPoints: tournament.winPoints,
      drawPoints: tournament.drawPoints,
      lossPoints: tournament.lossPoints,
    };
  }

  private recalculateStandingsInternal(tournament: StoredTournament, actorProfileId: string, now: string): StandingView[] {
    const confirmed: ConfirmedMatch[] = this.repo.listConfirmedMatchesWithPlayers(tournament.id)
      .filter((match) => match.teamA.length === 2 && match.teamB.length === 2 && match.winner !== null)
      .map((match) => ({
        id: match.id,
        teamA: [match.teamA[0], match.teamA[1]],
        teamB: [match.teamB[0], match.teamB[1]],
        scoreA: match.scoreA,
        scoreB: match.scoreB,
        winner: match.winner as "a" | "b" | "draw",
      }));
    const computed = computeStandings(confirmed, this.standingRule(tournament));
    const activeParticipants = this.repo.listParticipants(tournament.id)
      .filter((participant) => participant.status !== "withdrew");
    const known = new Set(computed.map((row) => row.profileId));
    const zeroRank = computed.length ? Math.max(...computed.map((row) => row.rank)) + 1 : 1;
    const rows = [
      ...computed.map((row) => ({
        profileId: row.profileId,
        played: row.played,
        wins: row.wins,
        losses: row.losses,
        draws: row.draws,
        pointsFor: row.pointsFor,
        pointsAgainst: row.pointsAgainst,
        pointDiff: row.pointDiff,
        winRate: row.winRate,
        score: row.score,
        rank: row.rank,
        computedAt: now,
      })),
      ...activeParticipants
        .filter((participant) => !known.has(participant.profileId))
        .map((participant) => ({
          profileId: participant.profileId,
          played: 0,
          wins: 0,
          losses: 0,
          draws: 0,
          pointsFor: 0,
          pointsAgainst: 0,
          pointDiff: 0,
          winRate: 0,
          score: 0,
          rank: zeroRank,
          computedAt: now,
        })),
    ];
    const version = this.repo.nextSnapshotVersion(tournament.id);
    const snapshotId = randomUUID();
    this.repo.insertSnapshot({
      id: snapshotId,
      tournamentId: tournament.id,
      version,
      computedAt: now,
      ruleVersion: `standing-${tournament.winPoints}-${tournament.drawPoints}-${tournament.lossPoints}`,
      data: rows,
    });
    this.repo.replaceStandings(tournament.id, snapshotId, rows);
    this.repo.insertAuditLog({
      tournamentId: tournament.id,
      actorProfileId,
      action: "standings.recalculated",
      entityType: "tournament",
      entityId: tournament.id,
      after: { version, rows: rows.length },
      createdAt: now,
    });
    return this.repo.listStandings(tournament.id);
  }

  private computeHistory(id: string): { partners: HistoryEntry[]; opponents: OpponentHistoryEntry[] } {
    const rows = this.repo.listMatchPlayerRowsForTournament(id);
    const names = new Map<string, string>();
    for (const row of rows) names.set(row.profileId, row.displayName);
    const byMatch = new Map<string, { a: string[]; b: string[] }>();
    for (const row of rows) {
      let entry = byMatch.get(row.matchId);
      if (!entry) {
        entry = { a: [], b: [] };
        byMatch.set(row.matchId, entry);
      }
      if (row.team === "a") entry.a.push(row.profileId);
      else entry.b.push(row.profileId);
    }
    const partnerCounts = new Map<string, Map<string, number>>();
    const opponentCounts = new Map<string, Map<string, number>>();
    const bump = (map: Map<string, Map<string, number>>, owner: string, other: string) => {
      let inner = map.get(owner);
      if (!inner) {
        inner = new Map();
        map.set(owner, inner);
      }
      inner.set(other, (inner.get(other) ?? 0) + 1);
    };
    for (const match of byMatch.values()) {
      if (match.a.length === 2) {
        bump(partnerCounts, match.a[0], match.a[1]);
        bump(partnerCounts, match.a[1], match.a[0]);
      }
      if (match.b.length === 2) {
        bump(partnerCounts, match.b[0], match.b[1]);
        bump(partnerCounts, match.b[1], match.b[0]);
      }
      for (const a of match.a) for (const b of match.b) {
        bump(opponentCounts, a, b);
        bump(opponentCounts, b, a);
      }
    }
    const nameOf = (profileId: string) => names.get(profileId) ?? profileId;
    const partners: HistoryEntry[] = [...partnerCounts.entries()].map(([profileId, inner]) => ({
      profileId,
      displayName: nameOf(profileId),
      partners: [...inner.entries()]
        .map(([otherId, count]) => ({ profileId: otherId, displayName: nameOf(otherId), count }))
        .sort((x, y) => y.count - x.count || x.profileId.localeCompare(y.profileId)),
    }));
    const opponents: OpponentHistoryEntry[] = [...opponentCounts.entries()].map(([profileId, inner]) => ({
      profileId,
      displayName: nameOf(profileId),
      opponents: [...inner.entries()]
        .map(([otherId, count]) => ({ profileId: otherId, displayName: nameOf(otherId), count }))
        .sort((x, y) => y.count - x.count || x.profileId.localeCompare(y.profileId)),
    }));
    return { partners, opponents };
  }

  private persistSchedule(
    tournament: StoredTournament,
    schedule: readonly RoundSchedule[],
    courtIds: readonly string[],
    generationId: string,
    now: string,
  ): void {
    for (const round of schedule) {
      const roundId = randomUUID();
      this.repo.insertRound({
        id: roundId,
        tournamentId: tournament.id,
        roundNumber: round.roundNumber,
        status: "scheduled",
        scheduleGenerationId: generationId,
        startedAt: null,
        endedAt: null,
        createdAt: now,
      });
      for (const match of round.matches) {
        this.repo.insertMatch({
          id: randomUUID(),
          tournamentId: tournament.id,
          roundId,
          courtId: courtIds[match.court] ?? null,
          teamA: match.teamA,
          teamB: match.teamB,
          createdAt: now,
        });
      }
      for (const profileId of round.byes) this.repo.insertBye(roundId, profileId, now);
    }
  }

  private roundToSchedule(round: StoredRound, matches: readonly StoredMatch[]): RoundSchedule {
    const assignments: MatchAssignment[] = matches
      .filter((match) => match.roundId === round.id)
      .map((match) => {
        const players = this.repo.listMatchPlayers(match.id);
        const teamA = players.filter((player) => player.team === "a").map((player) => player.profileId);
        const teamB = players.filter((player) => player.team === "b").map((player) => player.profileId);
        return {
          court: 0,
          teamA: [teamA[0], teamA[1]] as [string, string],
          teamB: [teamB[0], teamB[1]] as [string, string],
        };
      });
    const byes = this.repo.listByes(round.id).map((bye) => bye.profileId);
    return { roundNumber: round.roundNumber, matches: assignments, byes };
  }

  private toTournamentView(tournament: StoredTournament): TournamentView {
    return {
      ...tournament,
      participantCount: this.repo.countActiveParticipants(tournament.id),
    };
  }

  private matchView(match: StoredMatch): MatchView {
    const courts = new Map(this.repo.listCourts(match.tournamentId).map((court) => [court.id, court.name]));
    return this.toMatchView(match, courts.get(match.courtId ?? "") ?? null);
  }

  private toMatchView(match: StoredMatch, courtName: string | null): MatchView {
    const players = this.repo.listMatchPlayers(match.id);
    const events = this.repo.listScoreEvents(match.id);
    const score = currentScore(events.map(toCoreEvent));
    return {
      id: match.id,
      tournamentId: match.tournamentId,
      roundId: match.roundId,
      courtName,
      status: match.status,
      scoreA: score.a,
      scoreB: score.b,
      winner: match.winner,
      startedAt: match.startedAt,
      endedAt: match.endedAt,
      teamA: players.filter((player) => player.team === "a").map(toPlayerView),
      teamB: players.filter((player) => player.team === "b").map(toPlayerView),
      eventCount: events.length,
      createdAt: match.createdAt,
      updatedAt: match.updatedAt,
    };
  }

  private createInvite(tournamentId: string, now: string): StoredInvite {
    let code = randomCode();
    for (let attempt = 0; attempt < 20 && this.repo.findInviteByCode(code); attempt += 1) {
      code = randomCode();
    }
    const invite: StoredInvite = {
      id: randomUUID(),
      tournamentId,
      token: randomUUID(),
      code,
      link: `https://pickleball.app/join?code=${code}`,
      status: "active",
      maxUses: 100,
      usedCount: 0,
      expiresAt: null,
      createdAt: now,
    };
    this.repo.insertInvite(invite);
    return invite;
  }
}

function toPlayerView(player: { profileId: string; displayName: string; avatarUrl: string | null }): MatchPlayerView {
  return { profileId: player.profileId, displayName: player.displayName, avatarUrl: player.avatarUrl };
}

function toCoreEvent(event: StoredScoreEvent): ScoreEvent {
  return {
    id: event.id,
    matchId: event.matchId,
    team: event.team,
    pointNumber: event.pointNumber,
    scoreAAfter: event.scoreAAfter,
    scoreBAfter: event.scoreBAfter,
    ...(event.undoOf ? { undoOf: event.undoOf } : {}),
    ...(event.operatorProfileId ? { operatorId: event.operatorProfileId } : {}),
    clientEventId: event.clientEventId,
    createdAt: Date.parse(event.createdAt),
  };
}

function toStoredEvent(event: ScoreEvent): StoredScoreEvent {
  return {
    id: event.id,
    matchId: event.matchId,
    team: event.team,
    pointNumber: event.pointNumber,
    scoreAAfter: event.scoreAAfter,
    scoreBAfter: event.scoreBAfter,
    undoOf: event.undoOf ?? null,
    operatorProfileId: event.operatorId ?? null,
    clientEventId: event.clientEventId,
    source: "server",
    createdAt: new Date(event.createdAt).toISOString(),
  };
}

function randomCode(): string {
  let code = "";
  for (let index = 0; index < 6; index += 1) {
    code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
  }
  return code;
}

function seedFromString(value: string): number {
  let hash = 0;
  for (const char of value) hash = (hash * 31 + char.charCodeAt(0)) % 2_147_483_647;
  return hash || 42;
}

function requiredString(value: unknown, field: string, maxLength: number): string {
  if (typeof value !== "string" || !value.trim() || value.trim().length > maxLength) {
    throw new AppError(400, "INVALID_TOURNAMENT_INPUT", `${field} 需为 1~${maxLength} 个字符`);
  }
  return value.trim();
}

function optionalString(value: unknown, field: string, maxLength: number): string | undefined {
  if (value === undefined) return undefined;
  if (value === null || value === "") return "";
  if (typeof value !== "string" || value.trim().length > maxLength) {
    throw new AppError(400, "INVALID_TOURNAMENT_INPUT", `${field} 格式无效`);
  }
  return value.trim();
}

function integerInRange(value: unknown, field: string, min: number, max: number): number {
  const parsed = typeof value === "number" ? value : typeof value === "string" && value.trim() ? Number(value) : Number.NaN;
  if (!Number.isInteger(parsed) || parsed < min || parsed > max) {
    throw new AppError(400, "INVALID_TOURNAMENT_INPUT", `${field} 需为 ${min}~${max} 的整数`);
  }
  return parsed;
}

function booleanValue(value: unknown, field: string): boolean {
  if (value === true || value === "true") return true;
  if (value === false || value === "false") return false;
  throw new AppError(400, "INVALID_TOURNAMENT_INPUT", `${field} 需为布尔值`);
}

function requiredEnum<T extends string>(value: unknown, field: string, allowed: readonly T[]): T {
  if (typeof value !== "string" || !allowed.includes(value as T)) {
    throw new AppError(400, "INVALID_TOURNAMENT_INPUT", `${field} 仅支持 ${allowed.join(" / ")}`);
  }
  return value as T;
}

function optionalDate(value: unknown, field: string): string | null {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string" || !Number.isFinite(Date.parse(value))) {
    throw new AppError(400, "INVALID_TOURNAMENT_INPUT", `${field} 需为有效时间`);
  }
  return new Date(value).toISOString();
}
