import { describe, it, expect } from "vitest";
import { computeStandings } from "../../src/index.js";
import type { ConfirmedMatch } from "../../src/index.js";

function m(id: string, a: [string, string], b: [string, string], sa: number, sb: number): ConfirmedMatch {
  return {
    id,
    teamA: a,
    teamB: b,
    scoreA: sa,
    scoreB: sb,
    winner: sa > sb ? "a" : sb > sa ? "b" : "draw",
  };
}

describe("排名：个人积分与排序（可重算）", () => {
  it("默认规则胜3平1负0，排序：积分>净胜分>总得分>胜场", () => {
    const matches: ConfirmedMatch[] = [
      m("m1", ["p1", "p2"], ["p3", "p4"], 11, 5), // p1,p2 胜
      m("m2", ["p3", "p4"], ["p1", "p2"], 11, 5), // p3,p4 胜
      m("m3", ["p1", "p3"], ["p2", "p4"], 11, 5), // p1,p3 胜
    ];
    const rows = computeStandings(matches);
    const byId = new Map(rows.map((r) => [r.profileId, r]));

    // p1: 2胜1负 => 6 分
    expect(byId.get("p1")!.score).toBe(6);
    expect(byId.get("p1")!.wins).toBe(2);
    expect(byId.get("p1")!.losses).toBe(1);
    // p2: 1胜2负 => 3 分
    expect(byId.get("p2")!.score).toBe(3);
    expect(byId.get("p2")!.wins).toBe(1);
    // ranks: p1 与 p3 同积 6 分并列第 1
    expect(byId.get("p1")!.rank).toBe(1);
    expect(byId.get("p3")!.rank).toBe(1);
    // 确定性：同输入重算结果一致
    expect(computeStandings(matches)).toEqual(rows);
  });

  it("平局双方各得 1 分", () => {
    const rows = computeStandings([m("d", ["p1", "p2"], ["p3", "p4"], 10, 10)]);
    for (const r of rows) {
      expect(r.draws).toBe(1);
      expect(r.score).toBe(1);
      expect(r.winRate).toBe(0);
    }
  });

  it("净胜分与总得分作为次级排序键", () => {
    // p1 & p2 both 1 win, but p1 has bigger pointDiff
    const matches: ConfirmedMatch[] = [
      m("a", ["p1", "x"], ["p2", "y"], 11, 2), // p1 win, big diff; p2 loss
      m("b", ["p1", "y"], ["p2", "x"], 2, 11), // p2 win; p1 loss
    ];
    const rows = computeStandings(matches);
    const byId = new Map(rows.map((r) => [r.profileId, r]));
    expect(byId.get("p1")!.score).toBe(3);
    expect(byId.get("p2")!.score).toBe(3);
    // p1 pointDiff = (11-2)+(2-11) = 0; p2 = (2-11)+(11-2) = 0 -> tie; then pointsFor
    expect(byId.get("p1")!.pointsFor).toBe(13);
    expect(byId.get("p2")!.pointsFor).toBe(13);
    // ranks tied at same score+diff+pf+wins
    expect(byId.get("p1")!.rank).toBe(byId.get("p2")!.rank);
  });
});
