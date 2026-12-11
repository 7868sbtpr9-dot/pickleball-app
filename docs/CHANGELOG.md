# Changelog

所有重要变更记录于此。格式：`[版本] - YYYY-MM-DD`，按时间倒序。

## [0.3.0] - 2026-12-11

### 能力评估体系 V2.0（完成）

- 新增 12 个一级分类下 115 个二级评估项、14 个标准化测试定义（T01–T14）。
- 新增四层数据输入：自评（掌握/稳定/实战）、专项实测（尝试/成功/无效）、实战评分；未评项不按 0 分处理。
- 新增 `assessment-v2.0` 算法：自评 20% / 实测 50% / 实战 30% 动态归一化、分类得分、等级门槛、覆盖率封顶、可信度、短板与 Drill 联动。
- 新增 `assessment_v2_sessions` 表（幂等迁移），报告以快照保存，已完成会话不可覆盖。
- 新增 API：V2 目录、会话创建/保存/完成/详情/历史。
- 移动端新增分步评估页与 V2 报告页；评估中心入口升级为“能力自评 V2.0”。
- 球友评估恢复为 1~5 打分制，历史计数记录仍可查看。
- 个人自评入口统一到 V2：旧 8 项自评与专项实测路由重定向到 `/assessment/v2`，旧报告标记为只读历史。
- 计分规则同时覆盖 11 分发球得分制与 21 分直接得分制：规则页、双打演示（可选 11/21 目标分）与比赛创建 API（`scoringMode: sideout | rally`）均已支持。
- 测试：API 23/23、移动端 typecheck/lint 通过；浏览器实测向导、稀疏数据封顶与球友评分。
- 文档：新增 `docs/ASSESSMENT_V2.md`。

## [0.2.0] - 2026-12-11

### Phase 2：能力评估系统（完成 ✅）

- 补齐注册/登录/退出、JWT 会话、真实个人档案编辑；首页和“我的”改读当前账号真实等级与短板。
- 新增版本化 `rating-v1` 配置：8 个基础关键动作、2.0~5.5 关键门槛、来源权重与可信度阈值；支持按保存版本重算。
- 新增 8 个标准化专项测试及完整自评（8 动作 × 掌握/稳定/实战 = 24 项）。
- Fastify 新增 auth/profiles/assessments/tests API；评级仅由服务端计算，自评与测试写入支持事务和 `X-Client-Event-Id` 幂等。
- 新增 SQLite 本地持久化：users/player_profiles/auth_sessions/rating_configs/player_skill_assessments/player_skill_scores/skill_tests/test_results；重启保留数据。
- 移动端新增注册登录、自评、专项实测、能力报告、历史对比页面；Expo 同源 catch-all API 路由代理 Fastify。
- 测试：Core **53/53**、API **5/5**、工作区 typecheck/lint/build 通过、expo-doctor **18/18**。
- 浏览器端到端：注册→自评→报告 PASS；实测→重算→历史→档案 PASS。默认自评 3.0/61%，深区发球 8/10 后 3.0/63%。
- 新增 `docs/PHASE2_REPORT.md` 与 Phase 2 浏览器证据截图。
- 未提前开发：比赛数据来源（Phase 5）、临时球员/扫码（Phase 4）、训练计划执行（Phase 3）；新手规则中心仍为遗留项。

## [0.1.0] - 2026-12-10

### Phase 0：项目检查与技术方案（完成）

- 完成工作区检查：确认绿地项目，无已有代码、无已有双打规则讲解器。
- 确认工具链：Node v24 / pnpm / git 可用；无 PostgreSQL / Docker，将通过可插拔 Repository 适配（PG 生产 + SQLite 本地）保证可运行可测试。
- 建立 monorepo 骨架：pnpm workspaces、根 package.json、tsconfig.base、.gitignore。
- 确定技术架构：React Native + Expo（含 react-native-web 以便沙箱浏览器测试）、Fastify 后端、`packages/core` 纯业务逻辑层、PostgreSQL + Drizzle、WebSocket 实时、离线幂等同步。
- 编写项目文档：README、PRODUCT_REQUIREMENTS、ARCHITECTURE、DATABASE_SCHEMA（含 ER 图）、API_SPECIFICATION、TOURNAMENT_ALGORITHM、RATING_ALGORITHM、TRAINING_RECOMMENDATION、DEVELOPMENT_PLAN、TEST_PLAN。
- 确定开发顺序：先实现并单测 `packages/core` 全部算法（排赛/定级/记分/排名/推荐），再依次 Phase 1~5。

### Phase 1A：`packages/core` 纯业务逻辑层（完成 ✅）

- 搭建 `@pickleball/core` 包（TypeScript + Vitest，零框架依赖，可独立单测）。
- 排赛算法 `scheduleGeneration`：硬约束校验 + 贪心爬山优化（cost 权重 partner/opponent/gamesImbalance/byesImbalance/ratingGap），支持种子确定性、退赛重排、锁定轮次保留；通过 8 人数×场地矩阵与 10 条验证规则单测。
- 记分 `scoring`：append-only 事件流、`undoLastScore` 不删除历史、`client_event_id` 幂等、目标分+净胜分（可选封顶）胜负判定。
- 排名 `standings`：从已确认比赛可重算，排序 积分→净胜分→总得分→胜场，并列同排名。
- 定级 `rating/engine`：动态权重归一化，需测试源数据才进入 rated 状态，关键技能门槛与弱项上限，置信度混合。
- 训练推荐 `training/recommendation`：可解释规则引擎，过滤 needsPartner/needsCourt/可用时长，返回 reason + ruleKey，确定性排序。
- 共享内容数据层 `data/`：12 个技术分类 + 19 个技术动作（中英双语、介绍、目的、适用等级、难度、常见错误、纠正、训练方法），前后端共用单一数据源。
- 测试结果：**49/49 通过**（排赛 23 + 记分 10 + 排名 3 + 定级 6 + 推荐 5 + 冒烟 2），`tsc --noEmit` 干净，`tsc` 构建产出 `dist/`。

### Phase 1B：`apps/mobile`（Expo）与 `apps/api`（Fastify）最小可运行链路（完成 ✅）

- 搭建 Expo SDK 58 应用（expo-router，5 个底部 Tab：首页/训练/评估/比赛/我的），Web 端可在沙箱浏览器运行与截图验证。
- 技术动作库：首页等级卡/今日建议/快速入口、训练页分类筛选 chips + 技能卡片、技能详情页（`/skill/[id]`）。
- 修复 pnpm 严格 node_modules 导致的两类阻断问题：
  - `@expo/log-box-utils` 传递依赖未提升 → entry.bundle HTTP 500；根因是隔离链接器下未 hoist。
  - `@expo/vector-icons` 字体资产路径中的 `+`（如 `@expo+vector-icons`）被 Metro 资产查询参数误解码为空格 → 字体 404、图标渲染为空方框、控制台 "A network error occurred"。
  - 最终方案：`.npmrc` 设 `node-linker=hoisted`（扁平 node_modules，路径无 `+`），`metro.config.js` 回归 Expo 默认配置 → `expo-doctor` 18/18、bundle 200、字体 200、图标正常渲染、控制台无网络错误。
- 搭建 `@pickleball/api`（Fastify + TypeScript）：Controller→Service→Repository 分层，Repository 接口预留 PostgreSQL 替换；Phase 1 用内存仓储服务共享种子数据。端点 `GET /api/v1/health`、`/skill-categories`、`/skills?category=`、`/skills/:id`，运行于 3000 端口（沙箱 shell 内全部验证 200/404）。
- 同源 API 路由：在 Expo Router 增加 `src/app/api/v1/*+api.ts`，数据同样来自 `@pickleball/core`，使浏览器端（仅转发 8081）能同域访问 `/api/v1/*`，消除 `ERR_CONNECTION_REFUSED`；生产/真机通过 `EXPO_PUBLIC_API_URL` 指向 Fastify 后端绝对地址。
- 移动端点默认 `API_BASE` 改为相对路径 `/api/v1`，保留 `EXPO_PUBLIC_API_URL` 覆盖与本地种子 fallback。
- 验证：`pnpm test:core` 49/49、mobile `tsc --noEmit` 干净、`expo-doctor` 18/18、entry.bundle HTTP 200 无解析错误、浏览器端到端（首页→训练→分类筛选→技能详情）全部 PASS，截图存于 `docs/screenshots/`。

### 已知遗留（Phase 2 处理）

- 用户系统（注册/登录/JWT/临时选手）与个人资料页接真实数据：Phase 1 规范包含但当前 profile 为占位页，归入 Phase 2 优先级。
- `web.output: "server"` 下的 React hydration 警告（dev 专用横幅，不影响功能）。
- 评估/比赛/我的 Tab 为 Phase 1 占位，对应核心算法已在 `packages/core` 实现并单测，后续接线。

### 待确认的关键决策（见 README / 报告）

- 后端数据库：本地 PostgreSQL（apt 安装）为主，SQLite 适配兜底。
- 后端框架：Fastify（非 NestJS）。
- 移动端沙箱测试目标：Expo Web。
