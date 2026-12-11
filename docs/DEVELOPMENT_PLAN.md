# 开发路线图与任务清单

> 分阶段交付。每阶段：明确目标 → 列文件 → 写代码 → 建/更数据库 → 跑测试 → 修错 → 更文档 → 阶段报告。
> 未经测试不宣布完成。优先级：训练与能力成长(P0,60%) + 比赛与循环赛(P0,25%) + 新手规则(P1,10%) + 社区(P2,5%)。

## Phase 0：项目检查与技术方案 ✅

**状态：已完成（本阶段）。**

交付：
- 项目结构说明（README / ARCHITECTURE）
- 技术选型文档（ARCHITECTURE）
- 数据库 ER 图（DATABASE_SCHEMA）
- API 设计文档（API_SPECIFICATION）
- 开发路线图（本文件）
- 根 monorepo 骨架（pnpm workspace / tsconfig / .gitignore）

验收：工作区可初始化，技术架构与任务明确。

## Phase 1：基础 App（用户 / 档案 / 首页 / 导航 / 技术动作库）

**目标**：用户能注册登录、查看个人资料、浏览技术分类与动作详情；App 可在 Web 端运行。

涉及文件：
- `apps/mobile/`：Expo 初始化、`app/` 路由（底部 5 tab：首页/训练/评估/比赛/我的）、`src/theme`、`src/components`、`src/services/api`、`src/store`。
- `apps/api/`：Fastify 初始化、`auth`/`profiles`/`skills`/`skill-categories` controllers + services + repositories、JWT、临时球员。
- `packages/core/`：`domain` 类型、Vitest 配置、首个冒烟测试。
- DB：`users / player_profiles / skill_categories / skills / skill_common_errors / skill_metrics` 表；种子数据（12 分类 + 首批 ~20 个动作占位，不伪造视频）。
- 新手规则内容基础结构（为双打规则讲解器预留，Phase 1 先放规则中心数据模型与 2~3 篇规则）。

验收：`pnpm install` → 后端启动 → Web 端可注册/登录/首页/浏览动作库；`pnpm test:core` 通过。

## Phase 2：能力评估系统 ✅

**状态：已完成（2026-12-11），详见 PHASE2_REPORT.md。**

**目标**：用户完成初始评估，得到有解释依据的 2.0~5.5+ 参考等级。

涉及：
- `packages/core/src/rating/`：定级引擎实现 + 单测（自评、实测、归一化、关键门槛、短板封顶、confidence、版本重算）。
- API：`assessments`（self/report/history）、`tests`/`test_results`。
- DB：`player_skill_assessments / player_skill_scores / skill_tests / test_results`。
- 移动端：评估页（自评表单）、专项测试记录页、能力报告页、历史对比。
- 配置：等级阈值 / 关键动作要求 / 权重（可配置 + 版本）。

验收：提交一次自评 + 若干测试结果 → 返回等级 + 短板 + 可信度 + 解释；历史可对比；单测覆盖定级关键路径。

## Phase 3：训练中心（P0 核心） ✅

**状态：已完成（2026-12-11）。当前使用 node:sqlite 持久化，尚未切换生产 PostgreSQL。**

**目标**：从推荐中选训练 → 完成并记录 → 看到能力变化。

涉及：
- `packages/core/src/training/`：recommendation + plan 实现 + 单测。
- API：`drills`、`training/plans`、`training/sessions`、`training/analytics`、`training/recommendations`。
- DB：`training_drills / drill_steps / training_plans / training_plan_items / training_sessions / training_session_results / recommendations`；种子 drill 数据。
- 移动端：训练动作库（筛选）、推荐训练、计划、执行打卡（开始/暂停/结束/完成次数/成功率/感受）、训练分析。

验收：生成推荐 → 建计划 → 打卡完成 → 分析页显示能力/成功率变化；推荐 reason 可解释；单测通过。

**验收结果**：core 61 项测试、API 12 项测试通过；全仓 typecheck/lint 与 Expo Doctor 18/18 通过。真实浏览器已跑通注册、自评、推荐、生成计划、计划项执行、暂停/恢复、完成打卡和训练分析；计划与执行事件可在 SQLite 重启后恢复。生成新计划会归档旧计划；未完成执行可放弃并重新开始，放弃记录不计入成功率。

## Phase 4：比赛系统 MVP（P0 核心）

**状态：后端 MVP 已完成（2026-12-11）。移动端比赛 UI 与 WebSocket 实时推送尚未实现；当前使用 node:sqlite，尚未切换生产 PostgreSQL。**

**目标**：完整跑通一场多人轮换搭档比赛：创建 → 扫码报名 → 自动排赛 → 现场记分 → 最终排行榜。

涉及：
- `packages/core/src/tournament/`：scheduleGeneration（算法矩阵全测）、scoring（加分/撤销 append-only/胜负判定）、standings（重算）。
- API：`tournaments` 全量、invites/join、rounds/matches、score/undo/confirm/dispute、standings、report、WebSocket 实时。
- DB：全部比赛表（见 DATABASE_SCHEMA）。
- 移动端：创建比赛（可配置规则）、二维码/邀请码、扫码加入（含临时球员）、参赛名单管理、赛程页（每轮/我的/搭档对手历史）、大号记分页（加分/撤销/开始结束/确认/争议）、排行榜、比赛报告。

验收（必跑）：
- 排赛算法矩阵 4/6/8/10/12/14/16/18 人 × 对应场地的 10 条验证全部通过（见 TEST_PLAN）。
- 端到端：创建→扫码加入→排赛→记分→撤销→确认→排行榜→报告，完整跑通。
- 中途退出重排、已完成比赛不被覆盖、同种子复现。

**验收结果（后端 MVP）**：已实现并注册 `/tournaments` 全量管理与邀请/加入/名单、`/tournaments/:id/rounds|matches|history|standings|report`、`/matches/:id` 开始/记分/撤销/结束/确认/争议/事件流；数据落 `tournaments / tournament_participants / tournament_courts / tournament_invites / tournament_staff / tournament_rounds / matches / match_players / round_byes / score_events / match_confirmations / tournament_standings / standings_snapshots / schedule_generations / tournament_audit_logs`。API 集成测试 4 项覆盖：创建→邀请码加入→开赛排程合法→记分→幂等重放→撤销 append-only→确认→排行榜→报告；越权（非组织者开赛/确认、非授权记分）返回 403；已确认比赛不可再记分；SQLite 重启保留赛程、比分、排名与审计记录。全量 API 测试 16 项、core build 与 API typecheck 通过。**未做**：移动端比赛页面、二维码生成、WebSocket 实时推送、`match_skill_events`（Phase 5）。

## Phase 5：比赛与训练联动

**目标**：赛后根据记录数据生成专项训练建议。

涉及：`match_skill_events` 记录 UI 与 API、比赛表现分析、比赛数据注入定级权重、赛后训练推荐（调 recommendation）。

验收：比赛结束 → 记录技术事件 → 系统给出合理专项训练建议并可加入计划。

## Phase 6：后续扩展（预留接口，不提前开发）

AI 视频/动作识别、社区动态、好友关注、约球组局、教练俱乐部、排行榜挑战、更多赛制。数据库与模块边界已预留。

## 关键里程碑（建议顺序）

1. Phase 0 文档 + monorepo 骨架 ✅
2. `packages/core` 算法全部实现并单测通过（排赛/定级/记分/排名/推荐）—— **最先做，是质量基石**
3. Phase 1 可运行 App 壳 + 技术内容
4. Phase 2 评估 ✅
5. Phase 3 训练
6. Phase 4 比赛（端到端）
7. Phase 5 联动

## 预计核心文件清单（Phase 1 起）

```
packages/core/src/
  domain/*.ts
  tournament/scheduleGeneration.ts  scoring.ts  standings.ts
  rating/engine.ts
  training/recommendation.ts  plan.ts
  index.ts
packages/core/test/  (vitest)
apps/api/src/
  server.ts  app.ts
  db/schema.ts  db/migrations/*  db/repositories/*
  modules/auth profiles skills assessments training tournaments matches realtime
  middleware/ (auth, permissions, audit, error)
apps/mobile/
  app/ (Expo Router: index, (tabs)/home|training|assessment|tournament|profile)
  src/theme src/components src/services src/store src/offline
```
