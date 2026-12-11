import {
  MatchAssignment,
  Player,
  RoundSchedule,
  ScheduleParams,
  ScheduleWeights,
  DEFAULT_PARAMS,
} from "../domain/types.js";
import { Rng } from "../utils/rng.js";
import { pairKey } from "../utils/collection.js";

interface History {
  gamesPlayed: Map<string, number>;
  byes: Map<string, number>;
  partnerCount: Map<string, number>; // pairKey -> count
  opponentCount: Map<string, number>; // pairKey -> count
  lastByeRound: Map<string, number>;
  /** completed/locked rounds feed history; regenerated rounds do not double-count */
}

function emptyHistory(): History {
  return {
    gamesPlayed: new Map(),
    byes: new Map(),
    partnerCount: new Map(),
    opponentCount: new Map(),
    lastByeRound: new Map(),
  };
}

function activePlayers(players: readonly Player[]): Player[] {
  return players.filter((p) => (p.status ?? "active") === "active");
}

function ratingOf(players: readonly Player[], id: string): number {
  return players.find((p) => p.id === id)?.rating ?? 0;
}

/** Build history from already-scheduled (locked) rounds. */
function buildHistoryFromRounds(rounds: readonly RoundSchedule[]): History {
  const h = emptyHistory();
  for (const r of rounds) {
    for (const m of r.matches) {
      const ids = [...m.teamA, ...m.teamB];
      for (const id of ids) h.gamesPlayed.set(id, (h.gamesPlayed.get(id) ?? 0) + 1);
      h.partnerCount.set(pairKey(m.teamA[0], m.teamA[1]), (h.partnerCount.get(pairKey(m.teamA[0], m.teamA[1])) ?? 0) + 1);
      h.partnerCount.set(pairKey(m.teamB[0], m.teamB[1]), (h.partnerCount.get(pairKey(m.teamB[0], m.teamB[1])) ?? 0) + 1);
      for (const a of m.teamA) for (const b of m.teamB) {
        const k = pairKey(a, b);
        h.opponentCount.set(k, (h.opponentCount.get(k) ?? 0) + 1);
      }
    }
    for (const id of r.byes) {
      h.byes.set(id, (h.byes.get(id) ?? 0) + 1);
      h.lastByeRound.set(id, r.roundNumber);
    }
  }
  return h;
}

/** Choose who sits out this round. Prioritize those who have played most / byed least, avoid consecutive byes. */
function selectByes(
  eligible: readonly string[],
  byeCount: number,
  history: History,
  roundNumber: number,
  params: ScheduleParams,
): string[] {
  if (byeCount <= 0) return [];
  const scored = eligible.map((id) => {
    const games = history.gamesPlayed.get(id) ?? 0;
    const byes = history.byes.get(id) ?? 0;
    const consecutive = history.lastByeRound.get(id) === roundNumber - 1;
    // Higher => more deserving of a bye.
    const w = params.weights;
    let score = games * w.gamesImbalance - byes * w.byesImbalance;
    if (consecutive) score -= 1_000_000; // strongly avoid two byes in a row
    return { id, score };
  });
  // Deterministic: score desc, then id asc.
  scored.sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
  return scored.slice(0, byeCount).map((s) => s.id);
}

const ALL_PARTITIONS: [number, number, number, number][] = [
  [0, 1, 2, 3], // teamA=(0,1) teamB=(2,3)
  [0, 2, 1, 3], // teamA=(0,2) teamB=(1,3)
  [0, 3, 1, 2], // teamA=(0,3) teamB=(1,2)
];

function partitionCost(
  four: readonly string[],
  perm: readonly number[],
  history: History,
  players: readonly Player[],
  params: ScheduleParams,
): number {
  const a1 = four[perm[0]];
  const a2 = four[perm[1]];
  const b1 = four[perm[2]];
  const b2 = four[perm[3]];
  const w = params.weights;
  const partnerRepeat =
    (history.partnerCount.get(pairKey(a1, a2)) ?? 0) +
    (history.partnerCount.get(pairKey(b1, b2)) ?? 0);
  const opponentRepeat =
    (history.opponentCount.get(pairKey(a1, b1)) ?? 0) +
    (history.opponentCount.get(pairKey(a1, b2)) ?? 0) +
    (history.opponentCount.get(pairKey(a2, b1)) ?? 0) +
    (history.opponentCount.get(pairKey(a2, b2)) ?? 0);
  let cost = partnerRepeat * w.partner + opponentRepeat * w.opponent;
  if (params.balance) {
    const gap = Math.abs(
      ratingOf(players, a1) + ratingOf(players, a2) - (ratingOf(players, b1) + ratingOf(players, b2)),
    );
    cost += gap * w.ratingGap;
  }
  return cost;
}

/** Given 4 players, pick the best (teamA, teamB) partition. */
function bestPartition(
  four: readonly string[],
  history: History,
  players: readonly Player[],
  params: ScheduleParams,
): MatchAssignment {
  let best = ALL_PARTITIONS[0];
  let bestCost = Infinity;
  for (const perm of ALL_PARTITIONS) {
    const c = partitionCost(four, perm, history, players, params);
    if (c < bestCost) {
      bestCost = c;
      best = perm;
    }
  }
  return {
    court: 0, // assigned later
    teamA: [four[best[0]], four[best[1]]],
    teamB: [four[best[2]], four[best[3]]],
  };
}

function matchCost(m: MatchAssignment, history: History, players: readonly Player[], params: ScheduleParams): number {
  return partitionCost([...m.teamA, ...m.teamB], [0, 1, 2, 3], history, players, params);
}

function roundMatchesCost(
  matches: readonly MatchAssignment[],
  history: History,
  players: readonly Player[],
  params: ScheduleParams,
): number {
  return matches.reduce((s, m) => s + matchCost(m, history, players, params), 0);
}

/** Swap player at slot (matchIdx, slotIdx) with another slot; returns new matches array or null if invalid. */
function trySwap(
  matches: MatchAssignment[],
  i: number,
  si: number,
  j: number,
  sj: number,
  history: History,
  players: readonly Player[],
  params: ScheduleParams,
): MatchAssignment[] | null {
  if (i === j) {
    // re-partition within the same match: try all 3 partitions and pick best
    const four = slotPlayerList(matches[i]);
    const base = roundMatchesCost(matches, history, players, params);
    let bestArr: MatchAssignment[] | null = null;
    let bestCost = base;
    for (const perm of ALL_PARTITIONS) {
      const candidate = matches.slice();
      candidate[i] = {
        court: matches[i].court,
        teamA: [four[perm[0]], four[perm[1]]],
        teamB: [four[perm[2]], four[perm[3]]],
      };
      const c = roundMatchesCost(candidate, history, players, params);
      if (c < bestCost) {
        bestCost = c;
        bestArr = candidate;
      }
    }
    return bestArr;
  }
  const a = slotPlayer(matches[i], si);
  const b = slotPlayer(matches[j], sj);
  if (a === b) return null;
  // would create duplicate player in a match?
  const mi = slotPlayerList(matches[i]).filter((_, k) => k !== si);
  const mj = slotPlayerList(matches[j]).filter((_, k) => k !== sj);
  if (mi.includes(b) || mj.includes(a)) return null;
  const candidate = matches.map((m, idx) => {
    if (idx === i) return setSlot(m, si, b);
    if (idx === j) return setSlot(m, sj, a);
    return m;
  });
  return candidate;
}

function slotPlayer(m: MatchAssignment, slot: number): string {
  return slot < 2 ? m.teamA[slot] : m.teamB[slot - 2];
}
function slotPlayerList(m: MatchAssignment): string[] {
  return [...m.teamA, ...m.teamB];
}
function setSlot(m: MatchAssignment, slot: number, id: string): MatchAssignment {
  const teamA: [string, string] = [m.teamA[0], m.teamA[1]];
  const teamB: [string, string] = [m.teamB[0], m.teamB[1]];
  if (slot < 2) teamA[slot] = id;
  else teamB[slot - 2] = id;
  return { court: m.court, teamA, teamB };
}

/** Greedy grouping of candidates into matches of 4, each optimally partitioned, then hill-climb. */
function assignMatches(
  candidates: readonly string[],
  matchCount: number,
  history: History,
  players: readonly Player[],
  params: ScheduleParams,
  rng: Rng,
): MatchAssignment[] {
  // Order candidates: least games played first (fairness), deterministic tie-break by seeded order.
  const order = candidates.slice().sort((a, b) => {
    const ga = history.gamesPlayed.get(a) ?? 0;
    const gb = history.gamesPlayed.get(b) ?? 0;
    if (ga !== gb) return ga - gb;
    return a.localeCompare(b);
  });
  let matches: MatchAssignment[] = [];
  for (let i = 0; i < matchCount; i++) {
    const four = order.slice(i * 4, i * 4 + 4);
    matches.push(bestPartition(four, history, players, params));
  }
  // Assign courts in order.
  matches = matches.map((m, idx) => ({ ...m, court: idx }));

  // Hill climbing: swap any two slots across matches; keep if cost decreases.
  const maxIter = 60;
  for (let iter = 0; iter < maxIter; iter++) {
    let improved = false;
    const slots: [number, number][] = [];
    for (let i = 0; i < matches.length; i++) for (let s = 0; s < 4; s++) slots.push([i, s]);
    // Deterministic scan; rng only used to decide scan start for seed sensitivity.
    const start = rng.int(slots.length);
    for (let off = 0; off < slots.length; off++) {
      const [i, si] = slots[(start + off) % slots.length];
      for (let off2 = off + 1; off2 < slots.length; off2++) {
        const [j, sj] = slots[(start + off2) % slots.length];
        const cand = trySwap(matches, i, si, j, sj, history, players, params);
        if (cand && roundMatchesCost(cand, history, players, params) < roundMatchesCost(matches, history, players, params)) {
          matches = cand;
          improved = true;
        }
      }
    }
    if (!improved) break;
  }
  return matches;
}

function generateNextRound(
  history: History,
  active: readonly Player[],
  courts: number,
  roundNumber: number,
  params: ScheduleParams,
  rng: Rng,
): RoundSchedule {
  const eligible = active.map((p) => p.id);
  const n = eligible.length;
  const matchCount = Math.min(courts, Math.floor(n / 4));
  const byeCount = n - matchCount * 4;
  const byes = selectByes(eligible, byeCount, history, roundNumber, params);
  const byeSet = new Set(byes);
  const candidates = eligible.filter((id) => !byeSet.has(id));
  const matches = assignMatches(candidates, matchCount, history, active, params, rng);
  // Commit to history for subsequent rounds within this generation.
  for (const m of matches) {
    const ids = [...m.teamA, ...m.teamB];
    for (const id of ids) history.gamesPlayed.set(id, (history.gamesPlayed.get(id) ?? 0) + 1);
    history.partnerCount.set(pairKey(m.teamA[0], m.teamA[1]), (history.partnerCount.get(pairKey(m.teamA[0], m.teamA[1])) ?? 0) + 1);
    history.partnerCount.set(pairKey(m.teamB[0], m.teamB[1]), (history.partnerCount.get(pairKey(m.teamB[0], m.teamB[1])) ?? 0) + 1);
    for (const a of m.teamA) for (const b of m.teamB) {
      const k = pairKey(a, b);
      history.opponentCount.set(k, (history.opponentCount.get(k) ?? 0) + 1);
    }
  }
  for (const id of byes) {
    history.byes.set(id, (history.byes.get(id) ?? 0) + 1);
    history.lastByeRound.set(id, roundNumber);
  }
  return { roundNumber, matches, byes };
}

/** Generate a full schedule from scratch. */
export function generateSchedule(
  players: readonly Player[],
  courts: number,
  rounds: number,
  params: ScheduleParams = DEFAULT_PARAMS,
): RoundSchedule[] {
  const rng = new Rng(params.seed);
  const active = activePlayers(players);
  const history = emptyHistory();
  const result: RoundSchedule[] = [];
  for (let r = 1; r <= rounds; r++) {
    result.push(generateNextRound(history, active, courts, r, params, rng));
  }
  return result;
}

/**
 * Regenerate rounds from `fromRound` (1-based) onward.
 * Rounds before fromRound are locked (copied unchanged) and feed the history.
 * Withdrawn/paused players are excluded from regenerated rounds.
 */
export function regenerateSchedule(
  players: readonly Player[],
  courts: number,
  existing: readonly RoundSchedule[],
  fromRound: number,
  params: ScheduleParams = DEFAULT_PARAMS,
): RoundSchedule[] {
  const rng = new Rng(params.seed + fromRound * 7919); // differ seed so regen differs, but still reproducible
  const locked = existing.filter((r) => r.roundNumber < fromRound);
  const history = buildHistoryFromRounds(locked);
  const active = activePlayers(players);
  const result: RoundSchedule[] = [...locked];
  // Determine how many rounds to (re)generate: keep the same total count as existing if available.
  const totalRounds = existing.length > 0 ? Math.max(...existing.map((r) => r.roundNumber)) : fromRound;
  for (let r = fromRound; r <= totalRounds; r++) {
    result.push(generateNextRound(history, active, courts, r, params, rng));
  }
  result.sort((a, b) => a.roundNumber - b.roundNumber);
  return result;
}

/** Hard-constraint validator. Returns list of violation messages (empty = valid). */
export function validateScheduleHardConstraints(
  schedule: readonly RoundSchedule[],
  players: readonly Player[],
  courts: number,
): string[] {
  const errors: string[] = [];
  const activeIds = new Set(activePlayers(players).map((p) => p.id));
  for (const round of schedule) {
    const seenInRound = new Set<string>();
    const courtsUsed = new Set<number>();
    for (const m of round.matches) {
      const ids = [...m.teamA, ...m.teamB];
      // 4 distinct players in one match
      if (new Set(ids).size !== 4) {
        errors.push(`Round ${round.roundNumber}: a match has duplicate players (${ids.join(",")})`);
      }
      for (const id of ids) {
        if (!activeIds.has(id)) {
          errors.push(`Round ${round.roundNumber}: inactive player ${id} scheduled`);
        }
        if (seenInRound.has(id)) {
          errors.push(`Round ${round.roundNumber}: player ${id} appears in more than one match`);
        }
        seenInRound.add(id);
      }
      if (courtsUsed.has(m.court)) {
        errors.push(`Round ${round.roundNumber}: court ${m.court} used by multiple matches`);
      }
      courtsUsed.add(m.court);
      if (m.court < 0 || m.court >= courts) {
        errors.push(`Round ${round.roundNumber}: court ${m.court} out of range [0,${courts})`);
      }
    }
    // byes disjoint from players
    for (const id of round.byes) {
      if (seenInRound.has(id)) {
        errors.push(`Round ${round.roundNumber}: player ${id} is both playing and byed`);
      }
    }
  }
  return errors;
}

/** Count total partner repeats (sum over pairs of (count-1) for count>=1) across the whole schedule. */
export function totalPartnerRepeats(schedule: readonly RoundSchedule[]): number {
  const counts = new Map<string, number>();
  for (const r of schedule) {
    for (const m of r.matches) {
      for (const [a, b] of [m.teamA, m.teamB] as [string, string][]) {
        const k = pairKey(a, b);
        counts.set(k, (counts.get(k) ?? 0) + 1);
      }
    }
  }
  let repeats = 0;
  for (const c of counts.values()) if (c > 1) repeats += c - 1;
  return repeats;
}

export function totalOpponentRepeats(schedule: readonly RoundSchedule[]): number {
  const counts = new Map<string, number>();
  for (const r of schedule) {
    for (const m of r.matches) {
      for (const a of m.teamA) for (const b of m.teamB) {
        const k = pairKey(a, b);
        counts.set(k, (counts.get(k) ?? 0) + 1);
      }
    }
  }
  let repeats = 0;
  for (const c of counts.values()) if (c > 1) repeats += c - 1;
  return repeats;
}

export function gamesPlayedSpread(schedule: readonly RoundSchedule[], players: readonly Player[]): {
  min: number;
  max: number;
} {
  const counts = new Map<string, number>();
  for (const p of players) counts.set(p.id, 0);
  for (const r of schedule) for (const m of r.matches) for (const id of [...m.teamA, ...m.teamB]) counts.set(id, (counts.get(id) ?? 0) + 1);
  const vals = [...counts.values()];
  return { min: Math.min(...vals), max: Math.max(...vals) };
}

export function byesSpread(schedule: readonly RoundSchedule[], players: readonly Player[]): {
  min: number;
  max: number;
} {
  const counts = new Map<string, number>();
  for (const p of players) counts.set(p.id, 0);
  for (const r of schedule) for (const id of r.byes) counts.set(id, (counts.get(id) ?? 0) + 1);
  const vals = [...counts.values()];
  return { min: Math.min(...vals), max: Math.max(...vals) };
}

export type { ScheduleWeights };
