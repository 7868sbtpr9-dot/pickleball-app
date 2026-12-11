import {
  ConfirmedMatch,
  DEFAULT_STANDING_RULE,
  StandingRow,
  StandingRule,
  Team,
} from "../domain/types.js";

/**
 * Compute personal standings from confirmed matches.
 * Deterministic and recomputable: same confirmed matches + same rule => same result.
 * Sort order: score desc -> pointDiff desc -> pointsFor desc -> wins desc -> profileId asc (stable).
 */
export function computeStandings(
  matches: readonly ConfirmedMatch[],
  rule: StandingRule = DEFAULT_STANDING_RULE,
): StandingRow[] {
  const agg = new Map<
    string,
    {
      played: number;
      wins: number;
      losses: number;
      draws: number;
      pointsFor: number;
      pointsAgainst: number;
    }
  >();

  const ensure = (id: string) => {
    let row = agg.get(id);
    if (!row) {
      row = { played: 0, wins: 0, losses: 0, draws: 0, pointsFor: 0, pointsAgainst: 0 };
      agg.set(id, row);
    }
    return row;
  };

  for (const m of matches) {
    const all = [...m.teamA, ...m.teamB];
    for (const id of all) ensure(id).played += 1;

    const aIds = m.teamA;
    const bIds = m.teamB;

    for (const id of aIds) {
      agg.get(id)!.pointsFor += m.scoreA;
      agg.get(id)!.pointsAgainst += m.scoreB;
    }
    for (const id of bIds) {
      agg.get(id)!.pointsFor += m.scoreB;
      agg.get(id)!.pointsAgainst += m.scoreA;
    }

    if (m.winner === "draw") {
      for (const id of all) agg.get(id)!.draws += 1;
    } else {
      const winnerIds: [string, string] = m.winner === "a" ? m.teamA : m.teamB;
      const loserIds: [string, string] = m.winner === "a" ? m.teamB : m.teamA;
      for (const id of winnerIds) agg.get(id)!.wins += 1;
      for (const id of loserIds) agg.get(id)!.losses += 1;
    }
  }

  const rows: StandingRow[] = [...agg.entries()].map(([profileId, r]) => {
    const pointDiff = r.pointsFor - r.pointsAgainst;
    const score = r.wins * rule.winPoints + r.draws * rule.drawPoints + r.losses * rule.lossPoints;
    const winRate = r.played > 0 ? r.wins / r.played : 0;
    return {
      profileId,
      played: r.played,
      wins: r.wins,
      losses: r.losses,
      draws: r.draws,
      pointsFor: r.pointsFor,
      pointsAgainst: r.pointsAgainst,
      pointDiff,
      winRate,
      score,
      rank: 0,
    };
  });

  rows.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.pointDiff !== a.pointDiff) return b.pointDiff - a.pointDiff;
    if (b.pointsFor !== a.pointsFor) return b.pointsFor - a.pointsFor;
    if (b.wins !== a.wins) return b.wins - a.wins;
    return a.profileId.localeCompare(b.profileId);
  });

  // Assign ranks with ties (same score+pointDiff+pointsFor+wins => same rank).
  let rank = 0;
  let prevKey = "";
  for (let i = 0; i < rows.length; i++) {
    const key = `${rows[i].score}|${rows[i].pointDiff}|${rows[i].pointsFor}|${rows[i].wins}`;
    if (key !== prevKey) {
      rank = i + 1;
      prevKey = key;
    }
    rows[i].rank = rank;
  }

  return rows;
}

export type { Team };
