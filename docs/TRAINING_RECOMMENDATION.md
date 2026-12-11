# 训练推荐算法

> 实现在 `packages/core/src/training/recommendation.ts`，纯函数，可独立单元测试。
> 第一阶段使用**可解释规则算法**，不使用机器学习/AI 模型。

## 1. 输入

推荐引擎输入（全部可由服务端组装后传入纯函数）：

- 当前能力等级与 confidence。
- 各技术动作得分与短板清单（来自 rating 引擎：未达关键门槛、分数低于等级要求、stability/practice 偏低）。
- 训练历史（近 N 天各 drill/skill 的完成次数、成功率、最近一次时间）。
- 比赛表现（Phase 5：如第三拍 Drop 成功率、非受迫失误）。
- 用户训练目标（如"提升 3.5 → 4.0"、"专攻网前"）。
- 上下文：availableMinutes（可用训练时间）、hasPartner（是否有搭档）、hasCourt（是否有球场）。

## 2. 推荐规则（可解释，逐条带 reason）

每条推荐生成时附带 `rule_key` 与 `reason`，前端可展示"为什么推荐这个"。

1. **短板优先（最高优先级）**：对每个低于等级要求的关键动作，推荐其关联的基础 drill。
   - 若该 drill 近期成功率低 → 优先重复巩固。
2. **关键门槛补齐**：针对未达标的 levelRequirements 关键动作，推荐对应 drill/test。
3. **维持高频动作**：Serve / Return / Dink / Drop 等高频关键动作，若近期未训练，推荐保持性训练。
4. **进阶通道**：若某动作已稳定达标且成功率高，推荐其 `progression` 指向的进阶 drill。
5. **上下文过滤（硬约束）**：
   - `needsPartner = true` 的 drill 在 `hasPartner = false` 时不推荐（或标注"需搭档"降级）。
   - 需要球场的内容在 `hasCourt = false` 时过滤。
   - 按 `availableMinutes` 筛选/拆分：优先总时长 ≤ 可用时间的 drill 组合；不足时给出"可完成部分"。
6. **多样性与避免疲劳**：同一次推荐内避免重复完全相同的 drill；近期刚完成的 drill 降低优先级（除非短板巩固规则覆盖）。
7. **目标对齐**：用户目标相关的动作加权。

## 3. 排序（可解释打分）

每个候选 drill 得分：
```
score = a·短板严重度 + b·关键动作权重 + c·近期成功率缺口
      + d·目标对齐 + e·时间匹配度 - f·近期重复度
```
`a..f` 为可配置权重；产出 Top-N 推荐，每条带 reason。

## 4. 训练计划生成

`generatePlan(profile, horizon, context)`：
- 每日 / 每周 / 自定义：在 horizon 内分配短板补齐 + 维持 + 进阶，均衡各技术分类，避免单日过载。
- 按短板生成：只针对给定短板列表排计划。
- 系统推荐计划：综合规则引擎输出。
计划写入 `training_plans` + `training_plan_items`，可被用户编辑。

## 5. 训练分析（进步分析）

`analytics(profile, range)` 输出：
- 各技术能力随时间变化（基于历次 assessment）。
- 训练完成情况（完成率、总时长趋势）。
- 成功率变化。
- 最近进步最大的技术（分数上升最快且样本可信）。
- 当前最需要改善的技术（短板 + 长期未训练）。
- 下一步训练建议（调 recommendation）。

## 6. 与比赛联动（Phase 5）

比赛 `match_skill_events` 汇总后，作为新的短板/表现信号注入推荐（例如第三拍 Drop 成功率低 → 推荐固定位置 Drop / 移动 Drop / 落点训练 / Drop 后上网）。注意：比赛胜负不直接代表技术水平，需结合有效尝试次数、样本量、搭档与环境因素置信度。

## 7. 测试要点

- 无短板时输出维持性推荐，不报错。
- hasPartner=false 过滤掉需搭档 drill。
- availableMinutes 不足时给出可完成子集并标注。
- 相同输入 → 相同排序（确定性）。
- 每条推荐 reason 非空、rule_key 合法。
