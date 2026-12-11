# 数据库设计

> 主数据库：**PostgreSQL**（生产）。本地开发/测试可使用 **SQLite**（通过 Repository 适配层，SQL 保持可移植）。
> 所有主键使用 UUID；重要表均含 `created_at` / `updated_at`；评分规则、测试标准、比赛计分规则保留版本。

## 1. ER 图（Mermaid）

```mermaid
erDiagram
    users ||--o| player_profiles : "has"
    player_profiles ||--o{ player_skill_assessments : "has"
    player_skill_assessments ||--o{ player_skill_scores : "has"
    skills }o--|| skill_categories : "belongs_to"
    skills ||--o{ skill_metrics : "has"
    skills ||--o{ skill_common_errors : "has"
    skills ||--o{ training_drills : "has"
    training_drills ||--o{ drill_steps : "has"
    skills ||--o{ skill_tests : "has"
    skill_tests ||--o{ test_results : "has"
    player_profiles ||--o{ test_results : "yields"
    player_profiles ||--o{ training_plans : "owns"
    training_plans ||--o{ training_plan_items : "contains"
    player_profiles ||--o{ training_sessions : "logs"
    training_sessions ||--o{ training_session_results : "has"
    player_profiles ||--o{ recommendations : "receives"

    player_profiles ||--o{ tournaments : "organizes"
    tournaments ||--o{ tournament_participants : "has"
    tournament_participants }o--|| player_profiles : "is"
    tournaments ||--o{ tournament_courts : "has"
    tournaments ||--o{ tournament_invites : "has"
    tournaments ||--o{ tournament_staff : "has"
    tournaments ||--o{ tournament_rounds : "has"
    tournament_rounds ||--o{ matches : "schedules"
    tournament_rounds ||--o{ round_byes : "has"
    matches ||--o{ match_players : "has"
    matches ||--o{ score_events : "emits"
    matches ||--o{ match_confirmations : "has"
    matches ||--o{ match_skill_events : "has"
    tournaments ||--o{ tournament_standings : "computes"
    tournaments ||--o{ standings_snapshots : "snapshots"
    tournaments ||--o{ schedule_generations : "audits"
    tournaments ||--o{ partner_history : "records"
    tournaments ||--o{ opponent_history : "records"
    tournaments ||--o{ tournament_audit_logs : "audits"
```

## 2. 表清单与字段

### 2.1 用户与个人档案

**users** — 注册用户
| 字段 | 类型 | 说明 |
|---|---|---|
| id | uuid PK | |
| email | varchar unique | 可空（支持手机号） |
| phone | varchar unique | 可空 |
| password_hash | varchar | |
| nickname | varchar | |
| avatar_url | text | |
| status | enum(active/banned) | |
| last_login_at | timestamptz | |
| created_at / updated_at | timestamptz | |

**player_profiles** — 球员档案（注册用户与临时球员共用）
| 字段 | 类型 | 说明 |
|---|---|---|
| id | uuid PK | |
| user_id | uuid FK users nullable | 临时球员为 NULL |
| display_name | varchar | |
| avatar_url | text | |
| experience_years | numeric | 打球经验 |
| training_goal | text | 训练目标 |
| is_temporary | boolean | 是否临时球员 |
| bound_user_id | uuid FK users nullable | 临时球员未来绑定的正式账号 |
| current_rating | numeric | 系统推算参考等级（冗余，可重算） |
| current_rating_confidence | numeric | 可信度 0~1 |
| created_at / updated_at | | |

**player_skill_assessments** — 一次能力评估快照
| 字段 | 类型 | 说明 |
|---|---|---|
| id | uuid PK | |
| profile_id | uuid FK | |
| assessment_type | enum(self/test/match/combined) | |
| overall_rating | numeric | 推算等级 |
| rating_version | varchar | 定级算法版本 |
| confidence | numeric 0~1 | |
| data | jsonb | 原始汇总数据 |
| created_at | | |

**player_skill_scores** — 评估中的单项技术得分
| 字段 | 类型 | 说明 |
|---|---|---|
| id | uuid PK | |
| assessment_id | uuid FK | |
| skill_id | uuid FK skills | |
| dimension | enum(mastery/stability/practice) | 动作掌握/训练稳定性/实战应用 |
| score | numeric 1~5 | |
| weight | numeric | 动态归一化权重 |
| confidence | numeric 0~1 | 数据可信度 |
| source | enum(self/test/match) | |
| created_at | | |

### 2.2 技术动作与教学内容

**skill_categories** — 12 个技术分类
| 字段 | 说明 |
|---|---|
| id, code (serve/return/.../doubles_tactics), name_zh, name_en, sort_order, description, created_at, updated_at | |

**skills** — 技术动作（约 80~100 个）
| 字段 | 说明 |
|---|---|
| id, category_id FK, code, name_zh, name_en | |
| intro, purpose | 动作介绍 / 技术目的 |
| prep, backswing, contact, contact_point, face_control, follow_through, body_engagement, footwork | 技术动作详解 |
| common_errors_summary, correction_summary | 常见错误 / 纠正（详见 skill_common_errors） |
| media_url | 示范图/视频（第一阶段允许占位，不伪造） |
| training_methods, eval_metrics, test_standards | 专项训练 / 评估指标 / 实测标准 |
| applicable_levels | varchar[] 如 {2.5,3.0,3.5} |
| progression | 进阶条件 |
| content_version, source | 版本与来源 |
| status | enum(active/draft) |
| created_at, updated_at | |

**skill_content** — 版本化富内容扩展（可选，用于媒体/修订历史）
| id, skill_id FK, field_key, content, media_url, version, created_at | |

**skill_metrics** — 技术评估指标
| id, skill_id FK, name, description, unit, target_by_level jsonb, created_at | |

**skill_common_errors** — 常见错误
| id, skill_id FK, error, correction, sort_order, created_at | |

**training_drills** — 训练 Drill
| id, skill_id FK, name_zh, name_en, purpose, applicable_levels varchar[], duration_min, equipment, needs_partner boolean, difficulty, repetitions, success_criteria, common_errors, progression, status, created_at, updated_at | |

**drill_steps** — 训练步骤
| id, drill_id FK, sort_order, instruction, duration_min, repetitions | |

**skill_tests** — 标准化专项测试
| id, skill_id FK, name, description, metrics jsonb, instructions, difficulty, version, created_at | |

**test_results** — 测试结果
| id, test_id FK, profile_id FK, attempts, successes, success_rate, raw_data jsonb, tester, environment, version, tested_at, created_at | |

### 2.3 训练系统

**training_plans**
| id, profile_id FK, name, type enum(daily/weekly/custom/recommended), start_date, end_date, status, source, created_at, updated_at | |

**training_plan_items**
| id, plan_id FK, drill_id FK, skill_id FK, scheduled_date, sort_order, target_reps, target_duration_min, status, created_at | |

**training_sessions** — 一次训练执行/打卡
| id, profile_id FK, plan_item_id FK nullable, drill_id FK, started_at, ended_at, status enum(active/paused/completed), completed_reps, successful_reps, completion_rate, subjective_rating, notes, created_at | |

**training_session_results**
| id, session_id FK, skill_id FK, metric, value, created_at | |

**recommendations**
| id, profile_id FK, type enum(skill/drill/test/plan), target_id, reason, rule_key, payload jsonb, priority, expires_at, created_at | |

### 2.4 比赛系统

**tournaments**
| 字段 | 说明 |
|---|---|
| id, organizer_profile_id FK | |
| name, location, start_at, end_at | |
| max_participants, courts_count, format enum(rotating_doubles) | |
| target_score, win_margin, max_score_cap nullable | 每局目标分 / 获胜分差 / 最高分限制 |
| win_points, draw_points, loss_points | 默认 3 / 1 / 0 |
| point_diff_rule enum(enabled/disabled) | 净胜分计算 |
| balance_levels boolean | 是否启用水平平衡 |
| estimated_rounds, estimated_duration_min | |
| scoring_rule_version varchar | 积分规则版本 |
| status enum(draft/active/completed/cancelled) | |
| created_at, updated_at | |

**tournament_participants**
| id, tournament_id FK, profile_id FK, joined_at, status enum(active/withdrew/paused), is_bye boolean, seed_rating numeric, created_at |
唯一约束：(tournament_id, profile_id) |

**tournament_courts**
| id, tournament_id FK, name, sort_order, status | |

**tournament_invites**
| id, tournament_id FK, token varchar unique, code, link, status enum(active/revoked/expired), max_uses, used_count, expires_at, created_at |

**tournament_staff**
| id, tournament_id FK, profile_id FK, role enum(organizer/scorer/referee), created_at |

**tournament_rounds**
| id, tournament_id FK, round_number, status enum(scheduled/in_progress/completed), schedule_generation_id FK, started_at, ended_at, created_at |

**matches**
| id, tournament_id FK, round_id FK, court_id FK, status enum(scheduled/in_progress/completed/confirmed/disputed), score_a, score_b, winner enum(a/b/draw nullable), started_at, ended_at, created_at, updated_at |

**match_players**
| id, match_id FK, profile_id FK, team enum(a/b), created_at |
唯一约束：(match_id, profile_id) 保证一场比赛四人不同 |

**round_byes**
| id, round_id FK, profile_id FK, reason, created_at | |

**score_events** — append-only，撤销不删除
| id, match_id FK, team enum(a/b), point_number, score_a_after, score_b_after, undo_of uuid FK nullable, operator_profile_id FK, client_event_id uuid unique, source enum(local/server), created_at |

**match_confirmations**
| id, match_id FK, confirmed_by_profile_id FK, status enum(confirmed/disputed), note, created_at |

**tournament_standings** — 可由已确认比赛重算
| id, tournament_id FK, profile_id FK, played, wins, losses, draws, points_for, points_against, point_diff, win_rate, score, rank, snapshot_id FK, computed_at |
唯一约束：(tournament_id, profile_id) |

**standings_snapshots**
| id, tournament_id FK, version int, computed_at, rule_version, data jsonb |

**schedule_generations** — 每次排赛留痕
| id, tournament_id FK, round_id FK nullable, seed int, algorithm_version, cost numeric, params jsonb, generated_by, created_at |

**partner_history / opponent_history**
| id, tournament_id FK, profile_id FK, other_profile_id FK, match_id FK, round_id FK, created_at |

**match_skill_events** — Phase 5 比赛-训练联动预留
| id, match_id FK, profile_id FK, skill_id FK, event_type, result enum(success/fail), note, created_at |

**tournament_audit_logs**
| id, tournament_id FK, actor_profile_id FK, action, entity_type, entity_id, before jsonb, after jsonb, created_at |

## 3. 索引与约束要点

- 所有外键建索引。
- 高频查询索引：`tournament_participants(tournament_id, status)`、`matches(round_id)`、`matches(tournament_id, status)`、`score_events(match_id, created_at)`、`player_skill_scores(assessment_id, skill_id)`、`training_sessions(profile_id, started_at desc)`。
- 唯一约束：`users(email)`, `users(phone)`, `tournament_invites(token)`, `score_events(client_event_id)`, `match_players(match_id, profile_id)`, `tournament_participants(tournament_id, profile_id)`, `tournament_standings(tournament_id, profile_id)`。
- 重要写操作（记分确认、赛程重排、参赛者状态变更、积分规则变更）使用数据库事务，并写 `tournament_audit_logs`。

## 4. 排名可重算性

`tournament_standings` 不依赖前端写入。计算流程（服务端 `standingsService` → 调 `packages/core`）：

1. 取该比赛所有 `status = confirmed` 的 `matches` 及其 `match_players`。
2. 按 `scoring_rule_version` 对应的规则（胜/平/负积分、净胜分）聚合到个人。
3. 排序：积分 → 净胜分 → 总得分 → 胜场数。
4. 写入 `standings_snapshots`（版本化）并刷新 `tournament_standings`。
5. 任何时候可由同一输入重算，结果一致。

## 5. 迁移机制

使用 Drizzle migrations：
- `apps/api/src/db/schema.ts` 定义 schema。
- `apps/api/src/db/migrations/` 存放生成的 SQL。
- 启动时自动应用未执行迁移；本地 SQLite 模式使用同一套 schema（Drizzle 方言适配）。
