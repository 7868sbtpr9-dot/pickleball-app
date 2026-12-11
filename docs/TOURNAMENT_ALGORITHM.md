# 循环赛轮换搭档算法

> 实现在 `packages/core/src/tournament/scheduleGeneration.ts`，纯函数，可独立单元测试。
> 对应测试矩阵见 `docs/TEST_PLAN.md` 与 `packages/core/test/tournament/`。

## 1. 问题定义

**Rotating Doubles**：每位参赛者以个人身份参赛，每轮重新安排队友与对手（非固定队伍）。
输入：参赛球员集合 P（含状态 active/withdrew/paused）、球场数 C、轮次 R（或预期总场次）、随机种子 seed、是否启用水平平衡 balance、已完成比赛（不可覆盖）。
输出：每轮的比赛安排（每场 = {court, teamA[2], teamB[2]}）+ 轮空名单，且不与已完成比赛冲突。

## 2. 硬约束（必须满足）

1. 每场比赛 4 名**不同**球员（match_players 唯一约束兜底）。
2. 每名球员每轮最多参加 1 场。
3. 同一块球场每轮最多 1 场。
4. 已完成 / 进行中的比赛不被覆盖、不被重排。
5. withdrew / paused 球员不进入后续赛程。
6. 每轮最多比赛数 = `min(C, floor(activeCount / 4))`；其余球员轮空。

## 3. 优化目标（成本函数，尽量满足）

总成本：
```
C = w1·重复搭档惩罚 + w2·重复对手惩罚
  + w3·上场次数不均衡惩罚 + w4·轮空不均衡惩罚
  + w5·实力差距惩罚
```

优先级（权重从高到低）：
**上场公平 (w3, w4) > 减少重复搭档 (w1) > 减少重复对手 (w2) > 实力均衡 (w5)**

- 重复搭档惩罚：对历史中已搭档过的 pair 累计 `count` 次，新增再次搭档计 `count`（线性或轻微超线性，避免永远不重复）。
- 重复对手惩罚：同理，对手重复。
- 上场不均衡：`max(games) - min(games)` 越小越好；轮空同理 `max(byes) - min(byes)`。
- 避免连续轮空：连续 2 轮以上轮空额外惩罚。
- 实力差距（balance=true 时）：双方累计 seed_rating 差的绝对值。

默认权重（可在 `schedule_params` 配置）：
`w1=10, w2=6, w3=15, w4=15, w5=2`（balance 关闭时 w5=0）。

## 4. 算法流程

```
generateSchedule(players, courts, rounds, opts):
  history = { partnerCount, opponentCount, gamesPlayed, byes }  // 从已完成比赛初始化
  result = []
  for r in 1..rounds:
    eligible = active players not in completed future-locked matches
    matchCount = min(courts, floor(eligible / 4))
    byeCount = eligible - matchCount*4
    # 1. 先决定轮空者：优先选 "上场次数多 / 轮空次数少" 的人，避免连续轮空
    byes = selectByes(eligible, byeCount, history)
    candidates = eligible \ byes
    # 2. 搜索本轮最佳配对：启发式 + 局部搜索
    roundMatches = bestRoundAssignment(candidates, matchCount, history, opts)
    # 3. 分配球场（顺序，记录）
    assignCourts(roundMatches, courts)
    # 4. 更新 history（仅对未完成场次计入"未来"统计用于后续轮平衡；完成后固化）
    result.push({ round: r, matches: roundMatches, byes })
  return result
```

**本轮配对搜索 `bestRoundAssignment`**（规模小，每轮最多几场，可用贪心 + 爬山）：
1. 按上场次数升序、轮空次数降序对候选排序，保证"欠场"的人优先上场。
2. 贪心构造初始解：依次选 4 人组队，使当前成本增量最小（考虑搭档/对手/实力）。
3. 局部搜索：在轮内交换球员（team 内 / 跨场），若总成本下降则接受；迭代至无改进或达步数上限。
4. 相同 seed → 相同排序与相同决策 → **可复现**。

## 5. 退出 / 重排

- 中途退出：参赛者状态置 withdrew；调用 `regenerate` 仅对**未开始的轮次**重新生成，已完成/进行中比赛锁定。
- 重排时把已完成比赛喂回 history，保证后续轮次的"重复搭档/对手/上场次数"统计仍然准确。
- 每次重排写 `schedule_generations`（含 seed、cost、params），可追溯。

## 6. 公平性极限与诚实告知

当人数 / 轮数 / 球场组合导致无法同时满足所有优化目标时（例如 6 人 1 场地多轮，必然有人多次轮空或重复搭档），算法给出当前最优解，但：
- 前端在赛程页显示**限制提示**："当前人数与场地条件下，完全公平不可达，已按上场公平 > 减少重复搭档优先优化。"
- 不假装实现了完全公平。

## 7. 参考规模表（每轮）

| 参赛人数 | 球场数 | 每轮比赛 | 每轮轮空 |
|---|---|---|---|
| 4 | 1 | 1 | 0 |
| 6 | 1 | 1 | 2 |
| 8 | 2 | 2 | 0 |
| 10 | 2 | 2 | 2 |
| 12 | 3 | 3 | 0 |
| 14 | 3 | 3 | 2 |
| 16 | 4 | 4 | 0 |
| 18 | 4 | 4 | 2 |

系统必须能处理更多人数与任意球场数（受 `min(courts, floor(n/4))` 约束）。

## 8. 测试必须覆盖（见 TEST_PLAN）

矩阵 4/6/8/10/12/14/16/18 人 × 对应场地，验证 10 条硬约束 + 优化目标 + 中途退出重排 + 已完成比赛不被覆盖 + 同种子复现。
