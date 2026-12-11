import { useCallback, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { Link, useFocusEffect, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import type { TrainingDrill } from "@pickleball/core";
import { AuthRequired } from "../../components/AuthRequired";
import { Card } from "../../components/Card";
import { Screen } from "../../components/Screen";
import { SectionHeader } from "../../components/SectionHeader";
import { Stepper } from "../../components/Stepper";
import { colors, fontSize, radius, shadow, spacing } from "../../theme";
import {
  completeTrainingSession,
  getDrill,
  getTrainingPlans,
  getTrainingSessions,
  hasAuthToken,
  startTrainingSession,
  updateTrainingSession,
  type TrainingPlanItem,
  type TrainingSession,
} from "../../services/api";

export default function TrainingSessionScreen() {
  const params = useLocalSearchParams<{ planItemId?: string; drillId?: string }>();
  const planItemId = typeof params.planItemId === "string" ? params.planItemId : undefined;
  const drillId = typeof params.drillId === "string" ? params.drillId : "";
  const [drill, setDrill] = useState<TrainingDrill | null>(null);
  const [planItem, setPlanItem] = useState<TrainingPlanItem | null>(null);
  const [session, setSession] = useState<TrainingSession | null>(null);
  const [completedReps, setCompletedReps] = useState(20);
  const [successfulReps, setSuccessfulReps] = useState(0);
  const [subjectiveRating, setSubjectiveRating] = useState(4);
  const [notes, setNotes] = useState("");
  const [needsAuth, setNeedsAuth] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [confirmAbandon, setConfirmAbandon] = useState(false);
  const [error, setError] = useState("");

  useFocusEffect(useCallback(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setError("");
      try {
        if (!(await hasAuthToken())) {
          if (active) setNeedsAuth(true);
          return;
        }
        if (!drillId) throw new Error("缺少训练动作参数");
        const [drillResult, plans, sessions] = await Promise.all([getDrill(drillId), getTrainingPlans(), getTrainingSessions()]);
        const item = plans.flatMap((plan) => plan.items).find((candidate) => candidate.id === planItemId) ?? null;
        const existing = planItemId
          ? sessions.find((candidate) => candidate.planItemId === planItemId && candidate.status === "completed")
            ?? sessions.find((candidate) => candidate.planItemId === planItemId && (candidate.status === "active" || candidate.status === "paused"))
          : sessions.find((candidate) => candidate.drillId === drillId && (candidate.status === "active" || candidate.status === "paused"));
        if (active) {
          setNeedsAuth(false);
          setDrill(drillResult);
          setPlanItem(item);
          setSession(existing ?? null);
          const target = item?.targetReps ?? drillResult.repetitions;
          setCompletedReps(existing?.completedReps || target);
          setSuccessfulReps(existing?.successfulReps ?? 0);
          setSubjectiveRating(existing?.subjectiveRating ?? 4);
          setNotes(existing?.notes ?? "");
        }
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : "训练加载失败");
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => { active = false; };
  }, [drillId, planItemId]));

  const start = async () => {
    setSaving(true);
    setError("");
    try {
      const result = await startTrainingSession({ ...(planItemId ? { planItemId } : {}), drillId });
      setSession(result);
      setCompletedReps(planItem?.targetReps ?? drill?.repetitions ?? 20);
      setSuccessfulReps(0);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "开始训练失败");
    } finally {
      setSaving(false);
    }
  };

  const togglePause = async () => {
    if (!session) return;
    setSaving(true);
    setError("");
    try {
      setSession(await updateTrainingSession(session.id, session.status === "active" ? "pause" : "resume"));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "状态更新失败");
    } finally {
      setSaving(false);
    }
  };

  const abandon = async () => {
    if (!session) return;
    setSaving(true);
    setError("");
    try {
      await updateTrainingSession(session.id, "abandon");
      setSession(null);
      setConfirmAbandon(false);
      setCompletedReps(planItem?.targetReps ?? drill?.repetitions ?? 20);
      setSuccessfulReps(0);
      setNotes("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "放弃训练失败");
    } finally {
      setSaving(false);
    }
  };

  const complete = async () => {
    if (!session) return;
    setSaving(true);
    setError("");
    try {
      const result = await completeTrainingSession(session.id, { completedReps, successfulReps, subjectiveRating, notes });
      setSession(result);
      if (planItem) setPlanItem({ ...planItem, status: "completed" });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "完成打卡失败");
    } finally {
      setSaving(false);
    }
  };

  const targetReps = planItem?.targetReps ?? drill?.repetitions ?? 20;
  const completed = session?.status === "completed";
  const successRate = completedReps ? successfulReps / completedReps : 0;

  return (
    <Screen keyboardShouldPersistTaps="handled">
      {loading ? <ActivityIndicator color={colors.primary} style={styles.loading} /> : null}
      {needsAuth ? <AuthRequired /> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {!loading && !needsAuth && drill ? (
        <>
          <LinearGradient colors={[colors.navy, colors.navyLight, "#14676B"]} style={[styles.hero, shadow.floating]}>
            <View style={styles.heroTop}>
              <View style={styles.heroIcon}><Ionicons name={completed ? "checkmark-done" : "fitness"} size={25} color={colors.navy} /></View>
              <View style={styles.statusBadge}>
                <View style={[styles.statusDot, session?.status === "paused" && styles.statusPaused, completed && styles.statusCompleted]} />
                <Text style={styles.statusText}>{statusLabel(session?.status, planItem?.status)}</Text>
              </View>
            </View>
            <Text style={styles.heroEn}>{drill.nameEn}</Text>
            <Text style={styles.heroTitle}>{drill.nameZh}</Text>
            <Text style={styles.heroPurpose}>{drill.purpose}</Text>
            <View style={styles.heroMeta}>
              <View style={styles.metaItem}><Ionicons name="time-outline" size={16} color={colors.accent} /><Text style={styles.metaText}>{drill.durationMin} 分钟</Text></View>
              <View style={styles.metaItem}><Ionicons name="repeat-outline" size={16} color={colors.accent} /><Text style={styles.metaText}>目标 {targetReps} 次</Text></View>
              <View style={styles.metaItem}><Ionicons name="people-outline" size={16} color={colors.accent} /><Text style={styles.metaText}>{drill.needsPartner ? "需搭档" : "可单人"}</Text></View>
            </View>
          </LinearGradient>

          <SectionHeader title="训练步骤" subtitle="按顺序执行，记录有效完成次数" />
          <Card style={styles.stepsCard}>
            {drill.steps.map((step) => (
              <View key={step.id} style={styles.stepRow}>
                <View style={styles.stepNumber}><Text style={styles.stepNumberText}>{step.sortOrder}</Text></View>
                <View style={styles.stepCopy}>
                  <Text style={styles.stepText}>{step.instruction}</Text>
                  <Text style={styles.stepMeta}>{step.durationMin} 分钟{step.repetitions ? ` · ${step.repetitions} 次` : ""}</Text>
                </View>
              </View>
            ))}
          </Card>

          <Card style={styles.criteriaCard}>
            <View style={styles.criteriaTitleRow}><Ionicons name="flag-outline" size={19} color={colors.secondaryDark} /><Text style={styles.criteriaTitle}>本次成功标准</Text></View>
            <Text style={styles.criteriaText}>{drill.successCriteria}</Text>
            <Text style={styles.equipment}>装备：{drill.equipment}</Text>
          </Card>

          {completed && session ? (
            <Card style={styles.completedCard}>
              <View style={styles.completedIcon}><Ionicons name="checkmark" size={32} color="#fff" /></View>
              <Text style={styles.completedTitle}>训练已打卡</Text>
              <Text style={styles.completedSub}>记录版本 v{session.version} · 服务端已保存</Text>
              <View style={styles.resultGrid}>
                <View style={styles.resultItem}><Text style={styles.resultValue}>{session.successfulReps}/{session.completedReps}</Text><Text style={styles.resultLabel}>成功 / 完成</Text></View>
                <View style={styles.resultItem}><Text style={styles.resultValue}>{Math.round(session.successfulReps / session.completedReps * 100)}%</Text><Text style={styles.resultLabel}>成功率</Text></View>
                <View style={styles.resultItem}><Text style={styles.resultValue}>{session.subjectiveRating}/5</Text><Text style={styles.resultLabel}>主观感受</Text></View>
              </View>
              <Text style={styles.duration}>有效训练时长：{formatDuration(session.durationSeconds)}</Text>
              {session.notes ? <Text style={styles.savedNotes}>“{session.notes}”</Text> : null}
              <Link href="/training/analytics" asChild>
                <TouchableOpacity style={styles.primaryButton}><Text style={styles.primaryText}>查看进步分析</Text><Ionicons name="stats-chart" size={18} color="#fff" /></TouchableOpacity>
              </Link>
              <Link href="/training" style={styles.backLink}>返回训练中心</Link>
            </Card>
          ) : (
            <>
              {!session ? (
                <TouchableOpacity accessibilityLabel="开始执行训练" style={[styles.primaryButton, saving && styles.disabled]} disabled={saving} onPress={start}>
                  <Ionicons name="play" size={19} color="#fff" />
                  <Text style={styles.primaryText}>{saving ? "正在创建记录…" : "开始执行训练"}</Text>
                </TouchableOpacity>
              ) : (
                <>
                  <SectionHeader title="执行打卡" subtitle="成功率仅作本次记录，最终统计由服务端计算" />
                  <Card>
                    <View style={styles.liveStatus}>
                      <View>
                        <Text style={styles.liveLabel}>当前状态</Text>
                        <Text style={styles.liveValue}>{session.status === "active" ? "训练进行中" : "已暂停"}</Text>
                      </View>
                      <TouchableOpacity accessibilityLabel={session.status === "active" ? "暂停训练" : "恢复训练"} style={styles.pauseButton} disabled={saving} onPress={togglePause}>
                        <Ionicons name={session.status === "active" ? "pause" : "play"} size={17} color={colors.secondaryDark} />
                        <Text style={styles.pauseText}>{session.status === "active" ? "暂停" : "恢复"}</Text>
                      </TouchableOpacity>
                    </View>
                    <Stepper
                      label="完成次数"
                      min={1}
                      max={100000}
                      value={completedReps}
                      onChange={(value) => {
                        setCompletedReps(value);
                        setSuccessfulReps((current) => Math.min(current, value));
                      }}
                    />
                    <Stepper
                      label={`成功次数（${Math.round(successRate * 100)}%）`}
                      min={0}
                      max={completedReps}
                      value={successfulReps}
                      onChange={setSuccessfulReps}
                    />
                    <Stepper label="主观感受（1 轻松 · 5 力竭）" min={1} max={5} value={subjectiveRating} onChange={setSubjectiveRating} />
                    <Text style={styles.notesLabel}>训练备注（可选）</Text>
                    <TextInput
                      value={notes}
                      onChangeText={setNotes}
                      style={styles.notesInput}
                      multiline
                      maxLength={500}
                      placeholder="记录落点、失误方向或下次要注意的细节"
                      placeholderTextColor={colors.textLight}
                    />
                    <TouchableOpacity accessibilityLabel="完成训练打卡" style={[styles.primaryButton, saving && styles.disabled]} disabled={saving} onPress={complete}>
                      <Ionicons name="checkmark-circle-outline" size={20} color="#fff" />
                      <Text style={styles.primaryText}>{saving ? "正在保存…" : "完成打卡并分析"}</Text>
                    </TouchableOpacity>
                    {confirmAbandon ? (
                      <View style={styles.abandonConfirm}>
                        <Text style={styles.abandonHint}>放弃后本次执行不计入成功率，可重新开始。</Text>
                        <View style={styles.abandonRow}>
                          <TouchableOpacity style={styles.abandonCancel} onPress={() => setConfirmAbandon(false)}>
                            <Text style={styles.abandonCancelText}>继续训练</Text>
                          </TouchableOpacity>
                          <TouchableOpacity accessibilityLabel="确认放弃本次训练" style={[styles.abandonConfirmButton, saving && styles.disabled]} disabled={saving} onPress={abandon}>
                            <Text style={styles.abandonConfirmText}>确认放弃</Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                    ) : (
                      <TouchableOpacity accessibilityLabel="放弃本次执行" style={styles.abandonLink} onPress={() => setConfirmAbandon(true)}>
                        <Text style={styles.abandonText}>放弃本次执行</Text>
                      </TouchableOpacity>
                    )}
                  </Card>
                </>
              )}
            </>
          )}
        </>
      ) : null}
    </Screen>
  );
}

function statusLabel(sessionStatus?: TrainingSession["status"], itemStatus?: TrainingPlanItem["status"]): string {
  if (sessionStatus === "completed" || itemStatus === "completed") return "已完成";
  if (sessionStatus === "paused") return "已暂停";
  if (sessionStatus === "active") return "进行中";
  return "待开始";
}

function formatDuration(seconds: number): string {
  if (seconds < 60) return `${seconds} 秒`;
  return `${Math.floor(seconds / 60)} 分 ${seconds % 60} 秒`;
}

const styles = StyleSheet.create({
  loading: { marginVertical: spacing.xxl },
  hero: { borderRadius: radius.xl, padding: spacing.xl, marginBottom: spacing.xl, overflow: "hidden" },
  heroTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  heroIcon: { width: 46, height: 46, borderRadius: 15, backgroundColor: colors.accent, alignItems: "center", justifyContent: "center" },
  statusBadge: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: "rgba(255,255,255,0.1)", borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: 7 },
  statusDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.accent },
  statusPaused: { backgroundColor: colors.primary },
  statusCompleted: { backgroundColor: "#62D9AC" },
  statusText: { color: "#fff", fontSize: 11, fontWeight: "700" },
  heroEn: { color: colors.accent, fontSize: 10, fontWeight: "900", letterSpacing: 1.1, marginTop: spacing.xl },
  heroTitle: { color: "#fff", fontSize: fontSize.xl, lineHeight: 36, fontWeight: "900", marginTop: 3 },
  heroPurpose: { color: "rgba(255,255,255,0.65)", fontSize: fontSize.sm, lineHeight: 21, marginTop: spacing.sm },
  heroMeta: { flexDirection: "row", flexWrap: "wrap", gap: spacing.md, marginTop: spacing.lg },
  metaItem: { flexDirection: "row", alignItems: "center", gap: 5 },
  metaText: { color: "#fff", fontSize: 11, fontWeight: "600" },
  stepsCard: { paddingTop: spacing.sm, paddingBottom: spacing.sm },
  stepRow: { flexDirection: "row", paddingVertical: spacing.md },
  stepNumber: { width: 30, height: 30, borderRadius: 10, backgroundColor: colors.secondarySoft, alignItems: "center", justifyContent: "center", marginRight: spacing.md },
  stepNumberText: { color: colors.secondaryDark, fontSize: fontSize.xs, fontWeight: "900" },
  stepCopy: { flex: 1 },
  stepText: { color: colors.text, fontSize: fontSize.sm, lineHeight: 21 },
  stepMeta: { color: colors.textMuted, fontSize: 11, marginTop: 4 },
  criteriaCard: { backgroundColor: colors.secondarySoft, borderColor: "rgba(13,159,154,0.18)" },
  criteriaTitleRow: { flexDirection: "row", alignItems: "center", gap: 7 },
  criteriaTitle: { color: colors.navy, fontSize: fontSize.sm, fontWeight: "900" },
  criteriaText: { color: colors.secondaryDark, fontSize: fontSize.sm, lineHeight: 21, marginTop: spacing.sm },
  equipment: { color: colors.textMuted, fontSize: 11, marginTop: spacing.sm },
  primaryButton: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing.sm, backgroundColor: colors.primary, borderRadius: radius.pill, paddingVertical: spacing.md + 2, marginTop: spacing.md },
  primaryText: { color: "#fff", fontSize: fontSize.sm, fontWeight: "800" },
  disabled: { opacity: 0.55 },
  liveStatus: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderBottomWidth: 1, borderBottomColor: colors.border, paddingBottom: spacing.md, marginBottom: spacing.sm },
  liveLabel: { color: colors.textMuted, fontSize: 11 },
  liveValue: { color: colors.secondaryDark, fontSize: fontSize.sm, fontWeight: "900", marginTop: 2 },
  pauseButton: { flexDirection: "row", alignItems: "center", gap: 5, backgroundColor: colors.secondarySoft, borderRadius: radius.pill, paddingHorizontal: spacing.lg, paddingVertical: 9 },
  pauseText: { color: colors.secondaryDark, fontSize: fontSize.xs, fontWeight: "800" },
  notesLabel: { color: colors.textMuted, fontSize: fontSize.xs, marginTop: spacing.md, marginBottom: spacing.xs },
  notesInput: { minHeight: 88, textAlignVertical: "top", borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, backgroundColor: colors.surfaceAlt, color: colors.text, fontSize: fontSize.sm, lineHeight: 21, padding: spacing.md },
  abandonLink: { alignSelf: "center", marginTop: spacing.lg, padding: spacing.sm },
  abandonText: { color: colors.textMuted, fontSize: fontSize.xs, fontWeight: "700", textDecorationLine: "underline" },
  abandonConfirm: { backgroundColor: "#FDECEC", borderRadius: radius.md, padding: spacing.md, marginTop: spacing.lg },
  abandonHint: { color: colors.danger, fontSize: 11, lineHeight: 17 },
  abandonRow: { flexDirection: "row", gap: spacing.md, marginTop: spacing.md },
  abandonCancel: { flex: 1, alignItems: "center", paddingVertical: spacing.sm, borderRadius: radius.pill, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  abandonCancelText: { color: colors.textMuted, fontSize: fontSize.xs, fontWeight: "700" },
  abandonConfirmButton: { flex: 1, alignItems: "center", paddingVertical: spacing.sm, borderRadius: radius.pill, backgroundColor: colors.danger },
  abandonConfirmText: { color: "#fff", fontSize: fontSize.xs, fontWeight: "800" },
  completedCard: { alignItems: "center", backgroundColor: colors.successSoft, borderColor: "rgba(21,154,108,0.18)" },
  completedIcon: { width: 60, height: 60, borderRadius: 30, backgroundColor: colors.success, alignItems: "center", justifyContent: "center" },
  completedTitle: { color: colors.navy, fontSize: fontSize.xl, fontWeight: "900", marginTop: spacing.lg },
  completedSub: { color: colors.success, fontSize: 11, fontWeight: "600", marginTop: 3 },
  resultGrid: { flexDirection: "row", alignSelf: "stretch", marginTop: spacing.xl },
  resultItem: { flex: 1, alignItems: "center" },
  resultValue: { color: colors.navy, fontSize: fontSize.lg, fontWeight: "900" },
  resultLabel: { color: colors.textMuted, fontSize: 10, marginTop: 3 },
  duration: { color: colors.textMuted, fontSize: fontSize.xs, marginTop: spacing.lg },
  savedNotes: { color: colors.text, fontSize: fontSize.sm, lineHeight: 21, fontStyle: "italic", textAlign: "center", marginTop: spacing.md },
  backLink: { color: colors.secondaryDark, fontSize: fontSize.sm, fontWeight: "800", marginTop: spacing.lg, padding: spacing.sm },
  error: { color: colors.danger, fontSize: fontSize.sm, lineHeight: 20, marginBottom: spacing.md },
});
