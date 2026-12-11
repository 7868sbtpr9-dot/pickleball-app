import { describe, it, expect } from "vitest";
import { applyScore, currentScore, undoLastScore, isMatchComplete } from "../../src/index.js";
import type { ScoringRule } from "../../src/index.js";

const RULE: ScoringRule = { targetScore: 11, winMargin: 2 };

/**
 * Build events reaching a final (a:b) score WITHOUT completing early.
 * Strategy: add all of the trailing team's points first, then the leading team's,
 * so the leader reaches the target exactly on the last point.
 */
function buildTo(rule: ScoringRule, a: number, b: number) {
  const events: any[] = [];
  const minFirst = a <= b ? "a" : "b";
  const [first, firstCount] = minFirst === "a" ? ["a", a] : ["b", b];
  const [second, secondCount] = minFirst === "a" ? ["b", b] : ["a", a];
  for (let i = 0; i < firstCount; i++) {
    events.push(applyScore(events, rule, "m1", first as "a" | "b", `${first}${i}`));
  }
  for (let i = 0; i < secondCount; i++) {
    events.push(applyScore(events, rule, "m1", second as "a" | "b", `${second}${i}`));
  }
  return events;
}

describe("记分：加分与当前比分", () => {
  it("加分正确累计并能计算当前比分", () => {
    const events = buildTo(RULE, 2, 1);
    expect(currentScore(events)).toEqual({ a: 2, b: 1 });
  });

  it("达到目标分且满足分差自动完赛并判定胜者", () => {
    const events = buildTo(RULE, 11, 9);
    const outcome = isMatchComplete(events, RULE);
    expect(outcome.complete).toBe(true);
    expect(outcome.winner).toBe("a");
    expect(outcome.scoreA).toBe(11);
    expect(outcome.scoreB).toBe(9);
  });

  it("未满足分差时继续比赛（10:10 未完赛）", () => {
    const events = buildTo(RULE, 10, 10);
    expect(isMatchComplete(events, RULE).complete).toBe(false);
  });
});

describe("记分：撤销（append-only，不删历史）", () => {
  it("撤销上一分后比分回退，且历史事件数增加（不删除）", () => {
    const events = buildTo(RULE, 1, 1);
    const lenBefore = events.length;
    const lastId = events[events.length - 1].id;
    const undo = undoLastScore(events, "m1", "u1");
    events.push(undo);
    expect(events.length).toBe(lenBefore + 1); // append-only，不删除历史
    expect(currentScore(events)).toEqual({ a: 1, b: 0 });
    expect(undo.undoOf).toBe(lastId); // 指向被撤销事件
  });

  it("连续撤销多次正确回退（不会重复撤销同一点）", () => {
    const events = buildTo(RULE, 3, 0);
    expect(currentScore(events)).toEqual({ a: 3, b: 0 });
    events.push(undoLastScore(events, "m1", "u1"));
    expect(currentScore(events)).toEqual({ a: 2, b: 0 });
    events.push(undoLastScore(events, "m1", "u2"));
    expect(currentScore(events)).toEqual({ a: 1, b: 0 });
  });

  it("撤销后再加分会基于回退后的比分", () => {
    const events = buildTo(RULE, 2, 0);
    events.push(undoLastScore(events, "m1", "u1"));
    expect(currentScore(events)).toEqual({ a: 1, b: 0 });
    events.push(applyScore(events, RULE, "m1", "a", "re1"));
    expect(currentScore(events)).toEqual({ a: 2, b: 0 });
  });

  it("无可撤销时抛错", () => {
    expect(() => undoLastScore([], "m1", "u1")).toThrow("NOTHING_TO_UNDO");
  });

  it("已完赛不能再加分", () => {
    const events = buildTo(RULE, 11, 9);
    expect(isMatchComplete(events, RULE).complete).toBe(true);
    expect(() => applyScore(events, RULE, "m1", "a", "extra")).toThrow("MATCH_COMPLETE");
  });
});

describe("记分：最高分限制 cap 与幂等", () => {
  it("maxScoreCap 到达即获胜（15:14）", () => {
    const rule: ScoringRule = { targetScore: 11, winMargin: 2, maxScoreCap: 15 };
    // 交替打到 14:14（均未完赛），再让 a 到 15 触发 cap
    const events: any[] = [];
    for (let i = 0; i < 14; i++) {
      events.push(applyScore(events, rule, "m", "a", `a${i}`));
      events.push(applyScore(events, rule, "m", "b", `b${i}`));
    }
    expect(isMatchComplete(events, rule).complete).toBe(false); // 14:14
    events.push(applyScore(events, rule, "m", "a", "a14"));
    const outcome = isMatchComplete(events, rule);
    expect(outcome.complete).toBe(true);
    expect(outcome.winner).toBe("a");
    expect(outcome.scoreA).toBe(15);
    expect(outcome.scoreB).toBe(14);
  });

  it("重复 clientEventId 抛错（幂等保护）", () => {
    const events: any[] = [];
    events.push(applyScore(events, RULE, "m1", "a", "dup"));
    expect(() => applyScore(events, RULE, "m1", "a", "dup")).toThrow("DUPLICATE_CLIENT_EVENT");
  });
});
