import type { TrainingDrill } from "@pickleball/core";
import Constants from "expo-constants";
import { Platform } from "react-native";
import { CATEGORIES, SKILLS } from "../data/seed";
import type { Skill, SkillCategory } from "../data/types";
import { clearAuthToken, getAuthToken, setAuthToken } from "./authToken";

const TUNNEL_HOST = /\.(exp\.direct|ngrok\.io|ngrok-free\.app|ngrok\.app)(?::\d+)?$/;

function resolveApiBase(): string {
  const explicit = typeof process !== "undefined" ? process.env.EXPO_PUBLIC_API_URL : undefined;
  if (explicit) return explicit;
  if (Platform.OS === "web") return "/api/v1";
  // 原生端（Expo Go / 开发构建）不能用相对地址：从 Expo 开发服务器地址推导，隧道域名走 https。
  const hostUri = Constants.expoConfig?.hostUri ?? Constants.expoGoConfig?.debuggerHost;
  if (!hostUri) return "/api/v1";
  return `${TUNNEL_HOST.test(hostUri) ? "https" : "http"}://${hostUri}/api/v1`;
}

const API_BASE = resolveApiBase();

export interface PlayerProfile {
  id: string;
  userId: string;
  displayName: string;
  avatarUrl: string | null;
  experienceYears: number;
  trainingGoal: string;
  currentRating: number | null;
  currentRatingConfidence: number;
  currentRatingStatus: "preliminary" | "rated" | null;
  currentAssessmentId: string | null;
}

export interface AuthUser {
  id: string;
  email: string;
  nickname: string;
  profile: PlayerProfile;
}

export interface AuthResponse {
  token: string;
  user: AuthUser;
}

export type RatingDimension = "mastery" | "stability" | "practice";

export interface SelfScoreInput {
  skillId: string;
  dimension: RatingDimension;
  score: number;
}

export interface SkillScoreRecord extends SelfScoreInput {
  source: "self" | "test" | "match";
  confidence: number;
  sampleSize?: number;
}

export interface AssessmentReport {
  id: string;
  overallRating: number;
  confidence: number;
  status: "preliminary" | "rated";
  ratingVersion: string;
  triggerType: "self" | "test";
  weaknesses: { skillId: string; skillNameZh: string; skillNameEn: string; shortfall: number }[];
  keySkillsMet: string[];
  keySkillsMissed: string[];
  explanation: string[];
  inputs: SkillScoreRecord[];
  testResultCount: number;
  createdAt: string;
  recalculated?: boolean;
}

export interface PeerSkillScore {
  skillId: string;
  score: number;
}

export interface PeerAssessmentInput {
  subjectName: string;
  subjectNote?: string;
  matchType: "singles" | "doubles";
  partnerName?: string;
  opponentNames?: string;
  scoreFor?: number | null;
  scoreAgainst?: number | null;
  playedAt?: string;
  scores: PeerSkillScore[];
}

export interface PeerSkillView {
  skillId: string;
  nameZh: string;
  nameEn: string;
  score: number;
  normalized: number;
  isKey: boolean;
  attempts: number | null;
  successes: number | null;
  successRate: number | null;
  benchmark: number;
}

export interface PeerWeaknessView extends PeerSkillView {
  shortfall: number;
}

export interface PeerTrainingGoal {
  skillId: string;
  skillNameZh: string;
  title: string;
  detail: string;
  drillId: string | null;
  drillNameZh: string | null;
}

export interface PeerAssessmentReport {
  id: string;
  subjectName: string;
  subjectNote: string;
  matchType: "singles" | "doubles";
  partnerName: string;
  opponentNames: string;
  scoreFor: number | null;
  scoreAgainst: number | null;
  playedAt: string;
  overallRating: number;
  confidence: number;
  status: "preliminary" | "rated";
  ratingVersion: string;
  createdAt: string;
  skills: PeerSkillView[];
  strengths: PeerSkillView[];
  weaknesses: PeerWeaknessView[];
  keySkillsMet: string[];
  keySkillsMissed: string[];
  analysis: string[];
  trainingGoals: PeerTrainingGoal[];
  totals: { attempts: number; successes: number; successRate: number | null };
  inputs: SkillScoreRecord[];
}

export interface AssessmentV2Item {
  id: string;
  code: string;
  categoryId: string;
  nameZh: string;
  nameEn: string;
  description: string;
  difficulty: number;
  isCore: boolean;
  isAdvanced: boolean;
  relatedSkillId: string;
}

export interface AssessmentV2Test {
  id: string;
  code: string;
  nameZh: string;
  nameEn: string;
  categoryId: string;
  instructions: string;
  defaultAttempts: number;
}

export interface AssessmentV2Catalog {
  version: string;
  categories: SkillCategory[];
  items: AssessmentV2Item[];
  tests: AssessmentV2Test[];
  weights: { self: number; test: number; match: number };
  levels: number[];
}

export interface AssessmentV2SelfScore {
  skillId: string;
  mastery?: number | null;
  consistency?: number | null;
  application?: number | null;
}

export interface AssessmentV2TestResult {
  skillId: string;
  attempts: number;
  successes: number;
  invalidAttempts?: number;
}

export interface AssessmentV2MatchScore {
  skillId: string;
  score: number;
}

export interface AssessmentV2Profile {
  yearsPlaying?: number | null;
  weeklySessions?: number | null;
  experience?: string;
  goal?: string;
  hasPartner?: boolean | null;
}

export interface AssessmentV2Input {
  profile?: AssessmentV2Profile;
  goalLevel?: number | null;
  selfScores?: AssessmentV2SelfScore[];
  testResults?: AssessmentV2TestResult[];
  matchScores?: AssessmentV2MatchScore[];
  complete?: boolean;
}

export interface AssessmentV2CategoryScore {
  categoryId: string;
  code: string;
  nameZh: string;
  nameEn: string;
  score: number | null;
  evaluated: number;
  total: number;
}

export interface AssessmentV2SkillScore {
  skillId: string;
  code: string;
  nameZh: string;
  nameEn: string;
  categoryId: string;
  selfScore: number | null;
  testScore: number | null;
  matchScore: number | null;
  finalScore: number | null;
  normalized: number | null;
  confidence: number;
  isCore: boolean;
  isAdvanced: boolean;
  evaluated: boolean;
  selfTestGap: number | null;
}

export interface AssessmentV2TrainingGoal {
  skillId: string;
  skillNameZh: string;
  title: string;
  detail: string;
  drillIds: string[];
}

export interface AssessmentV2Result {
  version: string;
  overallLevel: number;
  confidence: number;
  status: "preliminary" | "rated";
  categoryScores: AssessmentV2CategoryScore[];
  skillScores: AssessmentV2SkillScore[];
  strengths: AssessmentV2SkillScore[];
  weaknesses: AssessmentV2SkillScore[];
  selfTestGaps: { skillId: string; nameZh: string; selfScore: number; testScore: number; gap: number }[];
  keySkillsMet: string[];
  keySkillsMissed: string[];
  coverage: { self: number; test: number; match: number; total: number };
  nextLevel: number | null;
  goalLevel: number | null;
  explanation: string[];
  trainingGoals: AssessmentV2TrainingGoal[];
}

export interface AssessmentV2Session {
  id: string;
  version: string;
  status: "draft" | "completed";
  goalLevel: number | null;
  profile: AssessmentV2Profile;
  selfScores: AssessmentV2SelfScore[];
  testResults: AssessmentV2TestResult[];
  matchScores: AssessmentV2MatchScore[];
  overallLevel: number | null;
  confidence: number | null;
  result: AssessmentV2Result | null;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
}

export interface SkillTestDefinition {
  id: string;
  skillId: string;
  nameZh: string;
  nameEn: string;
  instructions: string;
  recommendedAttempts: number;
  difficulty: number;
  version: string;
  skillNameZh: string;
  skillNameEn: string;
}

export interface TestResult {
  id: string;
  testId: string;
  skillId: string;
  attempts: number;
  successes: number;
  successRate: number;
  normalizedScore: number;
  testNameZh: string;
  skillNameZh: string;
  tester: string;
  environment: string;
  version: string;
  testedAt: string;
}

export interface TrainingContext {
  availableMinutes: number;
  hasPartner: boolean;
  hasCourt: boolean;
}

export interface TrainingRecommendation {
  drillId: string;
  skillId: string;
  reason: string;
  ruleKey: string;
  score: number;
  drill: TrainingDrill;
}

export interface TrainingPlanItem {
  id: string;
  planId: string;
  drillId: string;
  skillId: string;
  scheduledDate: string;
  sortOrder: number;
  targetReps: number;
  targetDurationMin: number;
  recommendationReason: string;
  status: "pending" | "completed";
  createdAt: string;
  drill: TrainingDrill;
}

export interface TrainingPlan {
  id: string;
  name: string;
  type: "recommended";
  startDate: string;
  endDate: string;
  status: "active" | "completed" | "archived";
  sourceAssessmentId: string;
  availableMinutes: number;
  hasPartner: boolean;
  hasCourt: boolean;
  version: number;
  createdAt: string;
  updatedAt: string;
  items: TrainingPlanItem[];
}

export interface TrainingSession {
  id: string;
  planItemId: string | null;
  drillId: string;
  skillId: string;
  startedAt: string;
  endedAt: string | null;
  status: "active" | "paused" | "completed" | "abandoned";
  completedReps: number;
  successfulReps: number;
  completionRate: number | null;
  subjectiveRating: number | null;
  notes: string;
  durationSeconds: number;
  version: number;
  createdAt: string;
  updatedAt: string;
  drill: TrainingDrill;
}

export interface TrainingAnalytics {
  rangeDays: number;
  totalSessions: number;
  completedSessions: number;
  completionRate: number;
  totalDurationMin: number;
  totalReps: number;
  overallSuccessRate: number | null;
  ratingChange: { first: number; latest: number; change: number } | null;
  abilityChanges: {
    skillId: string;
    skillNameZh: string;
    skillNameEn: string;
    firstScore: number;
    latestScore: number;
    change: number;
    sampleSize: number;
  }[];
  successTrends: {
    skillId: string;
    skillNameZh: string;
    skillNameEn: string;
    firstSuccessRate: number;
    latestSuccessRate: number;
    change: number;
    totalReps: number;
    successfulReps: number;
    points: { sessionId: string; completedAt: string; successRate: number }[];
  }[];
  mostImprovedSkill: { skillId: string; skillNameZh: string; skillNameEn: string } | null;
  focusSkill: { skillId: string; skillNameZh: string; skillNameEn: string; reason: string } | null;
}

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

interface RequestOptions {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  body?: unknown;
  auth?: boolean;
  clientEventId?: string;
}

async function apiFetch<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (options.body !== undefined) headers["Content-Type"] = "application/json";
  if (options.auth) {
    const token = await getAuthToken();
    if (!token) throw new ApiError(401, "UNAUTHORIZED", "请先登录");
    headers.Authorization = `Bearer ${token}`;
  }
  if (options.clientEventId) headers["X-Client-Event-Id"] = options.clientEventId;

  const response = await fetch(`${API_BASE}${path}`, {
    method: options.method ?? "GET",
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  const text = await response.text();
  const data = text ? JSON.parse(text) as T & { error?: { code?: string; message?: string } } : undefined;
  if (!response.ok) {
    throw new ApiError(
      response.status,
      data?.error?.code ?? "HTTP_ERROR",
      data?.error?.message ?? `请求失败（${response.status}）`,
    );
  }
  return data as T;
}

async function fetchJson<T>(path: string, fallback: T): Promise<T> {
  try {
    return await apiFetch<T>(path);
  } catch {
    return fallback;
  }
}

export function getCategories(): Promise<SkillCategory[]> {
  return fetchJson("/skill-categories", CATEGORIES);
}

export function getSkills(categoryId?: string): Promise<Skill[]> {
  if (categoryId) {
    return fetchJson(`/skills?category=${categoryId}`, SKILLS.filter((s) => s.categoryId === categoryId));
  }
  return fetchJson("/skills", SKILLS);
}

export function getSkill(id: string): Promise<Skill | undefined> {
  return fetchJson(`/skills/${id}`, SKILLS.find((s) => s.id === id));
}

export async function hasAuthToken(): Promise<boolean> {
  return Boolean(await getAuthToken());
}

export async function register(input: { email: string; password: string; nickname: string }): Promise<AuthResponse> {
  const result = await apiFetch<AuthResponse>("/auth/register", { method: "POST", body: input });
  await setAuthToken(result.token);
  return result;
}

export async function login(input: { email: string; password: string }): Promise<AuthResponse> {
  const result = await apiFetch<AuthResponse>("/auth/login", { method: "POST", body: input });
  await setAuthToken(result.token);
  return result;
}

export async function logout(): Promise<void> {
  try {
    await apiFetch<void>("/auth/logout", { method: "POST", auth: true });
  } finally {
    await clearAuthToken();
  }
}

export function getMe(): Promise<AuthUser> {
  return apiFetch<AuthUser>("/auth/me", { auth: true });
}

export function getMyProfile(): Promise<PlayerProfile> {
  return apiFetch<PlayerProfile>("/profiles/me", { auth: true });
}

export function updateMyProfile(input: {
  displayName: string;
  experienceYears: number;
  trainingGoal: string;
}): Promise<PlayerProfile> {
  return apiFetch<PlayerProfile>("/profiles/me", { method: "PATCH", auth: true, body: input });
}

export function getAssessmentHistory(): Promise<AssessmentReport[]> {
  return apiFetch<AssessmentReport[]>("/assessments/me", { auth: true });
}

export function getAssessmentReport(id: string): Promise<AssessmentReport> {
  return apiFetch<AssessmentReport>(`/assessments/${id}/report`, { auth: true });
}

export function recalculateAssessment(id: string): Promise<AssessmentReport> {
  return apiFetch<AssessmentReport>(`/assessments/${id}/recalculate`, { method: "POST", auth: true });
}

export function submitSelfAssessment(scores: SelfScoreInput[]): Promise<AssessmentReport> {
  return apiFetch<AssessmentReport>("/assessments/self", {
    method: "POST",
    auth: true,
    body: { scores },
    clientEventId: createClientEventId(),
  });
}

export function getPeerAssessments(): Promise<PeerAssessmentReport[]> {
  return apiFetch<PeerAssessmentReport[]>("/assessments/peer", { auth: true });
}

export function getPeerAssessment(id: string): Promise<PeerAssessmentReport> {
  return apiFetch<PeerAssessmentReport>(`/assessments/peer/${id}`, { auth: true });
}

export function submitPeerAssessment(input: PeerAssessmentInput): Promise<PeerAssessmentReport> {
  return apiFetch<PeerAssessmentReport>("/assessments/peer", {
    method: "POST",
    auth: true,
    body: input,
    clientEventId: createClientEventId(),
  });
}

export function getAssessmentV2Catalog(): Promise<AssessmentV2Catalog> {
  return apiFetch<AssessmentV2Catalog>("/assessments/v2/catalog");
}

export function createAssessmentV2Session(input: AssessmentV2Input): Promise<AssessmentV2Session> {
  return apiFetch<AssessmentV2Session>("/assessments/v2/sessions", {
    method: "POST",
    auth: true,
    body: input,
    clientEventId: createClientEventId(),
  });
}

export function updateAssessmentV2Session(id: string, input: AssessmentV2Input): Promise<AssessmentV2Session> {
  return apiFetch<AssessmentV2Session>(`/assessments/v2/sessions/${id}`, {
    method: "PATCH",
    auth: true,
    body: input,
  });
}

export function completeAssessmentV2Session(id: string): Promise<AssessmentV2Session> {
  return apiFetch<AssessmentV2Session>(`/assessments/v2/sessions/${id}/complete`, {
    method: "POST",
    auth: true,
  });
}

export function getAssessmentV2Session(id: string): Promise<AssessmentV2Session> {
  return apiFetch<AssessmentV2Session>(`/assessments/v2/sessions/${id}`, { auth: true });
}

export function getAssessmentV2History(): Promise<AssessmentV2Session[]> {
  return apiFetch<AssessmentV2Session[]>("/assessments/v2/history", { auth: true });
}

export function getAssessmentV2Drafts(): Promise<AssessmentV2Session[]> {
  return apiFetch<AssessmentV2Session[]>("/assessments/v2/drafts", { auth: true });
}

export function getSkillTests(): Promise<SkillTestDefinition[]> {
  return apiFetch<SkillTestDefinition[]>("/tests");
}

export function getTestResultHistory(): Promise<TestResult[]> {
  return apiFetch<TestResult[]>("/tests/results/me", { auth: true });
}

export function submitTestResult(
  testId: string,
  input: { attempts: number; successes: number; tester: string; environment: string },
): Promise<{ result: TestResult; report: AssessmentReport }> {
  return apiFetch<{ result: TestResult; report: AssessmentReport }>(`/tests/${testId}/results`, {
    method: "POST",
    auth: true,
    body: input,
    clientEventId: createClientEventId(),
  });
}

export function getDrills(filter: { skill?: string; level?: string; needsPartner?: boolean; q?: string } = {}): Promise<TrainingDrill[]> {
  return apiFetch<TrainingDrill[]>(`/drills${queryString(filter)}`);
}

export function getDrill(id: string): Promise<TrainingDrill> {
  return apiFetch<TrainingDrill>(`/drills/${encodeURIComponent(id)}`);
}

export function getTrainingRecommendations(context: TrainingContext): Promise<{
  assessmentId: string;
  generatedAt: string;
  context: TrainingContext;
  items: TrainingRecommendation[];
}> {
  return apiFetch(`/training/recommendations${queryString({
    availableMinutes: context.availableMinutes,
    hasPartner: context.hasPartner,
    hasCourt: context.hasCourt,
  })}`, { auth: true });
}

export function generateTrainingPlan(context: TrainingContext & { horizonDays?: number }): Promise<TrainingPlan> {
  return apiFetch<TrainingPlan>("/training/plans/generate", {
    method: "POST",
    auth: true,
    body: { ...context, horizonDays: context.horizonDays ?? 1 },
    clientEventId: createClientEventId(),
  });
}

export function getTrainingPlans(): Promise<TrainingPlan[]> {
  return apiFetch<TrainingPlan[]>("/training/plans", { auth: true });
}

export function getTrainingSessions(): Promise<TrainingSession[]> {
  return apiFetch<TrainingSession[]>("/training/sessions", { auth: true });
}

export function startTrainingSession(input: { planItemId?: string; drillId?: string }): Promise<TrainingSession> {
  return apiFetch<TrainingSession>("/training/sessions", {
    method: "POST",
    auth: true,
    body: input,
    clientEventId: createClientEventId(),
  });
}

export function updateTrainingSession(id: string, action: "pause" | "resume" | "abandon"): Promise<TrainingSession> {
  return apiFetch<TrainingSession>(`/training/sessions/${encodeURIComponent(id)}`, {
    method: "PATCH",
    auth: true,
    body: { action },
    clientEventId: createClientEventId(),
  });
}

export function completeTrainingSession(
  id: string,
  input: { completedReps: number; successfulReps: number; subjectiveRating: number; notes: string },
): Promise<TrainingSession> {
  return apiFetch<TrainingSession>(`/training/sessions/${encodeURIComponent(id)}/complete`, {
    method: "POST",
    auth: true,
    body: input,
    clientEventId: createClientEventId(),
  });
}

export function getTrainingAnalytics(rangeDays = 30): Promise<TrainingAnalytics> {
  return apiFetch<TrainingAnalytics>(`/training/analytics?rangeDays=${rangeDays}`, { auth: true });
}

function queryString(values: Record<string, string | number | boolean | undefined>): string {
  const query = Object.entries(values)
    .filter((entry): entry is [string, string | number | boolean] => entry[1] !== undefined)
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`)
    .join("&");
  return query ? `?${query}` : "";
}

export function createClientEventId(): string {
  if (typeof globalThis.crypto?.randomUUID === "function") return globalThis.crypto.randomUUID();
  return "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (character) => {
    const value = Number(character);
    const random = Math.floor(Math.random() * 256);
    return (value ^ (random & (15 >> (value / 4)))).toString(16);
  });
}
