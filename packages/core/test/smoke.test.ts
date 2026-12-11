import { describe, it, expect } from "vitest";
import * as core from "../src/index.js";

describe("core 包冒烟测试", () => {
  it("导出关键模块", () => {
    expect(typeof core.generateSchedule).toBe("function");
    expect(typeof core.regenerateSchedule).toBe("function");
    expect(typeof core.validateScheduleHardConstraints).toBe("function");
    expect(typeof core.applyScore).toBe("function");
    expect(typeof core.undoLastScore).toBe("function");
    expect(typeof core.computeStandings).toBe("function");
    expect(typeof core.computeRating).toBe("function");
    expect(typeof core.recommendDrills).toBe("function");
  });

  it("端到端微型流程：排赛→记分→排名", () => {
    const players = [
      { id: "a", status: "active" as const },
      { id: "b", status: "active" as const },
      { id: "c", status: "active" as const },
      { id: "d", status: "active" as const },
    ];
    const sched = core.generateSchedule(players, 1, 1, { ...core.DEFAULT_PARAMS, seed: 1 });
    expect(core.validateScheduleHardConstraints(sched, players, 1)).toEqual([]);
    const match = sched[0].matches[0];

    const events = [];
    const rule = { targetScore: 11, winMargin: 2 };
    // 先加 b 的分数，避免 a 先到 11 提前完赛
    for (let i = 0; i < 7; i++) events.push(core.applyScore(events, rule, "m", "b", `b${i}`));
    for (let i = 0; i < 11; i++) events.push(core.applyScore(events, rule, "m", "a", `a${i}`));
    const outcome = core.isMatchComplete(events, rule);
    expect(outcome.complete).toBe(true);

    const standings = core.computeStandings([
      {
        id: "m",
        teamA: match.teamA,
        teamB: match.teamB,
        scoreA: outcome.scoreA,
        scoreB: outcome.scoreB,
        winner: outcome.winner as "a" | "b" | "draw",
      },
    ]);
    expect(standings.length).toBe(4);
    expect(standings[0].rank).toBe(1);
  });
});
