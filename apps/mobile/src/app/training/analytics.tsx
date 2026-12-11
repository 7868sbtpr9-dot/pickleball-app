import { useCallback, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Link, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { AuthRequired } from "../../components/AuthRequired";
import { Card } from "../../components/Card";
import { Screen } from "../../components/Screen";
import { SectionHeader } from "../../components/SectionHeader";
import { colors, fontSize, radius, shadow, spacing } from "../../theme";
import { getTrainingAnalytics, getTrainingSessions, hasAuthToken, type TrainingAnalytics, type TrainingSession } from "../../services/api";

export default function TrainingAnalyticsScreen() {
  const [rangeDays, setRangeDays] = useState(30);
  const [analytics, setAnalytics] = useState<TrainingAnalytics | null>(null);
  const [recentSessions, setRecentSessions] = useState<TrainingSession[]>([]);
  const [needsAuth, setNeedsAuth] = useState(false);
  const [loading, setLoading] = useState(true);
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
        const [result, sessions] = await Promise.all([getTrainingAnalytics(rangeDays), getTrainingSessions()]);
        if (active) {
          setNeedsAuth(false);
          setAnalytics(result);
          setRecentSessions(sessions.filter((session) => session.status === "completed").slice(0, 5));
        }
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : "分析加载失败");
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => { active = false; };
  }, [rangeDays]));

  const ratingChange = analytics?.ratingChange;
  return (
    <Screen>
      <LinearGradient colors={[colors.navy, colors.navyLight, "#14676B"]} style={[styles.hero, shadow.floating]}>
        <View pointerEvents="none" style={styles.heroLine} />
        <View style={styles.heroTop}>
          <View style={styles.heroIcon}><Ionicons name="trending-up" size={25} color={colors.navy} /></View>
          <View style={styles.rangePill}><Text style={styles.rangePillText}>近 {rangeDays} 天</Text></View>
        </View>
        <Text style={styles.heroEyebrow}>PROGRESS, MEASURED</Text>
        <Text style={styles.heroTitle}>进步，有据可循</Text>
        <Text style={styles.heroSub}>能力快照与每一次有效训练共同构成趋势，不用单次状态定义自己。</Text>
        <View style={styles.ratingRow}>
          <View>
            <Text style={styles.ratingLabel}>参考等级变化</Text>
            <Text style={styles.ratingValue}>{ratingChange ? signed(ratingChange.change, 1) : "—"}</Text>
          </View>
          <View style={styles.ratingScale}>
            <Text style={styles.ratingScaleText}>{ratingChange ? `${ratingChange.first.toFixed(1)} → ${ratingChange.latest.toFixed(1)}` : "完成评估后建立基线"}</Text>
            <Text style={styles.ratingScaleHint}>评级仍由服务端按保存版本计算</Text>
          </View>
        </View>
      </LinearGradient>

      <View style={styles.rangeSwitch}>
        {[7, 30, 90].map((days) => (
          <TouchableOpacity key={days} style={[styles.rangeButton, rangeDays === days && styles.rangeActive]} onPress={() => setRangeDays(days)}>
            <Text style={[styles.rangeText, rangeDays === days && styles.rangeTextActive]}>{days} 天</Text>
          </TouchableOpacity>
        ))}
      </View>
      {loading ? <ActivityIndicator color={colors.primary} style={styles.loading} /> : null}
      {needsAuth ? <AuthRequired /> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {!loading && !needsAuth && analytics ? (
        <>
          <View style={styles.metricGrid}>
            <Metric icon="checkmark-circle-outline" value={`${analytics.completedSessions}/${analytics.totalSessions}`} label="完成训练" color={colors.primary} bg={colors.primarySoft} />
            <Metric icon="time-outline" value={`${Math.round(analytics.totalDurationMin)}m`} label="有效时长" color={colors.blue} bg={colors.blueSoft} />
            <Metric icon="repeat-outline" value={String(analytics.totalReps)} label="完成次数" color={colors.secondaryDark} bg={colors.secondarySoft} />
            <Metric icon="speedometer-outline" value={analytics.overallSuccessRate === null ? "—" : `${Math.round(analytics.overallSuccessRate * 100)}%`} label="总成功率" color={colors.warning} bg={colors.accentSoft} />
          </View>

          {!analytics.completedSessions ? (
            <Card style={styles.emptyCard}>
              <Ionicons name="fitness-outline" size={34} color={colors.primary} />
              <Text style={styles.emptyTitle}>第一份训练趋势，从打卡开始</Text>
              <Text style={styles.emptyText}>完成训练后，这里会展示有效时长、次数和成功率变化。</Text>
              <Link href="/training" style={styles.primaryLink}>去选择训练</Link>
            </Card>
          ) : null}

          {analytics.focusSkill || analytics.mostImprovedSkill ? (
            <View style={styles.insightGrid}>
              {analytics.mostImprovedSkill ? (
                <Card style={styles.improvedCard}>
                  <Ionicons name="arrow-up-circle" size={24} color={colors.success} />
                  <Text style={styles.insightLabel}>进步最大</Text>
                  <Text style={styles.insightName}>{analytics.mostImprovedSkill.skillNameZh}</Text>
                  <Text style={styles.insightEn}>{analytics.mostImprovedSkill.skillNameEn}</Text>
                </Card>
              ) : null}
              {analytics.focusSkill ? (
                <Card style={styles.focusCard}>
                  <Ionicons name="locate-outline" size={24} color={colors.primary} />
                  <Text style={styles.insightLabel}>下一重点</Text>
                  <Text style={styles.insightName}>{analytics.focusSkill.skillNameZh}</Text>
                  <Text style={styles.insightEn}>{analytics.focusSkill.skillNameEn}</Text>
                </Card>
              ) : null}
            </View>
          ) : null}
          {analytics.focusSkill ? <Text style={styles.focusReason}>{analytics.focusSkill.reason}</Text> : null}

          <SectionHeader title="能力变化" subtitle="比较时间范围内历次评估的同动作平均分（1~5）" />
          <Card>
            {analytics.abilityChanges.length ? analytics.abilityChanges.map((item, index) => (
              <View key={item.skillId} style={[styles.abilityRow, index > 0 && styles.rowBorder]}>
                <View style={styles.abilityCopy}>
                  <Text style={styles.abilityName}>{item.skillNameZh}</Text>
                  <Text style={styles.abilityEn}>{item.skillNameEn} · {item.sampleSize} 次快照</Text>
                </View>
                <Text style={styles.abilityScores}>{item.firstScore.toFixed(1)} → {item.latestScore.toFixed(1)}</Text>
                <View style={[styles.changeBadge, item.change > 0 && styles.changePositive, item.change < 0 && styles.changeNegative]}>
                  <Text style={[styles.changeText, item.change > 0 && styles.changeTextPositive, item.change < 0 && styles.changeTextNegative]}>{signed(item.change, 1)}</Text>
                </View>
              </View>
            )) : <Text style={styles.muted}>当前时间范围内还没有能力快照。</Text>}
          </Card>

          <SectionHeader title="训练成功率趋势" subtitle="按完成时间排序；总成功率按次数加权" />
          {analytics.successTrends.length ? analytics.successTrends.map((trend) => (
            <Card key={trend.skillId} style={styles.trendCard}>
              <View style={styles.trendHeader}>
                <View style={styles.abilityCopy}>
                  <Text style={styles.abilityName}>{trend.skillNameZh}</Text>
                  <Text style={styles.abilityEn}>{trend.skillNameEn} · {trend.points.length} 次完成</Text>
                </View>
                <Text style={[styles.trendChange, trend.change > 0 && styles.changeTextPositive]}>{trend.points.length > 1 ? `${signed(trend.change * 100, 0)} pp` : "首个基线"}</Text>
              </View>
              <View style={styles.barRow}>
                <Text style={styles.barLabel}>首次</Text>
                <View style={styles.barTrack}><View style={[styles.barFill, styles.barFirst, { width: `${Math.round(trend.firstSuccessRate * 100)}%` }]} /></View>
                <Text style={styles.barValue}>{Math.round(trend.firstSuccessRate * 100)}%</Text>
              </View>
              <View style={styles.barRow}>
                <Text style={styles.barLabel}>最近</Text>
                <View style={styles.barTrack}><View style={[styles.barFill, { width: `${Math.round(trend.latestSuccessRate * 100)}%` }]} /></View>
                <Text style={styles.barValue}>{Math.round(trend.latestSuccessRate * 100)}%</Text>
              </View>
              <Text style={styles.trendMeta}>累计 {trend.successfulReps}/{trend.totalReps} 次成功 · 最近记录 {trend.points[trend.points.length - 1].completedAt.slice(0, 10)}</Text>
            </Card>
          )) : (
            <Card><Text style={styles.muted}>完成一次训练打卡后，将在这里建立成功率基线。</Text></Card>
          )}

          <SectionHeader title="最近训练记录" subtitle="最近 5 次已完成打卡" />
          <Card style={styles.recordCard}>
            {recentSessions.length ? recentSessions.map((session, index) => (
              <View key={session.id} style={[styles.recordRow, index > 0 && styles.rowBorder]}>
                <View style={styles.recordIcon}><Ionicons name="checkmark" size={15} color="#fff" /></View>
                <View style={styles.abilityCopy}>
                  <Text style={styles.recordName}>{session.drill.nameZh}</Text>
                  <Text style={styles.recordMeta}>
                    {session.endedAt?.slice(0, 10)} · {session.successfulReps}/{session.completedReps} 次 · 感受 {session.subjectiveRating}/5
                  </Text>
                </View>
                <Text style={styles.recordRate}>{Math.round(session.successfulReps / session.completedReps * 100)}%</Text>
              </View>
            )) : <Text style={styles.muted}>还没有已完成的训练记录。</Text>}
          </Card>

          <Link href="/training" asChild>
            <TouchableOpacity style={styles.nextButton}><Ionicons name="sparkles-outline" size={19} color="#fff" /><Text style={styles.nextButtonText}>回到训练中心，继续改善</Text></TouchableOpacity>
          </Link>
        </>
      ) : null}
    </Screen>
  );
}

function Metric({ icon, value, label, color, bg }: { icon: keyof typeof Ionicons.glyphMap; value: string; label: string; color: string; bg: string }) {
  return (
    <View style={[styles.metricCard, { backgroundColor: bg }]}>
      <Ionicons name={icon} size={21} color={color} />
      <Text style={[styles.metricValue, { color }]}>{value}</Text>
      <Text style={styles.metricLabel}>{label}</Text>
    </View>
  );
}

function signed(value: number, digits: number): string {
  return `${value > 0 ? "+" : ""}${value.toFixed(digits)}`;
}

const styles = StyleSheet.create({
  hero: { borderRadius: radius.xl, padding: spacing.xl, overflow: "hidden", marginBottom: spacing.lg },
  heroLine: { position: "absolute", width: 180, height: 90, borderWidth: 1, borderColor: "rgba(255,255,255,0.08)", right: -30, top: 50, transform: [{ rotate: "-18deg" }] },
  heroTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  heroIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: colors.accent, alignItems: "center", justifyContent: "center" },
  rangePill: { backgroundColor: "rgba(255,255,255,0.1)", borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: 6 },
  rangePillText: { color: colors.accent, fontSize: 11, fontWeight: "800" },
  heroEyebrow: { color: colors.accent, fontSize: 9, fontWeight: "900", letterSpacing: 1.7, marginTop: spacing.xl },
  heroTitle: { color: "#fff", fontSize: fontSize.xl, fontWeight: "900", marginTop: 4 },
  heroSub: { color: "rgba(255,255,255,0.62)", fontSize: fontSize.xs, lineHeight: 19, marginTop: spacing.sm },
  ratingRow: { flexDirection: "row", alignItems: "center", backgroundColor: "rgba(5,24,39,0.24)", borderRadius: radius.md, padding: spacing.lg, marginTop: spacing.xl },
  ratingLabel: { color: "rgba(255,255,255,0.58)", fontSize: 10 },
  ratingValue: { color: colors.accent, fontSize: 32, lineHeight: 38, fontWeight: "900" },
  ratingScale: { flex: 1, alignItems: "flex-end" },
  ratingScaleText: { color: "#fff", fontSize: fontSize.md, fontWeight: "800" },
  ratingScaleHint: { color: "rgba(255,255,255,0.45)", fontSize: 9, marginTop: 4 },
  rangeSwitch: { flexDirection: "row", gap: spacing.sm, marginBottom: spacing.lg },
  rangeButton: { flex: 1, alignItems: "center", paddingVertical: 10, borderRadius: radius.pill, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  rangeActive: { backgroundColor: colors.navy, borderColor: colors.navy },
  rangeText: { color: colors.textMuted, fontSize: fontSize.xs, fontWeight: "700" },
  rangeTextActive: { color: "#fff" },
  loading: { marginVertical: spacing.xxl },
  metricGrid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.md, marginBottom: spacing.xl },
  metricCard: { width: "48%", flexGrow: 1, minWidth: 145, borderRadius: radius.lg, padding: spacing.lg },
  metricValue: { fontSize: fontSize.xl, fontWeight: "900", marginTop: spacing.sm },
  metricLabel: { color: colors.textMuted, fontSize: 11, marginTop: 2 },
  emptyCard: { alignItems: "center" },
  emptyTitle: { color: colors.navy, fontSize: fontSize.md, fontWeight: "900", marginTop: spacing.md },
  emptyText: { color: colors.textMuted, fontSize: fontSize.sm, lineHeight: 21, textAlign: "center", marginTop: spacing.sm },
  primaryLink: { backgroundColor: colors.primary, color: "#fff", overflow: "hidden", borderRadius: radius.pill, paddingHorizontal: spacing.xl, paddingVertical: spacing.md, fontWeight: "800", marginTop: spacing.lg },
  insightGrid: { flexDirection: "row", gap: spacing.md },
  improvedCard: { flex: 1, backgroundColor: colors.successSoft, borderColor: "rgba(21,154,108,0.18)" },
  focusCard: { flex: 1, backgroundColor: colors.primarySoft, borderColor: "#FFD8C7" },
  insightLabel: { color: colors.textMuted, fontSize: 10, fontWeight: "700", marginTop: spacing.sm },
  insightName: { color: colors.navy, fontSize: fontSize.sm, fontWeight: "900", marginTop: 3 },
  insightEn: { color: colors.textMuted, fontSize: 9, marginTop: 2 },
  focusReason: { color: colors.textMuted, fontSize: fontSize.xs, lineHeight: 19, marginTop: -spacing.sm, marginBottom: spacing.xl },
  abilityRow: { flexDirection: "row", alignItems: "center", paddingVertical: spacing.md },
  rowBorder: { borderTopWidth: 1, borderTopColor: colors.border },
  abilityCopy: { flex: 1 },
  abilityName: { color: colors.text, fontSize: fontSize.sm, fontWeight: "800" },
  abilityEn: { color: colors.textMuted, fontSize: 10, marginTop: 2 },
  abilityScores: { color: colors.textMuted, fontSize: fontSize.xs, fontWeight: "600", marginHorizontal: spacing.sm },
  changeBadge: { minWidth: 45, alignItems: "center", backgroundColor: colors.surfaceAlt, borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 5 },
  changePositive: { backgroundColor: colors.successSoft },
  changeNegative: { backgroundColor: "#FDECEC" },
  changeText: { color: colors.textMuted, fontSize: 11, fontWeight: "900" },
  changeTextPositive: { color: colors.success },
  changeTextNegative: { color: colors.danger },
  trendCard: { borderLeftWidth: 3, borderLeftColor: colors.secondary },
  trendHeader: { flexDirection: "row", alignItems: "center", marginBottom: spacing.lg },
  trendChange: { color: colors.textMuted, fontSize: fontSize.xs, fontWeight: "900" },
  barRow: { flexDirection: "row", alignItems: "center", marginVertical: 6 },
  barLabel: { width: 34, color: colors.textMuted, fontSize: 10 },
  barTrack: { flex: 1, height: 9, borderRadius: 5, backgroundColor: colors.border, overflow: "hidden", marginHorizontal: spacing.sm },
  barFill: { height: 9, borderRadius: 5, backgroundColor: colors.secondary },
  barFirst: { backgroundColor: colors.textLight },
  barValue: { width: 38, textAlign: "right", color: colors.text, fontSize: 11, fontWeight: "800" },
  trendMeta: { color: colors.textMuted, fontSize: 10, lineHeight: 16, marginTop: spacing.md },
  recordCard: { paddingTop: spacing.sm, paddingBottom: spacing.sm },
  recordRow: { flexDirection: "row", alignItems: "center", paddingVertical: spacing.md },
  recordIcon: { width: 26, height: 26, borderRadius: 13, backgroundColor: colors.success, alignItems: "center", justifyContent: "center", marginRight: spacing.md },
  recordName: { color: colors.text, fontSize: fontSize.sm, fontWeight: "800" },
  recordMeta: { color: colors.textMuted, fontSize: 10, marginTop: 3 },
  recordRate: { color: colors.secondaryDark, fontSize: fontSize.sm, fontWeight: "900", marginLeft: spacing.sm },
  nextButton: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing.sm, backgroundColor: colors.primary, borderRadius: radius.pill, paddingVertical: spacing.md + 2, marginTop: spacing.sm },
  nextButtonText: { color: "#fff", fontSize: fontSize.sm, fontWeight: "800" },
  muted: { color: colors.textMuted, fontSize: fontSize.sm, lineHeight: 21 },
  error: { color: colors.danger, fontSize: fontSize.sm, lineHeight: 20, marginBottom: spacing.md },
});
