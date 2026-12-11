# Phase 1 完成报告

**版本**：0.1.0 · **日期**：2026-12-11 · **状态**：核心链路完成，认证/档案为遗留项

> 后续进展：Phase 2 已补齐注册/登录/JWT 与真实个人档案，详见 [PHASE2_REPORT.md](./PHASE2_REPORT.md)。临时球员与新手规则中心仍未完成；下文保留 Phase 1 当时验收记录。

---

## 1. 概述

Phase 1 目标（来自 [DEVELOPMENT_PLAN.md](./DEVELOPMENT_PLAN.md)）：用户能注册登录、查看个人资料、浏览技术分类与动作详情；App 可在 Web 端运行。

本阶段交付了：

- **Phase 1A** — `packages/core` 纯业务逻辑层（排赛 / 记分 / 排名 / 定级 / 训练推荐 + 共享内容数据），**49/49 单测通过**。
- **Phase 1B** — `apps/mobile`（Expo SDK 58）可在浏览器运行的最小 App（首页 / 训练 / 技能详情，5 Tab 导航），以及 `apps/api`（Fastify）后端与同源 API 路由，贯通「App → 共享数据层」最小链路。

修复了两个 pnpm 严格 node_modules 引发的阻断性问题（bundle 500、图标字体 404），最终 `expo-doctor` 18/18、bundle 200、图标正常渲染、浏览器控制台无网络错误。

---

## 2. 实际测试输出

### 2.1 `pnpm test:core`（49/49 通过）

```
 RUN  v2.1.9  /workspace/packages/core

 ✓ test/tournament/scheduleGeneration.test.ts (23 tests) 250ms
 ✓ test/tournament/scoring.test.ts (10 tests) 11ms
 ✓ test/rating/engine.test.ts (6 tests) 6ms
 ✓ test/training/recommendation.test.ts (5 tests) 18ms
 ✓ test/tournament/standings.test.ts (3 tests) 13ms
 ✓ test/smoke.test.ts (2 tests) 23ms

 Test Files  6 passed (6)
      Tests  49 passed (49)
   Duration  3.49s
```

分布：排赛 23（含 8 人数×场地矩阵 + 10 条硬约束验证）、记分 10、排名 3、定级 6、训练推荐 5、冒烟 2。

### 2.2 类型检查与健康检查

- `packages/core`：`tsc --noEmit` 干净；`tsc` 构建产出 `dist/`。
- `apps/mobile`：`npx tsc --noEmit` 干净（exit 0）。
- `apps/api`：`npx tsc -p tsconfig.json --noEmit` 干净。
- `npx expo-doctor`：**18/18 checks passed. No issues detected!**

---

## 3. 运行时验证证据

### 3.1 Bundle 与资产

- 入口 `entry.bundle`：**HTTP 200**，`UnableToResolveError` 计数 **0**（匹配到的 `Unable to resolve module` 仅为 Metro 运行时错误模板字符串，非真实错误）。
- `@pickleball/core` 已被打包进 bundle（共享数据层生效）。
- `Ionicons.ttf` 字体资产：**HTTP 200**，389 KB TrueType（图标字体正常加载）。

### 3.2 浏览器端到端（全部 PASS）

| 步骤 | 结果 | 证据 |
|---|---|---|
| 首页渲染（等级卡 / 今日建议 / 快速入口 / 底部 5 Tab） | PASS | [01_home.png](./screenshots/01_home.png) |
| 训练页：技能卡片 + 13 个分类筛选 chips | PASS | — |
| 点「发球」chip → 列表筛选为 2 个动作 | PASS | [02_training_filtered.png](./screenshots/02_training_filtered.png) |
| 点技能卡 → 详情页（名称 / 介绍 / 目的 / 等级 / 难度 / 常见错误 / 纠正 / 训练方法） | PASS | [03_skill_detail.png](./screenshots/03_skill_detail.png) |
| 底部 Tab 图标与快速入口图标渲染为 Ionicons 字形（非空方框） | PASS | 01_home.png 可见 |
| 控制台无 `Unhandled Promise rejection: A network error occurred` | PASS | 浏览器 console 确认 |
| 网络面板：`/api/v1/*` 全部 HTTP 200，无字体 404 | PASS | 浏览器 network 确认 |

> 唯一剩余控制台信息为一条 React hydration 警告（`web.output: "server"` 的 SSR 与客户端属性微差，dev 专用横幅，不影响功能）。

### 3.3 API 端点验证（两个表面数据一致，均来自 `@pickleball/core`）

**Fastify 后端（端口 3000，沙箱 shell 内可达）：**

| 端点 | 结果 |
|---|---|
| `GET /api/v1/health` | 200 `{status:"ok",...}` |
| `GET /api/v1/skill-categories` | 200，12 项 |
| `GET /api/v1/skills` | 200，19 项 |
| `GET /api/v1/skills?category=cat_dink` | 200，2 项 |
| `GET /api/v1/skills/sk_serve_deep` | 200，详情 |
| `GET /api/v1/skills/nope` | 404 `{error:{code:"NOT_FOUND"}}` |

**Expo Router 同源 API 路由（端口 8081，浏览器同域可达）：**

| 端点 | 结果 |
|---|---|
| `GET /api/v1/health` | 200 |
| `GET /api/v1/skills` | 200，19 项 |

> 浏览器工具的网络命名空间仅转发 8081，不转发 3000；为此增加了同源 Expo Router API 路由（数据同源），使浏览器端能同域访问 `/api/v1/*`。生产/真机通过 `EXPO_PUBLIC_API_URL` 指向 Fastify 绝对地址。

---

## 4. 验收标准对照（如实）

| Phase 1 验收项（DEVELOPMENT_PLAN） | 状态 | 说明 |
|---|---|---|
| `pnpm install` 可完成 | ✅ 完成 | `.npmrc` 用 `node-linker=hoisted` |
| 后端可启动 | ✅ 完成 | Fastify 监听 3000；端点验证通过 |
| Web 端可运行 App | ✅ 完成 | Expo Web，浏览器渲染正常 |
| 首页 | ✅ 完成 | 等级卡 / 今日建议 / 快速入口 / 分类预览 |
| 浏览技术动作库（分类 + 详情） | ✅ 完成 | 分类筛选 chips + 技能卡片 + 详情页 |
| `pnpm test:core` 通过 | ✅ 完成 | 49/49 |
| 注册 / 登录 | ⚠️ 未完成 | 用户系统（注册/登录/JWT/临时选手）未实现，归入 Phase 2 |
| 查看个人资料（真实数据） | ⚠️ 未完成 | `我的` 为占位页；核心定级算法已就绪，待接线 |
| 新手规则内容基础结构（规则中心 + 2~3 篇规则） | ⚠️ 未完成 | 绿地项目无既有讲解器，预留至后续阶段 |

**结论**：Phase 1 的「可运行 App 壳 + 技术内容浏览 + 核心算法单测」目标达成；认证与档案接线按交接说明归入后续，未在本阶段完成。

---

## 5. 本阶段关键文件清单

### 共享层 `packages/core`（新增数据层）
- `src/data/types.ts`、`src/data/seed.ts`、`src/data/index.ts` — 12 分类 + 19 动作，前后端单一数据源。
- `src/index.ts` — 导出 data 子模块。

### 后端 `apps/api`（全新）
- `package.json`、`tsconfig.json`
- `src/index.ts`（启动）、`src/server.ts`（Fastify 组装，`/api/v1` 前缀）
- `src/routes/health.ts`、`src/routes/skills.ts`（Controller）
- `src/services/skillService.ts`（Service）
- `src/repositories/skillRepository.ts`（Repository 接口 + 内存实现，预留 PG 替换）

### 移动端 `apps/mobile`（新增/修改）
- `app.json` — `web.output: "server"`（启用 API 路由）。
- `src/data/types.ts`、`src/data/seed.ts` — 改为从 `@pickleball/core` 再导出，消除内容漂移。
- `src/services/api.ts` — 默认 `API_BASE` 改为相对 `/api/v1`，保留 `EXPO_PUBLIC_API_URL` 覆盖与种子 fallback。
- `src/app/api/v1/health+api.ts`、`skill-categories+api.ts`、`skills+api.ts`、`skills/[id]+api.ts` — 同源 API 路由。
- `src/app/(tabs)/index.tsx` — 快速入口图标改用 Ionicons（避免无头环境 emoji 缺字）。
- `metro.config.js` — 回归 Expo 默认配置（hoisted 布局下无需 monorepo 覆盖）。
- `package.json` — 新增 `@pickleball/core` workspace 依赖。

### 根配置
- `.npmrc` — `node-linker=hoisted`（修复 bundle 500 与字体 404 的根因）。

---

## 6. 修复的阻断问题（根因与方案）

1. **`@expo/log-box-utils` UnableToResolveError → entry.bundle HTTP 500**
   根因：pnpm 隔离链接器未把传递依赖提升到可解析位置。
   方案：`.npmrc` 设 `node-linker=hoisted`，扁平安装后传递依赖直落 `node_modules`。

2. **`@expo/vector-icons` 字体 404 → 图标空方框 + 控制台 "A network error occurred"**
   根因：pnpm 目录名用 `+` 连接（如 `@expo+vector-icons`），Metro 资产请求把路径作为 `unstable_path` 查询参数，`+` 被 URL 解码为空格，导致 `scandir`/文件查找失败。
   方案：`node-linker=hoisted` 后包为真实目录（路径无 `+`），字体资产返回 200，图标正常渲染。
   （中途尝试 `shamefully-hoist` 与 `unstable_enableSymlinks` 仅部分缓解，最终由 hoisted 彻底解决。）

---

## 7. 如何运行

```bash
# 安装（首次 / 依赖变更后）
pnpm install

# 核心算法测试
pnpm test:core

# 启动后端（端口 3000）
pnpm --filter @pickleball/api dev          # 或 build 后 node dist/index.js

# 启动移动端 Web（端口 8081，同源 API 路由自带）
cd apps/mobile && npx expo start --web --port 8081
# 浏览器打开 http://localhost:8081

# 类型检查 / 健康检查
pnpm --filter @pickleball/core build
cd apps/mobile && npx tsc --noEmit && npx expo-doctor
```

生产/真机让移动端指向 Fastify：`EXPO_PUBLIC_API_URL=http://<host>:3000/api/v1`。

---

## 8. 遗留与 Phase 2 建议

- **用户系统**：注册 / 登录 / JWT / 临时选手 — Phase 2 优先项（Phase 1 规范包含但本期未实现）。
- **个人资料页接真实数据**：`我的` Tab 当前占位；`packages/core` 定级引擎已就绪，待接线。
- **双打规则讲解器**：绿地项目无既有内容，规则中心数据模型与首批规则文待补。
- **hydration 警告**：`web.output: "server"` 的 SSR 属性微差，dev 横幅，不影响功能；可在后续调整渲染策略消除。
- **评估 / 比赛 Tab**：当前占位；对应核心算法（定级、排赛、记分、排名）已在 `packages/core` 实现并单测，后续接线即可。
