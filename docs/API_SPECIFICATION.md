# API 接口规范

> 后端：`apps/api`（Fastify）。基础路径 `/api/v1`。
> 鉴权：注册用户使用 `Authorization: Bearer <jwt>`；临时球员通过邀请加入后获得短期 token。
> 所有写操作客户端需带 `X-Client-Event-Id`（UUID）用于幂等。
> 实时：WebSocket `/ws/tournaments/:id` 推送名单/赛程/比分/排行榜变更。

约定：`uuid`、`created_at`、`updated_at` 默认存在于资源中，下文不重复列出。错误统一返回 `{ error: { code, message } }`。

## 1. 认证 Auth

| 方法 | 路径 | 鉴权 | 说明 |
|---|---|---|---|
| POST | `/auth/register` | 否 | 注册：{ email?, phone?, password, nickname } → { token, user } |
| POST | `/auth/login` | 否 | 登录 → { token, user } |
| POST | `/auth/logout` | 是 | 退出 |
| GET | `/auth/me` | 是 | 当前用户 |
| POST | `/auth/guest` | 否 | 创建临时球员身份（无需注册），返回临时 token + profile |
| POST | `/auth/bind` | 是 | 临时球员绑定正式账号（确认后合并比赛历史） |

## 2. 个人档案 Profiles

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/profiles/me` | 我的档案（含 current_rating、confidence） |
| PATCH | `/profiles/me` | 更新昵称/头像/经验/目标 |
| GET | `/profiles/:id` | 查看他人公开档案（等级、比赛历史概览） |

## 3. 技术动作 Skills（内容管理 + 浏览）

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/skill-categories` | 12 个分类列表 |
| GET | `/skills?category=&level=&q=` | 动作库筛选（分类/等级/关键词） |
| GET | `/skills/:id` | 动作详情（含教学字段、常见错误、关联 drill/test/metrics） |
| GET | `/skills/:id/drills` | 关联训练 |
| GET | `/skills/:id/tests` | 关联测试 |
| POST/PATCH/DELETE | `/skills` | 管理员管理内容（带 content_version） |

## 4. 能力评估 Assessments

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/assessments/me` | 我的评估历史（含历次 overall_rating 对比） |
| POST | `/assessments/self` | 提交自评：[{ skill_id, dimension, score 1-5 }] → 触发 combined 重算 |
| GET/PUT/DELETE | `/assessments/:id` | 评估快照管理 |
| GET | `/assessments/:id/report` | 能力报告：等级、短板、可信度、依据解释 |
| POST | `/assessments/:id/recalculate` | 按快照保存的 rating_version 重算，不覆盖历史 |
| GET | `/tests` | 标准化专项测试目录 |
| POST | `/tests/:testId/results` | 提交专项测试结果 → 进入定级 |
| GET | `/tests/results/me` | 我的专项实测记录 |

定级计算由服务端 `ratingService` 调用 `packages/core/rating`，前端不可直接写等级。

## 5. 训练 Training

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/drills?skill=&level=&needsPartner=&q=` | 训练动作库筛选 |
| GET | `/drills/:id` | Drill 详情（含步骤、成功标准、进阶） |
| GET | `/training/recommendations` | 推荐训练（参数：availableMinutes, hasPartner, hasCourt） |
| GET/POST/PATCH | `/training/plans` | 训练计划 CRUD |
| POST | `/training/plans/generate` | 按短板/时间生成推荐计划 |
| GET/POST/PATCH | `/training/sessions` | 训练记录（开始/暂停/结束/打卡） |
| POST | `/training/sessions/:id/complete` | 结束训练并记录完成次数/成功率/主观感受 |
| GET | `/training/analytics` | 进步分析：能力变化、训练完成情况、成功率趋势、进步最大/待改善项 |

## 6. 比赛 Tournaments

### 6.1 比赛管理
| 方法 | 路径 | 说明 |
|---|---|---|
| GET/POST | `/tournaments` | 列表 / 创建比赛（含全部可配置规则） |
| GET/PATCH/DELETE | `/tournaments/:id` | 详情 / 更新 / 取消（组织者） |
| POST | `/tournaments/:id/start` | 开始比赛 → 生成第 1 轮赛程 |
| POST | `/tournaments/:id/complete` | 结束比赛 → 生成最终报告 |

### 6.2 邀请与加入
| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/tournaments/:id/invite` | 获取邀请二维码数据/链接/邀请码（组织者） |
| POST | `/tournaments/:id/invite/revoke` | 撤销邀请 |
| POST | `/tournaments/join` | 通过 `token` 或 `code` 加入（支持现有账号 / 临时昵称） |
| DELETE | `/tournaments/:id/participants/me` | 退出比赛 |
| GET | `/tournaments/:id/participants` | 参赛名单 |
| PATCH | `/tournaments/:id/participants/:pid` | 组织者审核/暂停/恢复（写审计日志） |

### 6.3 赛程与排赛
| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/tournaments/:id/rounds` | 所有轮次 |
| GET | `/tournaments/:id/matches?round=` | 某轮所有球场比赛 |
| GET | `/tournaments/:id/matches/mine` | 我的比赛安排与轮空 |
| POST | `/tournaments/:id/rounds/:rid/regenerate` | 重新生成未开始轮次（保留已完成比赛；记录 schedule_generations） |
| GET | `/tournaments/:id/history/partners` | 搭档历史 |
| GET | `/tournaments/:id/history/opponents` | 对手历史 |

排赛由服务端 `scheduleGenerationService` 调用 `packages/core/tournament/scheduleGeneration`，前端不计算。

### 6.4 记分与结果
| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/matches/:id` | 比赛详情 + 实时比分 |
| POST | `/matches/:id/start` | 开始 |
| POST | `/matches/:id/score` | 加分：{ team: a\|b, clientEventId } → 追加 score_event，自动判胜负 |
| POST | `/matches/:id/undo` | 撤销上一分（append-only，写 undo_of，不删历史） |
| POST | `/matches/:id/end` | 结束比赛 → 触发确认/争议标记 |
| POST | `/matches/:id/confirm` | 确认赛果 → 触发重算排名 |
| POST | `/matches/:id/dispute` | 标记争议（组织者裁决） |
| GET | `/matches/:id/events` | 记分事件流（含撤销记录） |

### 6.5 排名与报告
| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/tournaments/:id/standings` | 实时个人排行榜 |
| GET | `/tournaments/:id/standings/snapshots` | 历史快照 |
| POST | `/tournaments/:id/standings/recalculate` | 从已确认比赛重算（管理员/组织者） |
| GET | `/tournaments/:id/report` | 比赛结束报告：最终排名、个人成绩、赛程、搭档/对手历史、个人表现摘要 |

## 7. 实时 WebSocket

连接：`/ws/tournaments/:id`（携带 token）。服务端推送事件：

- `participant:updated` — 名单变更
- `round:generated` — 赛程生成/重排
- `match:score` — 比分更新
- `standings:updated` — 排行榜更新
- `match:confirmed` — 赛果确认

移动端订阅后刷新对应页面；离线期间变更在重连后通过 REST 拉取补齐。

## 8. 权限与错误码

权限在 service 层校验，典型错误：
- `401 UNAUTHORIZED` / `403 FORBIDDEN`（非组织者操作比赛、非授权记分员记分）
- `404 NOT_FOUND`
- `409 CONFLICT`（重复加入、clientEventId 冲突、比赛已结束）
- `422 VALIDATION_ERROR`

关键比赛操作写 `tournament_audit_logs`。
