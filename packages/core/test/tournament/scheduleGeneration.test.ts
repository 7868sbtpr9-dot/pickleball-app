import { describe, it, expect } from "vitest";
import {
  generateSchedule,
  regenerateSchedule,
  validateScheduleHardConstraints,
  totalPartnerRepeats,
  totalOpponentRepeats,
  gamesPlayedSpread,
  byesSpread,
  DEFAULT_PARAMS,
  type Player,
  type RoundSchedule,
  type ScheduleParams,
} from "../../src/index.js";
import { Rng } from "../../src/utils/rng.js";

function makePlayers(n: number, ratings?: number[]): Player[] {
  return Array.from({ length: n }, (_, i) => ({
    id: `p${i}`,
    name: `P${i}`,
    rating: ratings?.[i],
    status: "active" as const,
  }));
}

/** A naive random schedule (no optimization) used as a fairness baseline. */
function randomSchedule(players: Player[], courts: number, rounds: number, seed: number): RoundSchedule[] {
  const rng = new Rng(seed);
  const result: RoundSchedule[] = [];
  for (let r = 1; r <= rounds; r++) {
    const ids = players.map((p) => p.id);
    const shuffled = rng.shuffle(ids);
    const matchCount = Math.min(courts, Math.floor(shuffled.length / 4));
    const matches = [];
    for (let m = 0; m < matchCount; m++) {
      const four = shuffled.slice(m * 4, m * 4 + 4);
      matches.push({ court: m, teamA: [four[0], four[1]] as [string, string], teamB: [four[2], four[3]] as [string, string] });
    }
    result.push({ roundNumber: r, matches, byes: shuffled.slice(matchCount * 4) });
  }
  return result;
}

const MATRIX: { n: number; courts: number; label: string }[] = [
  { n: 4, courts: 1, label: "4人1场-最小比赛人数" },
  { n: 6, courts: 1, label: "6人1场-轮空公平性" },
  { n: 8, courts: 2, label: "8人2场-多场地同时" },
  { n: 10, courts: 2, label: "10人2场-轮空轮换" },
  { n: 12, courts: 3, label: "12人3场-多场地完整排赛" },
  { n: 14, courts: 3, label: "14人3场-搭档对手多样性" },
  { n: 16, courts: 4, label: "16人4场-多场地均衡" },
  { n: 18, courts: 4, label: "18人4场-较大人数轮空安排" },
];

const ROUNDS = 6;

describe("排赛算法矩阵（硬约束）", () => {
  for (const { n, courts, label } of MATRIX) {
    it(`${label}：满足全部硬约束`, () => {
      const players = makePlayers(n);
      const params: ScheduleParams = { ...DEFAULT_PARAMS, seed: 7 };
      const schedule = generateSchedule(players, courts, ROUNDS, params);
      const errors = validateScheduleHardConstraints(schedule, players, courts);
      expect(errors).toEqual([]);
      // 每轮比赛数 == min(courts, floor(n/4))
      const expectedMatches = Math.min(courts, Math.floor(n / 4));
      for (const r of schedule) {
        expect(r.matches.length).toBe(expectedMatches);
        // 每轮参赛+轮空 == 全部人数
        const playing = new Set<string>();
        for (const m of r.matches) for (const id of [...m.teamA, ...m.teamB]) playing.add(id);
        expect(playing.size + r.byes.length).toBe(n);
      }
    });
  }
});

describe("排赛算法：优化目标（比随机基线更公平）", () => {
  for (const { n, courts, label } of MATRIX) {
    it(`${label}：搭档/对手重复优于随机基线，上场与轮空均衡`, () => {
      const players = makePlayers(n);
      const params: ScheduleParams = { ...DEFAULT_PARAMS, seed: 7 };
      const alg = generateSchedule(players, courts, ROUNDS, params);

      // random baseline: average over 100 draws
      let sumPartner = 0;
      let sumOpponent = 0;
      const draws = 100;
      for (let s = 0; s < draws; s++) {
        const rs = randomSchedule(players, courts, ROUNDS, 1000 + s);
        sumPartner += totalPartnerRepeats(rs);
        sumOpponent += totalOpponentRepeats(rs);
      }
      const avgPartner = sumPartner / draws;
      const avgOpponent = sumOpponent / draws;

      // 验证 4 & 5：算法重复次数不劣于随机基线平均（应更优）
      expect(totalPartnerRepeats(alg)).toBeLessThanOrEqual(Math.ceil(avgPartner));
      expect(totalOpponentRepeats(alg)).toBeLessThanOrEqual(Math.ceil(avgOpponent));

      // 验证 6：上场次数均衡（spread <= 1）
      const g = gamesPlayedSpread(alg, players);
      expect(g.max - g.min).toBeLessThanOrEqual(1);

      // 验证 7：轮空次数均衡（spread <= 1）；若无人轮空则 spread 0
      const b = byesSpread(alg, players);
      expect(b.max - b.min).toBeLessThanOrEqual(1);
    });
  }
});

describe("排赛算法：中途退出与重排", () => {
  it("验证 8 & 9：退出球员不进后续赛程，已完成轮次不被覆盖", () => {
    const players = makePlayers(12);
    const courts = 3;
    const schedule = generateSchedule(players, courts, 4, { ...DEFAULT_PARAMS, seed: 11 });
    // round 1 completed; withdraw p0
    const updated = players.map((p) => (p.id === "p0" ? { ...p, status: "withdrew" as const } : p));
    const regen = regenerateSchedule(updated, courts, schedule, 2, { ...DEFAULT_PARAMS, seed: 11 });

    // 锁定的 round 1 完全不变（历史成绩，即使 p0 现已退赛也保留）
    expect(regen[0]).toEqual(schedule[0]);

    // 仅校验重生成的未来轮次（>=2）：硬约束仍成立，且 inactive 不参赛
    const futureRounds = regen.filter((r) => r.roundNumber >= 2);
    const errors = validateScheduleHardConstraints(futureRounds, updated, courts);
    expect(errors).toEqual([]);

    // p0 不在 round >= 2 的任何比赛或轮空中
    for (const r of regen) {
      if (r.roundNumber >= 2) {
        for (const m of r.matches) {
          expect([...m.teamA, ...m.teamB]).not.toContain("p0");
        }
        expect(r.byes).not.toContain("p0");
      }
    }
  });

  it("已完成比赛不被覆盖：重排后锁定轮次逐场深相等", () => {
    const players = makePlayers(8);
    const schedule = generateSchedule(players, 2, 5, { ...DEFAULT_PARAMS, seed: 3 });
    const regen = regenerateSchedule(players, 2, schedule, 3, { ...DEFAULT_PARAMS, seed: 3 });
    expect(regen[0]).toEqual(schedule[0]);
    expect(regen[1]).toEqual(schedule[1]);
  });
});

describe("排赛算法：可复现性", () => {
  it("验证 10：相同输入+相同种子 => 完全相同排赛", () => {
    const players = makePlayers(10);
    const a = generateSchedule(players, 2, 5, { ...DEFAULT_PARAMS, seed: 99 });
    const b = generateSchedule(players, 2, 5, { ...DEFAULT_PARAMS, seed: 99 });
    expect(a).toEqual(b);
  });

  it("不同种子可产生不同（但都合法）的排赛", () => {
    const players = makePlayers(12);
    const a = generateSchedule(players, 3, 4, { ...DEFAULT_PARAMS, seed: 1 });
    const b = generateSchedule(players, 3, 4, { ...DEFAULT_PARAMS, seed: 2 });
    expect(validateScheduleHardConstraints(a, players, 3)).toEqual([]);
    expect(validateScheduleHardConstraints(b, players, 3)).toEqual([]);
    // 不强制一定不同，但至少都合法
  });
});

describe("排赛算法：水平平衡开关", () => {
  it("balance=true 的总实力差距不大于 balance=false", () => {
    const ratings = [5, 5, 4, 4, 3, 3, 2, 2, 3, 3, 4, 4];
    const players = makePlayers(12, ratings);
    function totalGap(sched: RoundSchedule[]): number {
      let gap = 0;
      for (const r of sched) for (const m of r.matches) {
        const ra = (players.find((p) => p.id === m.teamA[0])!.rating! + players.find((p) => p.id === m.teamA[1])!.rating!);
        const rb = (players.find((p) => p.id === m.teamB[0])!.rating! + players.find((p) => p.id === m.teamB[1])!.rating!);
        gap += Math.abs(ra - rb);
      }
      return gap;
    }
    const off = generateSchedule(players, 3, 4, { ...DEFAULT_PARAMS, seed: 5, balance: false });
    const on = generateSchedule(players, 3, 4, { ...DEFAULT_PARAMS, seed: 5, balance: true });
    expect(totalGap(on)).toBeLessThanOrEqual(totalGap(off));
  });
});

describe("排赛算法：边界", () => {
  it("人数 < 4 时不崩溃，无比赛可排（全部轮空）", () => {
    const players = makePlayers(3);
    const schedule = generateSchedule(players, 1, 2, DEFAULT_PARAMS);
    expect(validateScheduleHardConstraints(schedule, players, 1)).toEqual([]);
    for (const r of schedule) expect(r.matches.length).toBe(0);
  });

  it("避免连续轮空：无人连续两轮轮空（6人1场多轮）", () => {
    const players = makePlayers(6);
    const schedule = generateSchedule(players, 1, 9, { ...DEFAULT_PARAMS, seed: 21 });
    for (let i = 1; i < schedule.length; i++) {
      const prevByes = new Set(schedule[i - 1].byes);
      for (const id of schedule[i].byes) {
        expect(prevByes.has(id)).toBe(false);
      }
    }
  });
});
