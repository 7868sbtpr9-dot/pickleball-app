import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { RATING_CONFIG_V1, SKILL_TESTS, TRAINING_DRILLS } from "@pickleball/core";

export function createDatabase(location: string): DatabaseSync {
  const filename = location === ":memory:" ? location : resolve(location);
  if (filename !== ":memory:") mkdirSync(dirname(filename), { recursive: true });

  const db = new DatabaseSync(filename);
  db.exec("PRAGMA foreign_keys = ON;");
  if (filename !== ":memory:") db.exec("PRAGMA journal_mode = WAL;");
  migrate(db);
  seed(db);
  return db;
}

function migrate(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      nickname TEXT NOT NULL,
      last_login_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS player_profiles (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL UNIQUE REFERENCES users(id),
      display_name TEXT NOT NULL,
      avatar_url TEXT,
      experience_years REAL NOT NULL DEFAULT 0,
      training_goal TEXT NOT NULL DEFAULT '',
      is_temporary INTEGER NOT NULL DEFAULT 0,
      current_rating REAL,
      current_rating_confidence REAL NOT NULL DEFAULT 0,
      current_rating_status TEXT,
      current_assessment_id TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS auth_sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id),
      expires_at TEXT NOT NULL,
      revoked_at TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS rating_configs (
      version TEXT PRIMARY KEY,
      config_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS skill_tests (
      id TEXT PRIMARY KEY,
      skill_id TEXT NOT NULL,
      name_zh TEXT NOT NULL,
      name_en TEXT NOT NULL,
      instructions TEXT NOT NULL,
      recommended_attempts INTEGER NOT NULL,
      difficulty INTEGER NOT NULL,
      version TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS player_skill_assessments (
      id TEXT PRIMARY KEY,
      profile_id TEXT NOT NULL REFERENCES player_profiles(id),
      assessment_type TEXT NOT NULL,
      trigger_type TEXT NOT NULL,
      overall_rating REAL NOT NULL,
      rating_version TEXT NOT NULL REFERENCES rating_configs(version),
      confidence REAL NOT NULL,
      status TEXT NOT NULL,
      result_json TEXT NOT NULL,
      data_json TEXT NOT NULL,
      client_event_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      UNIQUE(profile_id, client_event_id)
    );

    CREATE TABLE IF NOT EXISTS player_skill_scores (
      id TEXT PRIMARY KEY,
      assessment_id TEXT NOT NULL REFERENCES player_skill_assessments(id),
      skill_id TEXT NOT NULL,
      dimension TEXT NOT NULL,
      score REAL NOT NULL,
      weight REAL NOT NULL,
      confidence REAL NOT NULL,
      source TEXT NOT NULL,
      sample_size INTEGER,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS test_results (
      id TEXT PRIMARY KEY,
      test_id TEXT NOT NULL REFERENCES skill_tests(id),
      profile_id TEXT NOT NULL REFERENCES player_profiles(id),
      assessment_id TEXT,
      attempts INTEGER NOT NULL,
      successes INTEGER NOT NULL,
      success_rate REAL NOT NULL,
      raw_data TEXT NOT NULL,
      tester TEXT NOT NULL,
      environment TEXT NOT NULL,
      version TEXT NOT NULL,
      tested_at TEXT NOT NULL,
      client_event_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      UNIQUE(profile_id, client_event_id)
    );

    CREATE TABLE IF NOT EXISTS peer_assessments (
      id TEXT PRIMARY KEY,
      assessor_profile_id TEXT NOT NULL REFERENCES player_profiles(id),
      subject_name TEXT NOT NULL,
      subject_note TEXT NOT NULL DEFAULT '',
      match_type TEXT NOT NULL,
      partner_name TEXT NOT NULL DEFAULT '',
      opponent_names TEXT NOT NULL DEFAULT '',
      score_for INTEGER,
      score_against INTEGER,
      played_at TEXT NOT NULL,
      overall_rating REAL NOT NULL,
      confidence REAL NOT NULL,
      status TEXT NOT NULL,
      rating_version TEXT NOT NULL,
      inputs_json TEXT NOT NULL,
      result_json TEXT NOT NULL,
      client_event_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      UNIQUE(assessor_profile_id, client_event_id)
    );

    CREATE TABLE IF NOT EXISTS training_drills (
      id TEXT PRIMARY KEY,
      skill_id TEXT NOT NULL,
      name_zh TEXT NOT NULL,
      name_en TEXT NOT NULL,
      purpose TEXT NOT NULL,
      applicable_levels_json TEXT NOT NULL,
      duration_min INTEGER NOT NULL,
      equipment TEXT NOT NULL,
      needs_partner INTEGER NOT NULL,
      needs_court INTEGER NOT NULL,
      difficulty INTEGER NOT NULL,
      repetitions INTEGER NOT NULL,
      success_criteria TEXT NOT NULL,
      common_errors_json TEXT NOT NULL,
      progression TEXT,
      goal_keywords_json TEXT NOT NULL,
      status TEXT NOT NULL,
      version TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS drill_steps (
      id TEXT PRIMARY KEY,
      drill_id TEXT NOT NULL REFERENCES training_drills(id),
      sort_order INTEGER NOT NULL,
      instruction TEXT NOT NULL,
      duration_min INTEGER NOT NULL,
      repetitions INTEGER,
      UNIQUE(drill_id, sort_order)
    );

    CREATE TABLE IF NOT EXISTS training_plans (
      id TEXT PRIMARY KEY,
      profile_id TEXT NOT NULL REFERENCES player_profiles(id),
      name TEXT NOT NULL,
      type TEXT NOT NULL,
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      status TEXT NOT NULL,
      source_assessment_id TEXT REFERENCES player_skill_assessments(id),
      available_minutes INTEGER NOT NULL,
      has_partner INTEGER NOT NULL,
      has_court INTEGER NOT NULL,
      client_event_id TEXT NOT NULL,
      version INTEGER NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE(profile_id, client_event_id)
    );

    CREATE TABLE IF NOT EXISTS training_plan_items (
      id TEXT PRIMARY KEY,
      plan_id TEXT NOT NULL REFERENCES training_plans(id),
      drill_id TEXT NOT NULL REFERENCES training_drills(id),
      skill_id TEXT NOT NULL,
      scheduled_date TEXT NOT NULL,
      sort_order INTEGER NOT NULL,
      target_reps INTEGER NOT NULL,
      target_duration_min INTEGER NOT NULL,
      recommendation_reason TEXT NOT NULL,
      status TEXT NOT NULL,
      created_at TEXT NOT NULL,
      UNIQUE(plan_id, scheduled_date, sort_order)
    );

    CREATE TABLE IF NOT EXISTS training_sessions (
      id TEXT PRIMARY KEY,
      profile_id TEXT NOT NULL REFERENCES player_profiles(id),
      plan_item_id TEXT REFERENCES training_plan_items(id),
      drill_id TEXT NOT NULL REFERENCES training_drills(id),
      skill_id TEXT NOT NULL,
      started_at TEXT NOT NULL,
      ended_at TEXT,
      status TEXT NOT NULL,
      completed_reps INTEGER NOT NULL DEFAULT 0,
      successful_reps INTEGER NOT NULL DEFAULT 0,
      completion_rate REAL,
      subjective_rating INTEGER,
      notes TEXT NOT NULL DEFAULT '',
      duration_seconds INTEGER NOT NULL DEFAULT 0,
      paused_at TEXT,
      paused_seconds INTEGER NOT NULL DEFAULT 0,
      client_event_id TEXT NOT NULL,
      version INTEGER NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE(profile_id, client_event_id)
    );

    CREATE TABLE IF NOT EXISTS training_session_results (
      id TEXT PRIMARY KEY,
      session_id TEXT NOT NULL REFERENCES training_sessions(id),
      skill_id TEXT NOT NULL,
      metric TEXT NOT NULL,
      value REAL NOT NULL,
      created_at TEXT NOT NULL,
      UNIQUE(session_id, metric)
    );

    CREATE TABLE IF NOT EXISTS training_session_events (
      id TEXT PRIMARY KEY,
      session_id TEXT NOT NULL REFERENCES training_sessions(id),
      profile_id TEXT NOT NULL REFERENCES player_profiles(id),
      action TEXT NOT NULL,
      from_status TEXT,
      to_status TEXT NOT NULL,
      payload_json TEXT NOT NULL,
      client_event_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      UNIQUE(session_id, client_event_id)
    );

    CREATE TABLE IF NOT EXISTS recommendations (
      id TEXT PRIMARY KEY,
      profile_id TEXT NOT NULL REFERENCES player_profiles(id),
      plan_id TEXT REFERENCES training_plans(id),
      type TEXT NOT NULL,
      target_id TEXT NOT NULL,
      reason TEXT NOT NULL,
      rule_key TEXT NOT NULL,
      payload_json TEXT NOT NULL,
      priority INTEGER NOT NULL,
      score REAL NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS tournaments (
      id TEXT PRIMARY KEY,
      organizer_profile_id TEXT NOT NULL REFERENCES player_profiles(id),
      name TEXT NOT NULL,
      location TEXT NOT NULL DEFAULT '',
      start_at TEXT,
      end_at TEXT,
      max_participants INTEGER NOT NULL DEFAULT 32,
      courts_count INTEGER NOT NULL DEFAULT 1,
      format TEXT NOT NULL DEFAULT 'rotating_doubles',
      target_score INTEGER NOT NULL DEFAULT 11,
      win_margin INTEGER NOT NULL DEFAULT 2,
      max_score_cap INTEGER,
      win_points INTEGER NOT NULL DEFAULT 3,
      draw_points INTEGER NOT NULL DEFAULT 1,
      loss_points INTEGER NOT NULL DEFAULT 0,
      point_diff_rule TEXT NOT NULL DEFAULT 'enabled',
      balance_levels INTEGER NOT NULL DEFAULT 0,
      estimated_rounds INTEGER NOT NULL DEFAULT 3,
      estimated_duration_min INTEGER NOT NULL DEFAULT 60,
      scoring_rule_version TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'draft',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS tournament_participants (
      id TEXT PRIMARY KEY,
      tournament_id TEXT NOT NULL REFERENCES tournaments(id),
      profile_id TEXT NOT NULL REFERENCES player_profiles(id),
      joined_at TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active',
      is_bye INTEGER NOT NULL DEFAULT 0,
      seed_rating REAL,
      created_at TEXT NOT NULL,
      UNIQUE(tournament_id, profile_id)
    );

    CREATE TABLE IF NOT EXISTS tournament_courts (
      id TEXT PRIMARY KEY,
      tournament_id TEXT NOT NULL REFERENCES tournaments(id),
      name TEXT NOT NULL,
      sort_order INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'available',
      UNIQUE(tournament_id, sort_order)
    );

    CREATE TABLE IF NOT EXISTS tournament_invites (
      id TEXT PRIMARY KEY,
      tournament_id TEXT NOT NULL REFERENCES tournaments(id),
      token TEXT NOT NULL UNIQUE,
      code TEXT NOT NULL,
      link TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active',
      max_uses INTEGER NOT NULL DEFAULT 100,
      used_count INTEGER NOT NULL DEFAULT 0,
      expires_at TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS tournament_staff (
      id TEXT PRIMARY KEY,
      tournament_id TEXT NOT NULL REFERENCES tournaments(id),
      profile_id TEXT NOT NULL REFERENCES player_profiles(id),
      role TEXT NOT NULL,
      created_at TEXT NOT NULL,
      UNIQUE(tournament_id, profile_id, role)
    );

    CREATE TABLE IF NOT EXISTS tournament_rounds (
      id TEXT PRIMARY KEY,
      tournament_id TEXT NOT NULL REFERENCES tournaments(id),
      round_number INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'scheduled',
      schedule_generation_id TEXT,
      started_at TEXT,
      ended_at TEXT,
      created_at TEXT NOT NULL,
      UNIQUE(tournament_id, round_number)
    );

    CREATE TABLE IF NOT EXISTS matches (
      id TEXT PRIMARY KEY,
      tournament_id TEXT NOT NULL REFERENCES tournaments(id),
      round_id TEXT NOT NULL REFERENCES tournament_rounds(id),
      court_id TEXT REFERENCES tournament_courts(id),
      status TEXT NOT NULL DEFAULT 'scheduled',
      score_a INTEGER NOT NULL DEFAULT 0,
      score_b INTEGER NOT NULL DEFAULT 0,
      winner TEXT,
      started_at TEXT,
      ended_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS match_players (
      id TEXT PRIMARY KEY,
      match_id TEXT NOT NULL REFERENCES matches(id),
      profile_id TEXT NOT NULL REFERENCES player_profiles(id),
      team TEXT NOT NULL,
      created_at TEXT NOT NULL,
      UNIQUE(match_id, profile_id)
    );

    CREATE TABLE IF NOT EXISTS round_byes (
      id TEXT PRIMARY KEY,
      round_id TEXT NOT NULL REFERENCES tournament_rounds(id),
      profile_id TEXT NOT NULL REFERENCES player_profiles(id),
      reason TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      UNIQUE(round_id, profile_id)
    );

    CREATE TABLE IF NOT EXISTS score_events (
      id TEXT PRIMARY KEY,
      match_id TEXT NOT NULL REFERENCES matches(id),
      team TEXT NOT NULL,
      point_number INTEGER NOT NULL,
      score_a_after INTEGER NOT NULL,
      score_b_after INTEGER NOT NULL,
      undo_of TEXT,
      operator_profile_id TEXT,
      client_event_id TEXT NOT NULL UNIQUE,
      source TEXT NOT NULL DEFAULT 'server',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS match_confirmations (
      id TEXT PRIMARY KEY,
      match_id TEXT NOT NULL REFERENCES matches(id),
      confirmed_by_profile_id TEXT NOT NULL,
      status TEXT NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS tournament_standings (
      id TEXT PRIMARY KEY,
      tournament_id TEXT NOT NULL REFERENCES tournaments(id),
      profile_id TEXT NOT NULL REFERENCES player_profiles(id),
      played INTEGER NOT NULL DEFAULT 0,
      wins INTEGER NOT NULL DEFAULT 0,
      losses INTEGER NOT NULL DEFAULT 0,
      draws INTEGER NOT NULL DEFAULT 0,
      points_for INTEGER NOT NULL DEFAULT 0,
      points_against INTEGER NOT NULL DEFAULT 0,
      point_diff INTEGER NOT NULL DEFAULT 0,
      win_rate REAL NOT NULL DEFAULT 0,
      score INTEGER NOT NULL DEFAULT 0,
      rank INTEGER NOT NULL DEFAULT 0,
      snapshot_id TEXT,
      computed_at TEXT NOT NULL,
      UNIQUE(tournament_id, profile_id)
    );

    CREATE TABLE IF NOT EXISTS standings_snapshots (
      id TEXT PRIMARY KEY,
      tournament_id TEXT NOT NULL REFERENCES tournaments(id),
      version INTEGER NOT NULL,
      computed_at TEXT NOT NULL,
      rule_version TEXT NOT NULL,
      data_json TEXT NOT NULL,
      UNIQUE(tournament_id, version)
    );

    CREATE TABLE IF NOT EXISTS schedule_generations (
      id TEXT PRIMARY KEY,
      tournament_id TEXT NOT NULL REFERENCES tournaments(id),
      round_id TEXT,
      seed INTEGER NOT NULL,
      algorithm_version TEXT NOT NULL,
      cost REAL NOT NULL DEFAULT 0,
      params_json TEXT NOT NULL,
      generated_by TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS tournament_audit_logs (
      id TEXT PRIMARY KEY,
      tournament_id TEXT NOT NULL REFERENCES tournaments(id),
      actor_profile_id TEXT NOT NULL,
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT,
      before_json TEXT,
      after_json TEXT,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_assessments_profile_created
      ON player_skill_assessments(profile_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_scores_assessment
      ON player_skill_scores(assessment_id);
    CREATE INDEX IF NOT EXISTS idx_test_results_profile_tested
      ON test_results(profile_id, tested_at DESC);
    CREATE INDEX IF NOT EXISTS idx_peer_assessments_assessor_created
      ON peer_assessments(assessor_profile_id, created_at DESC);

    CREATE TABLE IF NOT EXISTS assessment_v2_sessions (
      id TEXT PRIMARY KEY,
      profile_id TEXT NOT NULL REFERENCES player_profiles(id),
      version TEXT NOT NULL,
      status TEXT NOT NULL,
      goal_level REAL,
      profile_json TEXT NOT NULL DEFAULT '{}',
      self_json TEXT NOT NULL DEFAULT '[]',
      test_json TEXT NOT NULL DEFAULT '[]',
      match_json TEXT NOT NULL DEFAULT '[]',
      result_json TEXT,
      overall_level REAL,
      confidence REAL,
      client_event_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      completed_at TEXT,
      UNIQUE(profile_id, client_event_id)
    );

    CREATE INDEX IF NOT EXISTS idx_assessment_v2_profile_created
      ON assessment_v2_sessions(profile_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_plan_items_plan
      ON training_plan_items(plan_id, scheduled_date, sort_order);
    CREATE INDEX IF NOT EXISTS idx_sessions_profile_started
      ON training_sessions(profile_id, started_at DESC);
    CREATE INDEX IF NOT EXISTS idx_sessions_plan_item
      ON training_sessions(plan_item_id, status);
    CREATE INDEX IF NOT EXISTS idx_session_events_session
      ON training_session_events(session_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_recommendations_profile_created
      ON recommendations(profile_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_tournaments_organizer
      ON tournaments(organizer_profile_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_participants_tournament_status
      ON tournament_participants(tournament_id, status);
    CREATE INDEX IF NOT EXISTS idx_participants_profile
      ON tournament_participants(profile_id);
    CREATE INDEX IF NOT EXISTS idx_invites_tournament
      ON tournament_invites(tournament_id, status);
    CREATE INDEX IF NOT EXISTS idx_rounds_tournament
      ON tournament_rounds(tournament_id, round_number);
    CREATE INDEX IF NOT EXISTS idx_matches_round
      ON matches(round_id);
    CREATE INDEX IF NOT EXISTS idx_matches_tournament_status
      ON matches(tournament_id, status);
    CREATE INDEX IF NOT EXISTS idx_match_players_match
      ON match_players(match_id);
    CREATE INDEX IF NOT EXISTS idx_byes_round
      ON round_byes(round_id);
    CREATE INDEX IF NOT EXISTS idx_score_events_match
      ON score_events(match_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_standings_tournament
      ON tournament_standings(tournament_id, rank);
    CREATE INDEX IF NOT EXISTS idx_audit_tournament
      ON tournament_audit_logs(tournament_id, created_at);
  `);
}

function seed(db: DatabaseSync): void {
  const now = new Date().toISOString();
  db.prepare(
    "INSERT OR IGNORE INTO rating_configs(version, config_json, created_at) VALUES (?, ?, ?)",
  ).run(RATING_CONFIG_V1.version, JSON.stringify(RATING_CONFIG_V1), now);

  const insertTest = db.prepare(`
    INSERT OR IGNORE INTO skill_tests(
      id, skill_id, name_zh, name_en, instructions,
      recommended_attempts, difficulty, version, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const test of SKILL_TESTS) {
    insertTest.run(
      test.id,
      test.skillId,
      test.nameZh,
      test.nameEn,
      test.instructions,
      test.recommendedAttempts,
      test.difficulty,
      test.version,
      now,
    );
  }

  const insertDrill = db.prepare(`
    INSERT OR IGNORE INTO training_drills(
      id, skill_id, name_zh, name_en, purpose, applicable_levels_json,
      duration_min, equipment, needs_partner, needs_court, difficulty,
      repetitions, success_criteria, common_errors_json, progression,
      goal_keywords_json, status, version, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insertStep = db.prepare(`
    INSERT OR IGNORE INTO drill_steps(id, drill_id, sort_order, instruction, duration_min, repetitions)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  for (const drill of TRAINING_DRILLS) {
    insertDrill.run(
      drill.id,
      drill.skillId,
      drill.nameZh,
      drill.nameEn,
      drill.purpose,
      JSON.stringify(drill.applicableLevels),
      drill.durationMin,
      drill.equipment,
      drill.needsPartner ? 1 : 0,
      drill.needsCourt ? 1 : 0,
      drill.difficulty,
      drill.repetitions,
      drill.successCriteria,
      JSON.stringify(drill.commonErrors),
      drill.progression ?? null,
      JSON.stringify(drill.goalKeywords ?? []),
      drill.status,
      drill.version,
      now,
      now,
    );
    for (const step of drill.steps) {
      insertStep.run(step.id, drill.id, step.sortOrder, step.instruction, step.durationMin, step.repetitions ?? null);
    }
  }
}
