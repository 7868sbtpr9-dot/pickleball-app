# Phase 2 完成报告

**版本**：0.2.0 · **日期**：2026-12-11 · **状态**：能力评估验收通过

---

## 1. 本阶段交付

- 用户注册、登录、退出、JWT 会话校验与真实个人档案编辑，补齐 Phase 1 遗留的认证/档案链路。
- 8 个基础关键动作的完整自评：掌握、稳定、实战三个维度，共 24 项 1~5 分输入。
- 8 个标准化专项测试，记录尝试数、成功数、成功率、测试者、环境、测试日期与标准版本。
- 服务端调用 `@pickleball/core` 定级：动态来源权重、关键动作门槛、短板封顶、可信度与解释；前端不能直接写等级。
- 能力报告、下一等级短板、已达标关键动作、历史快照对比、按保存版本重新核算。
- SQLite 本地持久化：用户、档案、会话、评级配置、评估快照、单项得分、专项测试和测试结果。
- Expo Web 通过同源 API 路由代理到 Fastify，浏览器不直接依赖 3000 端口转发。
- 首页与“我的”移除静态 3.0 演示数据，显示当前账号真实等级、状态和短板。

## 2. 可追溯与幂等设计

- 每次自评或实测都会生成独立 `combined` 快照，不覆盖历史。
- 快照保存 UUID、原始输入、来源、可信度、样本量、`rating_version`、触发类型与时间戳。
- `rating-v1` 配置保存在 `rating_configs`；重算历史时按快照版本读取配置，未知版本不会静默换用新算法。
- 自评和测试写入使用事务及 `X-Client-Event-Id` 唯一约束；重复事件返回原结果，不重复新增历史。
- 测试结果保存后生成新评估快照，并回写档案当前等级；旧测试和旧快照仍保留。

## 3. 实际测试结果

### 3.1 工作区测试

`pnpm test` 实际通过：

- `packages/core`：**53/53**，7 个测试文件。
  - 新增版本化配置 4 项：同版本重算一致、未知版本失败、八项三分不虚高、关键动作测试覆盖。
  - 原有排赛、记分、排名、定级和推荐测试全部保持通过。
- `apps/api`：**5/5** 接口集成测试。
  1. 测试目录、注册、档案、登录、退出及会话失效。
  2. 完整自评、可解释快照与幂等。
  3. 专项实测参与定级、短板、历史和测试记录。
  4. 跨用户隔离、版本重算和非法输入。
  5. SQLite 服务重启后会话与历史仍存在。

### 3.2 静态检查与构建

- `pnpm typecheck`：Core / API / Mobile 全部通过。
- `pnpm lint`：Expo ESLint 通过，无警告或错误。
- Core `tsc` 构建、API `tsc` 构建：通过。
- `npx expo-doctor`：**18/18 checks passed**。

### 3.3 运行时与真实浏览器端到端

运行状态：`http://localhost:8081/`、`http://localhost:3000/api/v1/health`、`http://localhost:8081/api/v1/tests` 均返回 **HTTP 200**。

真实 UI 流程一：注册/登录 → 用户自评 → 能力报告，**PASS**。

- 注册 POST 201、登录 POST 200，token 持久化。
- 提交 8 动作 × 3 维度共 24 项默认值。
- 报告返回等级 **3.0**、可信度 **61%**、`rating-v1`、短板、关键动作与解释。
- 证据：[04_phase2_report.jpg](./screenshots/04_phase2_report.jpg)。

真实 UI 流程二：专项实测 → 重新定级 → 历史对比 → 真实档案，**PASS**。

- 深区发球测试记录 10 次尝试、8 次成功。
- 保存后等级 **3.0**，可信度从 **61% → 63%**。
- 历史页保留自评与实测两条独立快照，显示等级和可信度对比。
- “我的”显示真实账号、参考等级 3.0 与“实测加权”，不再显示占位文案。
- 证据：[05_phase2_profile.jpg](./screenshots/05_phase2_profile.jpg)。

## 4. Phase 2 验收对照

| 验收项 | 状态 | 证据 |
|---|---|---|
| 提交完整自评 | ✅ | 24 项服务端校验；真实 UI 提交成功 |
| 提交若干标准化测试结果 | ✅ | 8 个测试定义；尝试/成功/环境/版本持久化 |
| 返回 2.0~5.5+ 参考等级 | ✅ | 服务端 `computeRating`；前端无等级写入口 |
| 返回短板、可信度与解释 | ✅ | 报告 API + 真实页面验证 |
| 历史可对比 | ✅ | 独立快照、等级差与可信度变化 |
| 定级关键路径单测 | ✅ | Core 53/53，API 5/5 |
| 权重/门槛可配置且带版本 | ✅ | `rating-v1` + SQLite 配置表 + 版本重算 |
| 本地数据持久化 | ✅ | SQLite 重启集成测试通过 |

## 5. 关键接口

- `POST /auth/register`、`POST /auth/login`、`POST /auth/logout`、`GET /auth/me`
- `GET/PATCH /profiles/me`
- `POST /assessments/self`
- `GET /assessments/me`
- `GET /assessments/:id/report`
- `POST /assessments/:id/recalculate`
- `GET /tests`
- `POST /tests/:testId/results`
- `GET /tests/results/me`

## 6. 范围边界与后续

- 本地数据库使用 Node `node:sqlite`，当前运行时有 ExperimentalWarning；PostgreSQL 生产适配仍待后续落地，Repository 边界已保留。
- 比赛表现来源 `match` 按计划由 Phase 5 接入，本阶段未伪造比赛数据。
- 临时球员、扫码加入与绑定仍在 Phase 4；新手规则中心仍是 Phase 1 内容遗留，不纳入本次“能力评估验收通过”的声明。
- `web.output: "server"` 的 React hydration 开发警告仍存在，未影响已验证流程；不作为本阶段功能阻断。
- 下一阶段按路线图为 Phase 3：训练推荐、计划、执行打卡与训练分析。

## 7. 运行方式

```bash
pnpm install
pnpm --filter @pickleball/core build
pnpm dev:api
pnpm dev:mobile:web
```

浏览器打开 `http://localhost:8081`。生产环境必须设置强随机 `JWT_SECRET`；真机通过 `EXPO_PUBLIC_API_URL` 指向 Fastify，Expo 同源代理可用 `FASTIFY_API_ORIGIN` 配置上游地址。
