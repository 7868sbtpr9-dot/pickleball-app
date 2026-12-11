# 系统架构

## 1. 架构目标与原则

1. **业务逻辑归服务端 / 共享核心层**：排赛算法、定级算法、记分、积分排名、训练推荐绝不写进 UI 页面，统一放在 `packages/core`，由 API 服务调用；移动端只做展示与交互。
2. **核心逻辑纯函数化、可独立测试**：`packages/core` 不依赖任何框架、数据库或网络，可在 Node 中直接单元测试。这是本项目质量的基石。
3. **模块化、边界清晰**：训练 / 比赛 / 评估 / 用户 / 内容管理各自独立模块，通过明确的服务接口与 DTO 交互。
4. **可追溯、可重算**：所有比赛记分、积分、排名基于事件溯源（append-only score_events），可从已确认结果重新计算；评分规则与测试标准保留版本。
5. **移动端优先、离线可用**：记分 / 训练记录支持本地队列 + 幂等同步；移动端本地数据库缓存。
6. **第一阶段可运行、可测试、可交付**：不提前开发 AI 视频识别等复杂功能，但预留扩展点。

## 2. 总体架构图

```
┌──────────────────────────────────────────────────────────────┐
│                    移动端 apps/mobile (Expo RN)                │
│  Expo Router 页面  •  UI 组件库  •  主题  •  扫码(相机)         │
│  离线队列(expo-sqlite)  •  本地缓存  •  WebSocket 实时订阅      │
└───────────────┬───────────────────────────────┬──────────────┘
                │ REST + WebSocket              │ 复用同一份
                ▼                               ▼ 领域类型/校验
┌──────────────────────────────────────────────────────────────┐
│                    后端 apps/api (Fastify)                     │
│  Controller(路由+鉴权) → Service(业务编排) → Repository(持久化) │
│  鉴权 JWT  •  RLS式权限校验  •  审计日志  •  实时推送            │
└───────────────┬───────────────────────────────┬──────────────┘
                │ 调用纯业务逻辑                 │
                ▼                               ▼
┌──────────────────────────────────────────────────────────────┐
│              packages/core  (纯 TS，零框架依赖)                 │
│  domain/ 领域模型        tournament/ scheduleGeneration scoring │
│  rating/ 定级引擎        training/  recommendation  plan        │
│  ← 全部为纯函数 / 类，输入输出确定，可 100% 单测 →               │
└──────────────────────────────────────────────────────────────┘
                │
                ▼
┌──────────────────────────────────────────────────────────────┐
│   PostgreSQL（生产） / SQLite（本地开发测试）  ← Drizzle ORM     │
│   Drizzle schema + migrations  •  Repository 接口屏蔽差异        │
└──────────────────────────────────────────────────────────────┘
```

## 3. Monorepo 结构

```
/workspace
├── apps/
│   ├── api/          # Fastify 后端：controllers / services / repositories / realtime
│   └── mobile/       # Expo RN：app/ (Expo Router) / src/ (screens, components, services, store)
├── packages/
│   └── core/         # 共享纯业务逻辑 + 领域类型（被 api 与 mobile 共同依赖）
└── docs/
```

### 3.1 `packages/core` 的职责（最关键）

所有"算"的逻辑都在这里：

| 子模块 | 内容 | 对应文档 |
|---|---|---|
| `domain/` | 领域类型：Player, Skill, Drill, Tournament, Match, ScoreEvent, Assessment, TrainingSession 等 | — |
| `tournament/scheduleGeneration.ts` | 轮换搭档排赛算法（约束 + 启发式成本优化 + 种子复现） | TOURNAMENT_ALGORITHM.md |
| `tournament/scoring.ts` | 记分：加分、撤销、胜负判定（append-only 事件） | — |
| `tournament/standings.ts` | 个人积分与排行榜计算（可重算） | — |
| `rating/engine.ts` | 能力定级：自评/实测/比赛加权 + 动态归一 + 等级映射 + 可信度 | RATING_ALGORITHM.md |
| `training/recommendation.ts` | 可解释规则推荐：短板优先、可用时间、搭档/场地条件 | TRAINING_RECOMMENDATION.md |
| `training/plan.ts` | 训练计划生成 | — |

**为什么纯函数？** 这样排赛矩阵（4/6/8/10/12/14/16/18 人 × 多场地）、撤销边界、临时退出重排、同种子复现，都能在不搭数据库、不启动 App 的情况下用 Vitest 全部跑通并给出可验证结果。这直接满足任务书"排赛算法必须单独开发和测试"的硬性要求。

### 3.2 `apps/api` 的分层

```
controllers/   # 路由 + 参数校验 + 鉴权前置（不写业务）
services/      # 业务编排：调用 packages/core，协调多个 repository，事务
repositories/  # Drizzle 数据访问（实现 core 定义的 Port 接口，可切换 PG/SQLite）
realtime/      # WebSocket 频道：tournament:{id} 名单/赛程/比分/排行榜
auth/          # JWT 签发与校验、临时球员身份
middleware/    # 权限、审计、错误处理
```

### 3.3 `apps/mobile` 的分层

```
app/                    # Expo Router 文件路由（底部 5 个 tab）
src/components/         # 通用 UI 组件（主题统一）
src/theme/              # 颜色、字号、间距（运动风、高对比、大点击区）
src/services/           # API 客户端（封装 fetch + 鉴权 + 重试）
src/store/              # 全局状态（Zustand）：当前用户、当前比赛、离线队列
src/offline/            # 本地队列 + 幂等同步（client_event_id 去重）
src/hooks/              # 订阅实时数据
```

## 4. 关键技术决策与理由

| 决策 | 选择 | 理由 |
|---|---|---|
| 跨端框架 | React Native + Expo | 任务书首选；一套代码 iOS/Android；Expo 相机支持扫码；Expo Router 路由清晰 |
| 沙箱可测性 | 启用 react-native-web | 本环境无手机/模拟器，Web 目标可在浏览器实测移动端界面与交互 |
| 后端框架 | Fastify（非 NestJS） | 更轻、冷启动快、测试快；业务逻辑已在 core 层独立，不需要 Nest 的 DI 重量。保留迁移到 NestJS 的可能（core 层不受影响） |
| 数据库 | PostgreSQL（生产）+ 可插拔适配 | 任务书建议 PG；本沙箱无 Docker，提供 SQLite 适配保证"可运行可测试"，Repository 接口使二者可切换，SQL 保持可移植 |
| ORM | Drizzle | 类型安全、迁移可控、同时支持 PG 与 SQLite |
| 实时 | WebSocket | 比分/名单/赛程需低延迟推送 |
| 离线同步 | 客户端事件队列 + 幂等键 | 记分现场网络不稳；每个 score_event 带 `client_event_id`，服务端去重；冲突检测 |
| 排名可信 | 服务端聚合 + 快照 + 可重算 | 禁止前端直接改统计；`standings` 可由已确认 `matches` + `score_events` 重算 |
| 邀请安全 | 随机 Token（非数据库 ID） | 邀请码不可预测；支持撤销/过期/人数限制 |

## 5. 数据同步与一致性

- **写操作唯一 ID**：客户端生成 `client_event_id`（UUID），记分/打卡等写操作携带，服务端幂等处理。
- **离线队列**：本地保存待同步事件；网络恢复后顺序上报；已确认结果不会被覆盖。
- **冲突检测**：服务端基于事件版本号 / 最后写入时间检测冲突，记分冲突标记为 `disputed` 由组织者裁决。
- **赛程版本控制**：每次重排生成 `schedule_generations` 记录；已完成比赛永不被覆盖（重排只针对未开始轮次）。

## 6. 权限模型

| 角色 | 权限 |
|---|---|
| 普通用户 | 管理自己的档案与训练记录 |
| 比赛组织者 | 管理自己创建或获授权的比赛（参赛者审核、赛程、记分员指派） |
| 记分员 | 仅执行授权比赛的记分操作 |
| 参赛者 | 查看有权访问的比赛 |
| 管理员 | 管理技术内容与系统配置 |

后端在 service / middleware 层校验权限，关键比赛操作写入 `tournament_audit_logs`。

## 7. 可扩展性预留

- `match_skill_events`：比赛技术事件 → 为 Phase 5 比赛-训练联动预留。
- 技术动作表 `version` / `source`：内容版本管理。
- Repository 接口：未来可接 Supabase（Auth/RLS/Realtime/Storage/Edge Functions）而不改业务层。
- `packages/core` 纯函数：未来 AI 视频分析结果可作为新输入源注入定级/推荐，无需重构。
