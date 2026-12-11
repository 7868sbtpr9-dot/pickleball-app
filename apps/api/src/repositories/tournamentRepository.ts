import { randomUUID } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";

export type TournamentStatus = "draft" | "active" | "completed" | "cancelled";
export type ParticipantStatus = "active" | "withdrew" | "paused";
export type MatchStatus = "scheduled" | "in_progress" | "completed" | "confirmed" | "disputed";
export type Team = "a" | "b";
export type Winner = Team | "draw";

export interface StoredTournament {
  id: string;
  organizerProfileId: string;
  name: string;
  location: string;
  startAt: string | null;
  endAt: string | null;
  maxParticipants: number;
  courtsCount: number;
  format: "rotating_doubles";
  targetScore: number;
  winMargin: number;
  maxScoreCap: number | null;
  winPoints: number;
  drawPoints: number;
  lossPoints: number;
  pointDiffRule: "enabled" | "disabled";
  balanceLevels: boolean;
  estimatedRounds: number;
  estimatedDurationMin: number;
  scoringRuleVersion: string;
  status: TournamentStatus;
  createdAt: string;
  updatedAt: string;
}

export interface StoredParticipant {
  id: string;
  tournamentId: string;
  profileId: string;
  joinedAt: string;
  status: ParticipantStatus;
  isBye: boolean;
  seedRating: number | null;
  createdAt: string;
}

export interface ParticipantView extends StoredParticipant {
  displayName: string;
  avatarUrl: string | null;
}

export interface StoredCourt {
  id: string;
  tournamentId: string;
  name: string;
  sortOrder: number;
  status: string;
}

export interface StoredInvite {
  id: string;
  tournamentId: string;
  token: string;
  code: string;
  link: string;
  status: "active" | "revoked" | "expired";
  maxUses: number;
  usedCount: number;
  expiresAt: string | null;
  createdAt: string;
}

export interface StoredRound {
  id: string;
  tournamentId: string;
  roundNumber: number;
  status: "scheduled" | "in_progress" | "completed";
  scheduleGenerationId: string | null;
  startedAt: string | null;
  endedAt: string | null;
  createdAt: string;
}

export interface StoredMatch {
  id: string;
  tournamentId: string;
  roundId: string;
  courtId: string | null;
  status: MatchStatus;
  scoreA: number;
  scoreB: number;
  winner: Winner | null;
  startedAt: string | null;
  endedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface MatchPlayerRow {
  matchId: string;
  profileId: string;
  team: Team;
  displayName: string;
  avatarUrl: string | null;
}

export interface StoredScoreEvent {
  id: string;
  matchId: string;
  team: Team;
  pointNumber: number;
  scoreAAfter: number;
  scoreBAfter: number;
  undoOf: string | null;
  operatorProfileId: string | null;
  clientEventId: string;
  source: "local" | "server";
  createdAt: string;
}

export interface StoredStanding {
  id: string;
  tournamentId: string;
  profileId: string;
  played: number;
  wins: number;
  losses: number;
  draws: number;
  pointsFor: number;
  pointsAgainst: number;
  pointDiff: number;
  winRate: number;
  score: number;
  rank: number;
  snapshotId: string | null;
  computedAt: string;
}

export interface StandingView extends StoredStanding {
  displayName: string;
  avatarUrl: string | null;
}

export interface StoredSnapshot {
  id: string;
  tournamentId: string;
  version: number;
  computedAt: string;
  ruleVersion: string;
  data: unknown;
}

export interface CreateMatchInput {
  id: string;
  tournamentId: string;
  roundId: string;
  courtId: string | null;
  teamA: [string, string];
  teamB: [string, string];
  createdAt: string;
}

interface TournamentRow {
  id: string;
  organizer_profile_id: string;
  name: string;
  location: string;
  start_at: string | null;
  end_at: string | null;
  max_participants: number;
  courts_count: number;
  format: "rotating_doubles";
  target_score: number;
  win_margin: number;
  max_score_cap: number | null;
  win_points: number;
  draw_points: number;
  loss_points: number;
  point_diff_rule: "enabled" | "disabled";
  balance_levels: number;
  estimated_rounds: number;
  estimated_duration_min: number;
  scoring_rule_version: string;
  status: TournamentStatus;
  created_at: string;
  updated_at: string;
}

interface ParticipantRow {
  id: string;
  tournament_id: string;
  profile_id: string;
  joined_at: string;
  status: ParticipantStatus;
  is_bye: number;
  seed_rating: number | null;
  created_at: string;
  display_name: string;
  avatar_url: string | null;
}

interface CourtRow {
  id: string;
  tournament_id: string;
  name: string;
  sort_order: number;
  status: string;
}

interface InviteRow {
  id: string;
  tournament_id: string;
  token: string;
  code: string;
  link: string;
  status: "active" | "revoked" | "expired";
  max_uses: number;
  used_count: number;
  expires_at: string | null;
  created_at: string;
}

interface RoundRow {
  id: string;
  tournament_id: string;
  round_number: number;
  status: "scheduled" | "in_progress" | "completed";
  schedule_generation_id: string | null;
  started_at: string | null;
  ended_at: string | null;
  created_at: string;
}

interface MatchRow {
  id: string;
  tournament_id: string;
  round_id: string;
  court_id: string | null;
  status: MatchStatus;
  score_a: number;
  score_b: number;
  winner: Winner | null;
  started_at: string | null;
  ended_at: string | null;
  created_at: string;
  updated_at: string;
}

interface MatchPlayerDbRow {
  match_id: string;
  profile_id: string;
  team: Team;
  display_name: string;
  avatar_url: string | null;
}

interface ScoreEventRow {
  id: string;
  match_id: string;
  team: Team;
  point_number: number;
  score_a_after: number;
  score_b_after: number;
  undo_of: string | null;
  operator_profile_id: string | null;
  client_event_id: string;
  source: "local" | "server";
  created_at: string;
}

interface StandingRow {
  id: string;
  tournament_id: string;
  profile_id: string;
  played: number;
  wins: number;
  losses: number;
  draws: number;
  points_for: number;
  points_against: number;
  point_diff: number;
  win_rate: number;
  score: number;
  rank: number;
  snapshot_id: string | null;
  computed_at: string;
  display_name: string;
  avatar_url: string | null;
}

interface SnapshotRow {
  id: string;
  tournament_id: string;
  version: number;
  computed_at: string;
  rule_version: string;
  data_json: string;
}

function mapTournament(row: TournamentRow): StoredTournament {
  return {
    id: row.id,
    organizerProfileId: row.organizer_profile_id,
    name: row.name,
    location: row.location,
    startAt: row.start_at,
    endAt: row.end_at,
    maxParticipants: row.max_participants,
    courtsCount: row.courts_count,
    format: row.format,
    targetScore: row.target_score,
    winMargin: row.win_margin,
    maxScoreCap: row.max_score_cap,
    winPoints: row.win_points,
    drawPoints: row.draw_points,
    lossPoints: row.loss_points,
    pointDiffRule: row.point_diff_rule,
    balanceLevels: row.balance_levels === 1,
    estimatedRounds: row.estimated_rounds,
    estimatedDurationMin: row.estimated_duration_min,
    scoringRuleVersion: row.scoring_rule_version,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapParticipant(row: ParticipantRow): ParticipantView {
  return {
    id: row.id,
    tournamentId: row.tournament_id,
    profileId: row.profile_id,
    joinedAt: row.joined_at,
    status: row.status,
    isBye: row.is_bye === 1,
    seedRating: row.seed_rating,
    createdAt: row.created_at,
    displayName: row.display_name,
    avatarUrl: row.avatar_url,
  };
}

function mapCourt(row: CourtRow): StoredCourt {
  return {
    id: row.id,
    tournamentId: row.tournament_id,
    name: row.name,
    sortOrder: row.sort_order,
    status: row.status,
  };
}

function mapInvite(row: InviteRow): StoredInvite {
  return {
    id: row.id,
    tournamentId: row.tournament_id,
    token: row.token,
    code: row.code,
    link: row.link,
    status: row.status,
    maxUses: row.max_uses,
    usedCount: row.used_count,
    expiresAt: row.expires_at,
    createdAt: row.created_at,
  };
}

function mapRound(row: RoundRow): StoredRound {
  return {
    id: row.id,
    tournamentId: row.tournament_id,
    roundNumber: row.round_number,
    status: row.status,
    scheduleGenerationId: row.schedule_generation_id,
    startedAt: row.started_at,
    endedAt: row.ended_at,
    createdAt: row.created_at,
  };
}

function mapMatch(row: MatchRow): StoredMatch {
  return {
    id: row.id,
    tournamentId: row.tournament_id,
    roundId: row.round_id,
    courtId: row.court_id,
    status: row.status,
    scoreA: row.score_a,
    scoreB: row.score_b,
    winner: row.winner,
    startedAt: row.started_at,
    endedAt: row.ended_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapScoreEvent(row: ScoreEventRow): StoredScoreEvent {
  return {
    id: row.id,
    matchId: row.match_id,
    team: row.team,
    pointNumber: row.point_number,
    scoreAAfter: row.score_a_after,
    scoreBAfter: row.score_b_after,
    undoOf: row.undo_of,
    operatorProfileId: row.operator_profile_id,
    clientEventId: row.client_event_id,
    source: row.source,
    createdAt: row.created_at,
  };
}

export class SqliteTournamentRepository {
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

  // ---- profiles ----
  profileSummary(profileId: string): { displayName: string; avatarUrl: string | null; currentRating: number | null } | undefined {
    return this.db.prepare(
      "SELECT display_name AS displayName, avatar_url AS avatarUrl, current_rating AS currentRating FROM player_profiles WHERE id = ?",
    ).get(profileId) as unknown as
      | { displayName: string; avatarUrl: string | null; currentRating: number | null }
      | undefined;
  }

  // ---- tournaments ----
  insertTournament(tournament: StoredTournament): void {
    this.db.prepare(`
      INSERT INTO tournaments(
        id, organizer_profile_id, name, location, start_at, end_at,
        max_participants, courts_count, format, target_score, win_margin, max_score_cap,
        win_points, draw_points, loss_points, point_diff_rule, balance_levels,
        estimated_rounds, estimated_duration_min, scoring_rule_version,
        status, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      tournament.id, tournament.organizerProfileId, tournament.name, tournament.location,
      tournament.startAt, tournament.endAt, tournament.maxParticipants, tournament.courtsCount,
      tournament.format, tournament.targetScore, tournament.winMargin, tournament.maxScoreCap,
      tournament.winPoints, tournament.drawPoints, tournament.lossPoints, tournament.pointDiffRule,
      tournament.balanceLevels ? 1 : 0, tournament.estimatedRounds, tournament.estimatedDurationMin,
      tournament.scoringRuleVersion, tournament.status, tournament.createdAt, tournament.updatedAt,
    );
  }

  findTournament(id: string): StoredTournament | undefined {
    const row = this.db.prepare("SELECT * FROM tournaments WHERE id = ?")
      .get(id) as unknown as TournamentRow | undefined;
    return row ? mapTournament(row) : undefined;
  }

  listTournamentsForProfile(profileId: string): StoredTournament[] {
    const rows = this.db.prepare(`
      SELECT DISTINCT t.* FROM tournaments t
      LEFT JOIN tournament_participants p ON p.tournament_id = t.id
      WHERE t.organizer_profile_id = ? OR p.profile_id = ?
      ORDER BY t.created_at DESC, t.id DESC
    `).all(profileId, profileId) as unknown as TournamentRow[];
    return rows.map(mapTournament);
  }

  updateTournamentStatus(id: string, status: TournamentStatus, updatedAt: string): void {
    this.db.prepare("UPDATE tournaments SET status = ?, updated_at = ? WHERE id = ?")
      .run(status, updatedAt, id);
  }

  updateTournamentDetails(tournament: StoredTournament): void {
    this.db.prepare(`
      UPDATE tournaments SET name = ?, location = ?, start_at = ?, end_at = ?, updated_at = ?
      WHERE id = ?
    `).run(tournament.name, tournament.location, tournament.startAt, tournament.endAt, tournament.updatedAt, tournament.id);
  }

  // ---- participants ----
  insertParticipant(participant: StoredParticipant): void {
    this.db.prepare(`
      INSERT INTO tournament_participants(
        id, tournament_id, profile_id, joined_at, status, is_bye, seed_rating, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      participant.id, participant.tournamentId, participant.profileId, participant.joinedAt,
      participant.status, participant.isBye ? 1 : 0, participant.seedRating, participant.createdAt,
    );
  }

  findParticipant(tournamentId: string, profileId: string): StoredParticipant | undefined {
    const row = this.db.prepare(
      "SELECT * FROM tournament_participants WHERE tournament_id = ? AND profile_id = ?",
    ).get(tournamentId, profileId) as unknown as ParticipantRow | undefined;
    return row ? mapParticipant(row) : undefined;
  }

  listParticipants(tournamentId: string): ParticipantView[] {
    const rows = this.db.prepare(`
      SELECT p.*, pr.display_name, pr.avatar_url FROM tournament_participants p
      JOIN player_profiles pr ON pr.id = p.profile_id
      WHERE p.tournament_id = ?
      ORDER BY p.joined_at ASC, p.id ASC
    `).all(tournamentId) as unknown as ParticipantRow[];
    return rows.map(mapParticipant);
  }

  listActiveParticipants(tournamentId: string): ParticipantView[] {
    return this.listParticipants(tournamentId).filter((participant) => participant.status === "active");
  }

  countActiveParticipants(tournamentId: string): number {
    const row = this.db.prepare(
      "SELECT COUNT(*) AS count FROM tournament_participants WHERE tournament_id = ? AND status = 'active'",
    ).get(tournamentId) as unknown as { count: number };
    return row.count;
  }

  updateParticipantStatus(id: string, status: ParticipantStatus): void {
    this.db.prepare("UPDATE tournament_participants SET status = ? WHERE id = ?").run(status, id);
  }

  // ---- courts ----
  insertCourt(court: StoredCourt): void {
    this.db.prepare(
      "INSERT INTO tournament_courts(id, tournament_id, name, sort_order, status) VALUES (?, ?, ?, ?, ?)",
    ).run(court.id, court.tournamentId, court.name, court.sortOrder, court.status);
  }

  listCourts(tournamentId: string): StoredCourt[] {
    const rows = this.db.prepare(
      "SELECT * FROM tournament_courts WHERE tournament_id = ? ORDER BY sort_order ASC, id ASC",
    ).all(tournamentId) as unknown as CourtRow[];
    return rows.map(mapCourt);
  }

  // ---- invites ----
  insertInvite(invite: StoredInvite): void {
    this.db.prepare(`
      INSERT INTO tournament_invites(
        id, tournament_id, token, code, link, status, max_uses, used_count, expires_at, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      invite.id, invite.tournamentId, invite.token, invite.code, invite.link, invite.status,
      invite.maxUses, invite.usedCount, invite.expiresAt, invite.createdAt,
    );
  }

  findInviteByCode(code: string): StoredInvite | undefined {
    const row = this.db.prepare("SELECT * FROM tournament_invites WHERE code = ?")
      .get(code) as unknown as InviteRow | undefined;
    return row ? mapInvite(row) : undefined;
  }

  findInviteByToken(token: string): StoredInvite | undefined {
    const row = this.db.prepare("SELECT * FROM tournament_invites WHERE token = ?")
      .get(token) as unknown as InviteRow | undefined;
    return row ? mapInvite(row) : undefined;
  }

  findActiveInvite(tournamentId: string): StoredInvite | undefined {
    const row = this.db.prepare(
      "SELECT * FROM tournament_invites WHERE tournament_id = ? AND status = 'active' ORDER BY created_at DESC LIMIT 1",
    ).get(tournamentId) as unknown as InviteRow | undefined;
    return row ? mapInvite(row) : undefined;
  }

  revokeInvite(tournamentId: string): void {
    this.db.prepare("UPDATE tournament_invites SET status = 'revoked' WHERE tournament_id = ? AND status = 'active'")
      .run(tournamentId);
  }

  incrementInviteUse(inviteId: string): void {
    this.db.prepare("UPDATE tournament_invites SET used_count = used_count + 1 WHERE id = ?").run(inviteId);
  }

  // ---- staff ----
  insertStaff(tournamentId: string, profileId: string, role: "organizer" | "scorer" | "referee", createdAt: string): void {
    this.db.prepare(`
      INSERT OR IGNORE INTO tournament_staff(id, tournament_id, profile_id, role, created_at)
      VALUES (?, ?, ?, ?, ?)
    `).run(randomUUID(), tournamentId, profileId, role, createdAt);
  }

  hasStaffRole(tournamentId: string, profileId: string, roles: readonly string[]): boolean {
    if (!roles.length) return false;
    const placeholders = roles.map(() => "?").join(", ");
    const row = this.db.prepare(
      `SELECT 1 FROM tournament_staff WHERE tournament_id = ? AND profile_id = ? AND role IN (${placeholders})`,
    ).get(tournamentId, profileId, ...roles);
    return Boolean(row);
  }

  // ---- rounds ----
  insertRound(round: StoredRound): void {
    this.db.prepare(`
      INSERT INTO tournament_rounds(
        id, tournament_id, round_number, status, schedule_generation_id, started_at, ended_at, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      round.id, round.tournamentId, round.roundNumber, round.status,
      round.scheduleGenerationId, round.startedAt, round.endedAt, round.createdAt,
    );
  }

  listRounds(tournamentId: string): StoredRound[] {
    const rows = this.db.prepare(
      "SELECT * FROM tournament_rounds WHERE tournament_id = ? ORDER BY round_number ASC",
    ).all(tournamentId) as unknown as RoundRow[];
    return rows.map(mapRound);
  }

  findRound(id: string): StoredRound | undefined {
    const row = this.db.prepare("SELECT * FROM tournament_rounds WHERE id = ?")
      .get(id) as unknown as RoundRow | undefined;
    return row ? mapRound(row) : undefined;
  }

  deleteRoundsFrom(tournamentId: string, fromRoundNumber: number): void {
    const matches = this.db.prepare(`
      SELECT m.id FROM matches m JOIN tournament_rounds r ON r.id = m.round_id
      WHERE m.tournament_id = ? AND r.round_number >= ?
    `).all(tournamentId, fromRoundNumber) as unknown as { id: string }[];
    const deletePlayers = this.db.prepare("DELETE FROM match_players WHERE match_id = ?");
    const deleteEvents = this.db.prepare("DELETE FROM score_events WHERE match_id = ?");
    const deleteConfirmations = this.db.prepare("DELETE FROM match_confirmations WHERE match_id = ?");
    for (const match of matches) {
      deletePlayers.run(match.id);
      deleteEvents.run(match.id);
      deleteConfirmations.run(match.id);
    }
    this.db.prepare(`
      DELETE FROM matches WHERE id IN (
        SELECT m.id FROM matches m JOIN tournament_rounds r ON r.id = m.round_id
        WHERE m.tournament_id = ? AND r.round_number >= ?
      )
    `).run(tournamentId, fromRoundNumber);
    this.db.prepare(`
      DELETE FROM round_byes WHERE round_id IN (
        SELECT id FROM tournament_rounds WHERE tournament_id = ? AND round_number >= ?
      )
    `).run(tournamentId, fromRoundNumber);
    this.db.prepare("DELETE FROM tournament_rounds WHERE tournament_id = ? AND round_number >= ?")
      .run(tournamentId, fromRoundNumber);
  }

  // ---- matches ----
  insertMatch(input: CreateMatchInput): void {
    this.db.prepare(`
      INSERT INTO matches(
        id, tournament_id, round_id, court_id, status, score_a, score_b, winner,
        started_at, ended_at, created_at, updated_at
      ) VALUES (?, ?, ?, ?, 'scheduled', 0, 0, NULL, NULL, NULL, ?, ?)
    `).run(input.id, input.tournamentId, input.roundId, input.courtId, input.createdAt, input.createdAt);
    const insertPlayer = this.db.prepare(
      "INSERT INTO match_players(id, match_id, profile_id, team, created_at) VALUES (?, ?, ?, ?, ?)",
    );
    for (const profileId of input.teamA) {
      insertPlayer.run(randomUUID(), input.id, profileId, "a", input.createdAt);
    }
    for (const profileId of input.teamB) {
      insertPlayer.run(randomUUID(), input.id, profileId, "b", input.createdAt);
    }
  }

  insertBye(roundId: string, profileId: string, createdAt: string): void {
    this.db.prepare(
      "INSERT OR IGNORE INTO round_byes(id, round_id, profile_id, reason, created_at) VALUES (?, ?, ?, '', ?)",
    ).run(randomUUID(), roundId, profileId, createdAt);
  }

  listMatches(tournamentId: string, roundId?: string): StoredMatch[] {
    const rows = roundId
      ? this.db.prepare("SELECT * FROM matches WHERE tournament_id = ? AND round_id = ? ORDER BY created_at ASC, id ASC")
        .all(tournamentId, roundId) as unknown as MatchRow[]
      : this.db.prepare("SELECT * FROM matches WHERE tournament_id = ? ORDER BY created_at ASC, id ASC")
        .all(tournamentId) as unknown as MatchRow[];
    return rows.map(mapMatch);
  }

  findMatch(id: string): StoredMatch | undefined {
    const row = this.db.prepare("SELECT * FROM matches WHERE id = ?")
      .get(id) as unknown as MatchRow | undefined;
    return row ? mapMatch(row) : undefined;
  }

  updateMatch(match: StoredMatch): void {
    this.db.prepare(`
      UPDATE matches SET
        status = ?, score_a = ?, score_b = ?, winner = ?,
        started_at = ?, ended_at = ?, updated_at = ?
      WHERE id = ?
    `).run(
      match.status, match.scoreA, match.scoreB, match.winner,
      match.startedAt, match.endedAt, match.updatedAt, match.id,
    );
  }

  listMatchPlayers(matchId: string): MatchPlayerRow[] {
    const rows = this.db.prepare(`
      SELECT mp.match_id, mp.profile_id, mp.team, pr.display_name, pr.avatar_url
      FROM match_players mp JOIN player_profiles pr ON pr.id = mp.profile_id
      WHERE mp.match_id = ? ORDER BY mp.team ASC, mp.profile_id ASC
    `).all(matchId) as unknown as MatchPlayerDbRow[];
    return rows.map((row) => ({
      matchId: row.match_id,
      profileId: row.profile_id,
      team: row.team,
      displayName: row.display_name,
      avatarUrl: row.avatar_url,
    }));
  }

  listByes(roundId: string): { profileId: string; displayName: string }[] {
    return this.db.prepare(`
      SELECT b.profile_id AS profileId, pr.display_name AS displayName
      FROM round_byes b JOIN player_profiles pr ON pr.id = b.profile_id
      WHERE b.round_id = ? ORDER BY b.profile_id ASC
    `).all(roundId) as unknown as { profileId: string; displayName: string }[];
  }

  listMatchPlayerRowsForTournament(tournamentId: string): {
    matchId: string;
    profileId: string;
    team: Team;
    displayName: string;
    matchStatus: MatchStatus;
  }[] {
    return this.db.prepare(`
      SELECT mp.match_id AS matchId, mp.profile_id AS profileId, mp.team AS team,
             pr.display_name AS displayName, m.status AS matchStatus
      FROM match_players mp
      JOIN matches m ON m.id = mp.match_id
      JOIN player_profiles pr ON pr.id = mp.profile_id
      WHERE m.tournament_id = ?
      ORDER BY m.created_at ASC, m.id ASC, mp.team ASC
    `).all(tournamentId) as unknown as {
      matchId: string;
      profileId: string;
      team: Team;
      displayName: string;
      matchStatus: MatchStatus;
    }[];
  }

  listConfirmedMatchesWithPlayers(tournamentId: string): {
    id: string;
    scoreA: number;
    scoreB: number;
    winner: Winner | null;
    teamA: string[];
    teamB: string[];
  }[] {
    const rows = this.db.prepare(`
      SELECT m.id AS id, m.score_a AS scoreA, m.score_b AS scoreB, m.winner AS winner,
             mp.profile_id AS profileId, mp.team AS team
      FROM matches m JOIN match_players mp ON mp.match_id = m.id
      WHERE m.tournament_id = ? AND m.status = 'confirmed'
      ORDER BY m.id ASC, mp.team ASC, mp.profile_id ASC
    `).all(tournamentId) as unknown as {
      id: string;
      scoreA: number;
      scoreB: number;
      winner: Winner | null;
      profileId: string;
      team: Team;
    }[];
    const byMatch = new Map<string, { id: string; scoreA: number; scoreB: number; winner: Winner | null; teamA: string[]; teamB: string[] }>();
    for (const row of rows) {
      let entry = byMatch.get(row.id);
      if (!entry) {
        entry = { id: row.id, scoreA: row.scoreA, scoreB: row.scoreB, winner: row.winner, teamA: [], teamB: [] };
        byMatch.set(row.id, entry);
      }
      if (row.team === "a") entry.teamA.push(row.profileId);
      else entry.teamB.push(row.profileId);
    }
    return [...byMatch.values()];
  }

  // ---- score events ----
  insertScoreEvent(event: StoredScoreEvent): void {
    this.db.prepare(`
      INSERT INTO score_events(
        id, match_id, team, point_number, score_a_after, score_b_after,
        undo_of, operator_profile_id, client_event_id, source, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      event.id, event.matchId, event.team, event.pointNumber, event.scoreAAfter, event.scoreBAfter,
      event.undoOf, event.operatorProfileId, event.clientEventId, event.source, event.createdAt,
    );
  }

  listScoreEvents(matchId: string): StoredScoreEvent[] {
    const rows = this.db.prepare(
      "SELECT * FROM score_events WHERE match_id = ? ORDER BY created_at ASC, rowid ASC",
    ).all(matchId) as unknown as ScoreEventRow[];
    return rows.map(mapScoreEvent);
  }

  findScoreEventByClientEvent(clientEventId: string): StoredScoreEvent | undefined {
    const row = this.db.prepare("SELECT * FROM score_events WHERE client_event_id = ?")
      .get(clientEventId) as unknown as ScoreEventRow | undefined;
    return row ? mapScoreEvent(row) : undefined;
  }

  // ---- confirmations ----
  insertConfirmation(matchId: string, profileId: string, status: "confirmed" | "disputed", note: string, createdAt: string): void {
    this.db.prepare(`
      INSERT INTO match_confirmations(id, match_id, confirmed_by_profile_id, status, note, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(randomUUID(), matchId, profileId, status, note, createdAt);
  }

  listConfirmations(matchId: string): { status: string; note: string; confirmedByProfileId: string; createdAt: string }[] {
    return this.db.prepare(`
      SELECT status, note, confirmed_by_profile_id AS confirmedByProfileId, created_at AS createdAt
      FROM match_confirmations WHERE match_id = ? ORDER BY created_at ASC
    `).all(matchId) as unknown as { status: string; note: string; confirmedByProfileId: string; createdAt: string }[];
  }

  // ---- standings ----
  replaceStandings(tournamentId: string, snapshotId: string, rows: readonly Omit<StoredStanding, "id" | "tournamentId" | "snapshotId">[]): void {
    this.db.prepare("DELETE FROM tournament_standings WHERE tournament_id = ?").run(tournamentId);
    const insert = this.db.prepare(`
      INSERT INTO tournament_standings(
        id, tournament_id, profile_id, played, wins, losses, draws,
        points_for, points_against, point_diff, win_rate, score, rank, snapshot_id, computed_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const row of rows) {
      insert.run(
        randomUUID(), tournamentId, row.profileId, row.played, row.wins, row.losses, row.draws,
        row.pointsFor, row.pointsAgainst, row.pointDiff, row.winRate, row.score, row.rank,
        snapshotId, row.computedAt,
      );
    }
  }

  listStandings(tournamentId: string): StandingView[] {
    const rows = this.db.prepare(`
      SELECT s.*, pr.display_name, pr.avatar_url FROM tournament_standings s
      JOIN player_profiles pr ON pr.id = s.profile_id
      WHERE s.tournament_id = ?
      ORDER BY s.rank ASC, s.score DESC, s.point_diff DESC, s.profile_id ASC
    `).all(tournamentId) as unknown as StandingRow[];
    return rows.map((row) => ({
      id: row.id,
      tournamentId: row.tournament_id,
      profileId: row.profile_id,
      played: row.played,
      wins: row.wins,
      losses: row.losses,
      draws: row.draws,
      pointsFor: row.points_for,
      pointsAgainst: row.points_against,
      pointDiff: row.point_diff,
      winRate: row.win_rate,
      score: row.score,
      rank: row.rank,
      snapshotId: row.snapshot_id,
      computedAt: row.computed_at,
      displayName: row.display_name,
      avatarUrl: row.avatar_url,
    }));
  }

  // ---- snapshots ----
  nextSnapshotVersion(tournamentId: string): number {
    const row = this.db.prepare(
      "SELECT COALESCE(MAX(version), 0) AS version FROM standings_snapshots WHERE tournament_id = ?",
    ).get(tournamentId) as unknown as { version: number };
    return row.version + 1;
  }

  insertSnapshot(snapshot: StoredSnapshot): void {
    this.db.prepare(`
      INSERT INTO standings_snapshots(id, tournament_id, version, computed_at, rule_version, data_json)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(
      snapshot.id, snapshot.tournamentId, snapshot.version, snapshot.computedAt,
      snapshot.ruleVersion, JSON.stringify(snapshot.data),
    );
  }

  listSnapshots(tournamentId: string): StoredSnapshot[] {
    const rows = this.db.prepare(
      "SELECT * FROM standings_snapshots WHERE tournament_id = ? ORDER BY version DESC",
    ).all(tournamentId) as unknown as SnapshotRow[];
    return rows.map((row) => ({
      id: row.id,
      tournamentId: row.tournament_id,
      version: row.version,
      computedAt: row.computed_at,
      ruleVersion: row.rule_version,
      data: JSON.parse(row.data_json),
    }));
  }

  // ---- schedule generations ----
  insertScheduleGeneration(input: {
    tournamentId: string;
    roundId: string | null;
    seed: number;
    algorithmVersion: string;
    params: unknown;
    generatedBy: string;
    createdAt: string;
  }): string {
    const id = randomUUID();
    this.db.prepare(`
      INSERT INTO schedule_generations(
        id, tournament_id, round_id, seed, algorithm_version, cost, params_json, generated_by, created_at
      ) VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?)
    `).run(
      id, input.tournamentId, input.roundId, input.seed, input.algorithmVersion,
      JSON.stringify(input.params), input.generatedBy, input.createdAt,
    );
    return id;
  }

  // ---- audit ----
  insertAuditLog(input: {
    tournamentId: string;
    actorProfileId: string;
    action: string;
    entityType: string;
    entityId: string | null;
    before?: unknown;
    after?: unknown;
    createdAt: string;
  }): void {
    this.db.prepare(`
      INSERT INTO tournament_audit_logs(
        id, tournament_id, actor_profile_id, action, entity_type, entity_id, before_json, after_json, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      randomUUID(), input.tournamentId, input.actorProfileId, input.action, input.entityType,
      input.entityId, input.before === undefined ? null : JSON.stringify(input.before),
      input.after === undefined ? null : JSON.stringify(input.after), input.createdAt,
    );
  }
}
