# Pickleball Training & Match App

> 匹克球训练与比赛移动端应用 —— 以专业训练和能力成长为核心，结合朋友间轮换搭档循环赛、扫码加入比赛和实时记分。

项目代号：`pickleball-app`
产品语言：简体中文为主，技术动作保留英文术语。
商业模式：免费使用。

---

## 一、项目简介

本应用解决匹克球爱好者的核心痛点：

1. 不知道自己当前技术水平 → **系统推算参考等级**
2. 不知道优先练什么 → **技术短板分析 + 个性化训练推荐**
3. 缺少系统化训练计划和记录 → **训练中心（计划/执行/打卡/分析）**
4. 朋友间组织比赛不方便 → **扫码加入比赛**
5. 多人循环赛排赛繁琐 → **自动轮换搭档算法**
6. 赛后无法转化为训练建议 → **比赛 ↔ 训练联动**

形成持续成长闭环：
> 能力评估 → 短板分析 → 个性化训练 → 朋友比赛 → 表现记录 → 训练建议更新 → 重新评估

---

## 二、技术栈速览

| 层 | 选型 | 说明 |
|---|---|---|
| 移动端 | React Native + Expo (TypeScript) + Expo Router | iOS / Android / Web（react-native-web，用于沙箱内可测试） |
| 后端 | Node.js + Fastify + TypeScript | 轻量、可测试；业务逻辑在独立服务层 |
| 业务核心 | `packages/core`（纯 TypeScript，零依赖框架） | 排赛算法、定级算法、记分、积分排名、训练推荐 —— 可独立单测 |
| 数据库 | PostgreSQL（生产主库）；本地开发提供 SQLite 适配 | 通过 Repository 抽象层解耦，可切换 |
| ORM | Drizzle ORM | 类型安全，支持 Postgres / SQLite |
| 实时 | WebSocket（Fastify）/ SSE | 名单、赛程、比分、排行榜实时推送 |
| 认证 | JWT（后端）+ 邮箱/密码；临时球员无需注册 | |
| 离线 | 移动端本地队列（expo-sqlite / 持久化）+ 幂等同步 | |
| 测试 | Vitest（单元/算法） + Supertest（API） + 浏览器（Web UI） | |
| Monorepo | pnpm workspaces | |

详见 [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md)。

---

## 三、目录结构

```
/workspace
├── apps/
│   ├── api/                  # 后端服务（Fastify）
│   └── mobile/               # 移动端 App（Expo RN）
├── packages/
│   └── core/                 # 纯业务逻辑 + 领域模型（共享，可单测）
├── docs/                     # 项目文档
├── pnpm-workspace.yaml
├── package.json
└── tsconfig.base.json
```

`packages/core` 是最关键的可测试资产：所有排赛、定级、记分、排名、推荐算法都是纯函数，先在这里写好并跑通单元测试，再被 API 和移动端复用。

---

## 四、快速开始（开发环境）

> Phase 0 阶段：项目骨架与文档已建立。Phase 1 起可执行以下命令。

```bash
# 安装依赖
pnpm install

# 运行核心算法单元测试（排赛 / 定级 / 记分 / 排名）
pnpm test:core

# 启动后端（默认 http://localhost:3000）
pnpm dev:api

# 启动移动端（Web 目标，便于在浏览器中测试）
pnpm dev:mobile:web

# 或启动 Expo dev server（用 Expo Go 扫码在真机运行）
pnpm dev:mobile
```

数据库：默认尝试连接本地 PostgreSQL；若无 PostgreSQL，后端会以 SQLite 内存/文件模式启动（仅用于本地开发与测试），并在启动日志中明确提示。生产部署必须使用 PostgreSQL。

---

## 五、文档索引

| 文档 | 内容 |
|---|---|
| [docs/PRODUCT_REQUIREMENTS.md](./docs/PRODUCT_REQUIREMENTS.md) | 产品需求总览 |
| [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) | 系统架构 |
| [docs/DATABASE_SCHEMA.md](./docs/DATABASE_SCHEMA.md) | 数据库结构与 ER 图 |
| [docs/API_SPECIFICATION.md](./docs/API_SPECIFICATION.md) | API 接口规范 |
| [docs/TOURNAMENT_ALGORITHM.md](./docs/TOURNAMENT_ALGORITHM.md) | 循环赛轮换搭档算法 |
| [docs/RATING_ALGORITHM.md](./docs/RATING_ALGORITHM.md) | 能力定级算法 |
| [docs/TRAINING_RECOMMENDATION.md](./docs/TRAINING_RECOMMENDATION.md) | 训练推荐算法 |
| [docs/DEVELOPMENT_PLAN.md](./docs/DEVELOPMENT_PLAN.md) | 开发路线图与任务清单 |
| [docs/TEST_PLAN.md](./docs/TEST_PLAN.md) | 测试方案 |
| [docs/CHANGELOG.md](./docs/CHANGELOG.md) | 版本变更记录 |

---

## 六、开发阶段

- **Phase 0** 项目检查与技术方案 ✅（当前）
- **Phase 1** 基础 App（用户/档案/首页/导航/技术动作库）
- **Phase 2** 能力评估系统
- **Phase 3** 训练中心
- **Phase 4** 比赛系统 MVP
- **Phase 5** 比赛与训练联动
- **Phase 6** 后续扩展（预留接口）

详见 [docs/DEVELOPMENT_PLAN.md](./docs/DEVELOPMENT_PLAN.md)。每个阶段完成后都会运行测试并给出实际运行结果，未经测试不宣布完成。

---

## 七、重要声明

App 展示的匹克球等级为**系统推算的参考评级**，根据自评、专项实测和比赛表现推算，仅供参考：

> 该等级由系统根据自评、专项实测和比赛表现推算，仅供参考，不代表 USA Pickleball 官方认证评级，也不代表 DUPR 评级。
