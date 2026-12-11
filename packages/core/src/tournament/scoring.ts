import { MatchOutcome, ScoreEvent, ScoringRule, Team } from "../domain/types.js";

let seq = 0;
function genId(prefix: string): string {
  seq += 1;
  return `${prefix}_${Date.now().toString(36)}_${seq}`;
}

/** Replay events to compute the current score, skipping undone events. */
export function currentScore(events: readonly ScoreEvent[]): { a: number; b: number } {
  const undoneIds = new Set<string>();
  for (const e of events) if (e.undoOf) undoneIds.add(e.undoOf);
  let a = 0;
  let b = 0;
  for (const e of events) {
    if (undoneIds.has(e.id)) continue;
    if (e.undoOf) continue; // undo events themselves don't add points
    if (e.team === "a") a += 1;
    else b += 1;
  }
  return { a, b };
}

export function nextPointNumber(events: readonly ScoreEvent[]): number {
  return events.filter((e) => !e.undoOf).length + 1;
}

/**
 * Append a score event. Returns the new event (does not mutate input).
 * Throws if the match is already complete under the rule, or clientEventId duplicates.
 */
export function applyScore(
  events: readonly ScoreEvent[],
  rule: ScoringRule,
  matchId: string,
  team: Team,
  clientEventId: string,
  operatorId?: string,
): ScoreEvent {
  if (isMatchComplete(events, rule).complete) {
    throw new Error("MATCH_COMPLETE: cannot score a completed match");
  }
  if (events.some((e) => e.clientEventId === clientEventId)) {
    throw new Error("DUPLICATE_CLIENT_EVENT: idempotent replay should return existing event, not re-apply");
  }
  const running = currentScore(events);
  const newA = team === "a" ? running.a + 1 : running.a;
  const newB = team === "b" ? running.b + 1 : running.b;
  return {
    id: genId("evt"),
    matchId,
    team,
    pointNumber: nextPointNumber(events),
    scoreAAfter: newA,
    scoreBAfter: newB,
    operatorId,
    clientEventId,
    createdAt: Date.now(),
  };
}

/**
 * Undo the last applied (non-undo) point by appending an undo event.
 * Returns the new undo event. Throws if nothing to undo or match confirmed.
 */
export function undoLastScore(
  events: readonly ScoreEvent[],
  matchId: string,
  clientEventId: string,
  operatorId?: string,
): ScoreEvent {
  // Build the set of point events that have already been undone.
  const undoneIds = new Set<string>();
  for (const e of events) if (e.undoOf) undoneIds.add(e.undoOf);
  // Find the most recent point that is neither an undo itself nor already undone.
  const lastPoint = [...events]
    .reverse()
    .find((e) => !e.undoOf && !undoneIds.has(e.id));
  if (!lastPoint) {
    throw new Error("NOTHING_TO_UNDO");
  }
  if (events.some((e) => e.clientEventId === clientEventId)) {
    throw new Error("DUPLICATE_CLIENT_EVENT");
  }
  return {
    id: genId("undo"),
    matchId,
    team: lastPoint.team,
    pointNumber: lastPoint.pointNumber,
    scoreAAfter: lastPoint.scoreAAfter,
    scoreBAfter: lastPoint.scoreBAfter,
    undoOf: lastPoint.id,
    operatorId,
    clientEventId,
    createdAt: Date.now(),
  };
}

/** Determine winner / completeness from the current score and rule. */
export function isMatchComplete(events: readonly ScoreEvent[], rule: ScoringRule): MatchOutcome {
  const { a, b } = currentScore(events);
  const target = rule.targetScore;
  const margin = rule.winMargin;
  const cap = rule.maxScoreCap;

  // Win by reaching target with at least `margin` lead; if cap set, reaching cap wins outright.
  let winner: Team | "draw" | null = null;
  let complete = false;
  if (cap !== undefined && (a >= cap || b >= cap)) {
    complete = true;
    winner = a > b ? "a" : b > a ? "b" : "draw";
  } else if ((a >= target || b >= target) && Math.abs(a - b) >= margin) {
    complete = true;
    winner = a > b ? "a" : "b";
  }
  return { complete, winner, scoreA: a, scoreB: b };
}
