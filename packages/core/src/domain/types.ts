// ---- Player / Profile ----

export type PlayerStatus = "active" | "withdrew" | "paused";

export interface Player {
  id: string;
  name?: string;
  /** Reference rating (e.g. 3.5), used for optional balance. */
  rating?: number;
  status?: PlayerStatus;
}

// ---- Tournament / Schedule ----

export interface MatchAssignment {
  court: number;
  teamA: [string, string];
  teamB: [string, string];
}

export interface RoundSchedule {
  roundNumber: number;
  matches: MatchAssignment[];
  byes: string[];
}

export interface ScheduleWeights {
  /** penalty for repeating a partnership */
  partner: number;
  /** penalty for repeating an opponent */
  opponent: number;
  /** penalty for imbalance in games played */
  gamesImbalance: number;
  /** penalty for imbalance in byes */
  byesImbalance: number;
  /** penalty for team rating gap (only when balance enabled) */
  ratingGap: number;
}

export interface ScheduleParams {
  seed: number;
  balance: boolean;
  weights: ScheduleWeights;
}

export const DEFAULT_WEIGHTS: ScheduleWeights = {
  partner: 10,
  opponent: 6,
  gamesImbalance: 15,
  byesImbalance: 15,
  ratingGap: 2,
};

export const DEFAULT_PARAMS: ScheduleParams = {
  seed: 42,
  balance: false,
  weights: { ...DEFAULT_WEIGHTS },
};

// ---- Scoring ----

export type Team = "a" | "b";

export interface ScoreEvent {
  id: string;
  matchId: string;
  team: Team;
  pointNumber: number;
  scoreAAfter: number;
  scoreBAfter: number;
  /** id of the event this undo cancels (undo events only) */
  undoOf?: string;
  operatorId?: string;
  clientEventId: string;
  createdAt: number;
}

export interface ScoringRule {
  targetScore: number;
  winMargin: number;
  maxScoreCap?: number;
}

export interface MatchOutcome {
  complete: boolean;
  winner: Team | "draw" | null;
  scoreA: number;
  scoreB: number;
}

// ---- Standings ----

export interface StandingRule {
  winPoints: number;
  drawPoints: number;
  lossPoints: number;
}

export const DEFAULT_STANDING_RULE: StandingRule = {
  winPoints: 3,
  drawPoints: 1,
  lossPoints: 0,
};

export interface StandingRow {
  profileId: string;
  played: number;
  wins: number;
  losses: number;
  draws: number;
  pointsFor: number;
  pointsAgainst: number;
  pointDiff: number;
  winRate: number;
  score: number;
  rank: number;
}

// Confirmed match used as input to standings calculation.
export interface ConfirmedMatch {
  id: string;
  teamA: [string, string];
  teamB: [string, string];
  scoreA: number;
  scoreB: number;
  winner: Team | "draw";
}

// ---- Rating ----

export type RatingDimension = "mastery" | "stability" | "practice";

export type RatingSource = "self" | "test" | "match";

export interface SkillScoreInput {
  skillId: string;
  dimension: RatingDimension;
  score: number; // 1..5
  source: RatingSource;
  /** 0..1 confidence in this data point */
  confidence: number;
  sampleSize?: number;
}

export interface LevelRequirement {
  level: number;
  /** skillId -> minimum normalized score (0..1) to be considered "at level" */
  keySkills: Record<string, number>;
}

export interface RatingConfig {
  weights: { self: number; test: number; match: number };
  /** 1..5 scale mapped to 0..1 */
  levelRequirements: LevelRequirement[];
  /** minimum effective confidence to display as a solid rating */
  ratedConfidenceThreshold: number;
}

export const DEFAULT_RATING_CONFIG: RatingConfig = {
  weights: { self: 0.2, test: 0.5, match: 0.3 },
  levelRequirements: [],
  ratedConfidenceThreshold: 0.4,
};

export interface RatingResult {
  rating: number; // e.g. 3.5
  confidence: number; // 0..1
  status: "preliminary" | "rated";
  /** skillId -> shortfall vs current level (0 = meets, >0 = below) */
  weaknesses: { skillId: string; shortfall: number }[];
  keySkillsMet: string[];
  keySkillsMissed: string[];
  explanation: string[];
}

// ---- Training recommendation ----

export interface DrillCandidate {
  id: string;
  skillId: string;
  name: string;
  durationMin: number;
  needsPartner: boolean;
  needsCourt: boolean;
  difficulty: number; // 1..5
  /** Optional vocabulary used to align a free-text training goal. */
  goalKeywords?: string[];
}

export interface SkillState {
  skillId: string;
  /** normalized score 0..1 */
  score: number;
  /** 0..1 shortfall vs target level (0 = meets target) */
  shortfall: number;
  isKey: boolean;
  recentSuccessRate?: number;
  lastPracticedDaysAgo?: number;
}

export interface RecommendationContext {
  availableMinutes: number;
  hasPartner: boolean;
  hasCourt: boolean;
  goal?: string;
}

export interface Recommendation {
  drillId: string;
  skillId: string;
  reason: string;
  ruleKey: string;
  score: number;
}

export interface DrillStep {
  id: string;
  sortOrder: number;
  instruction: string;
  durationMin: number;
  repetitions?: number;
}

export interface TrainingDrill extends DrillCandidate {
  nameZh: string;
  nameEn: string;
  purpose: string;
  applicableLevels: string[];
  equipment: string;
  repetitions: number;
  successCriteria: string;
  commonErrors: string[];
  progression?: string;
  steps: DrillStep[];
  status: "draft" | "published";
  version: string;
}
