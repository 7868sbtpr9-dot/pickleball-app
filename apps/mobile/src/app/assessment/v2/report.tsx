import { useCallback, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Link, useFocusEffect, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { AuthRequired } from "../../../components/AuthRequired";
import { Card } from "../../../components/Card";
import { Screen } from "../../../components/Screen";
import { SectionHeader } from "../../../components/SectionHeader";
import { getAssessmentV2Session, hasAuthToken, type AssessmentV2Session } from "../../../services/api";
import { colors, fontSize, radius, shadow, spacing } from "../../../theme";

export default function AssessmentV2ReportScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [session, setSession] = useState<AssessmentV2Session | null>(null);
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
        if (!id) throw new Error("缺少评估 ID");
        const result = await getAssessmentV2Session(id);
        if (active) setSession(result);
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : "报告加载失败");
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => { active = false; };
  }, [id]));

  if (loading) {
    return <View style={styles.center}><ActivityIndicator color={colors.primary} /></View>;
  }
  if (needsAuth) {
    return <Screen><AuthRequired /></Screen>;
  }
  if (!session || !session.result) {
    return (
      <Screen>
        <Card>
          <Text style={styles.muted}>{error || (session?.status === "draft" ? "这次评估还没有生成报告" : "报告不存在")}</Text>
          <Link href="/assessment/v2" style={styles.link}>返回能力评估</Link>
        </Card>
      </Screen>
    );
  }

  const result = session.result;
  const confidence = Math.round(result.confidence * 100);
  const topCategories = [...result.categoryScores]
    .filter((item) => item.score !== null)
    .sort((a, b) => (b.score ?? 0) - (a.score ?? 0));

  return (
    <Screen>
      <LinearGradient colors={[colors.navy, colors.navyLight, "#14676B"]} style={[styles.hero, shadow.floating]}>
        <View pointerEvents="none" style={styles.heroDecoration} />
        <View style={styles.heroTop}>
          <View style={styles.heroLabelRow}>
            <Ionicons name="ribbon-outline" size={17} color={colors.accent} />
            <Text style={styles.heroLabel}>能力评估 V2.0</Text>
          </View>
          <View style={styles.statusPill}>
            <Text style={styles.statusText}>{result.status === "rated" ? "已评级" : "初步推算"}</Text>
          </View>
        </View>
        <View style={styles.ratingRow}>
          <Text style={styles.rating}>{result.overallLevel.toFixed(1)}</Text>
          <View style={styles.ratingMeta}>
            <Text style={styles.ratingCaption}>REFERENCE LEVEL</Text>
            <Text style={styles.ratingHint}>目标 {result.goalLevel?.toFixed(1) ?? "未设置"} · 下一等级 {result.nextLevel?.toFixed(1) ?? "—"}</Text>
          </View>
        </View>
        <View style={styles.confidenceRow}>
          <Text style={styles.confidenceLabel}>数据可信度</Text>
          <Text style={styles.confidenceValue}>{confidence}%</Text>
        </View>
        <View style={styles.track}><View style={[styles.progress, { width: `${confidence}%` }]} /></View>
        <Text style={styles.coverageText}>
          自评 {result.coverage.self} 项 · 实测 {result.coverage.test} 项 · 实战 {result.coverage.match} 项
        </Text>
        <Text style={styles.disclaimer}>系统推算参考等级，不代表 USA Pickleball 官方认证或 DUPR。</Text>
      </LinearGradient>

      <SectionHeader title="12 项能力分布" subtitle="0~100 分，按每类已评估技术动态归一化" />
      <Card>
        {result.categoryScores.map((category) => (
          <View key={category.categoryId} style={styles.categoryRow}>
            <View style={styles.categoryHead}>
              <Text style={styles.categoryName}>{category.nameZh}</Text>
              <Text style={[styles.categoryScore, category.score === null && styles.categoryEmpty]}>
                {category.score === null ? "未评估" : `${category.score}`}
              </Text>
            </View>
            <View style={styles.barTrack}>
              {category.score !== null ? (
                <View style={[styles.barFill, { width: `${category.score}%` }]} />
              ) : null}
            </View>
            <Text style={styles.categoryMeta}>{category.evaluated}/{category.total} 项已评估</Text>
          </View>
        ))}
      </Card>

      <SectionHeader title="优势与短板" subtitle="结合等级门槛、核心项与技术重要性排序" />
      <Card>
        <Text style={styles.blockLabel}>优势技术</Text>
        {result.strengths.length ? result.strengths.map((item) => (
          <View key={item.skillId} style={styles.listRow}>
            <Text style={styles.listName}>{item.nameZh}</Text>
            <Text style={styles.listGood}>{item.finalScore?.toFixed(1) ?? "—"}/5</Text>
          </View>
        )) : <Text style={styles.muted}>暂未形成明显优势项。</Text>}
        <Text style={[styles.blockLabel, styles.blockSpaced]}>优先改善</Text>
        {result.weaknesses.length ? result.weaknesses.map((item) => (
          <View key={item.skillId} style={styles.listRow}>
            <Text style={styles.listName}>{item.nameZh}</Text>
            <Text style={styles.listLow}>{item.finalScore?.toFixed(1) ?? "—"}/5</Text>
          </View>
        )) : <Text style={styles.muted}>当前没有显著短板。</Text>}
      </Card>

      {result.selfTestGaps.length ? (
        <>
          <SectionHeader title="自评与实测差异" subtitle="差异越大，越需要用实测校正自我认知" />
          <Card>
            {result.selfTestGaps.map((item) => (
              <View key={item.skillId} style={styles.gapRow}>
                <Text style={styles.listName}>{item.nameZh}</Text>
                <Text style={styles.gapMeta}>
                  自评 {item.selfScore} · 实测 {item.testScore} · 差 {item.gap > 0 ? "+" : ""}{item.gap}
                </Text>
              </View>
            ))}
          </Card>
        </>
      ) : null}

      <SectionHeader title="评估解读" subtitle="数据覆盖、算法与可信度说明" />
      <Card>
        {result.explanation.map((line, index) => (
          <View key={`${index}-${line}`} style={styles.analysisRow}>
            <View style={styles.analysisIndex}><Text style={styles.analysisIndexText}>{index + 1}</Text></View>
            <Text style={styles.analysisText}>{line}</Text>
          </View>
        ))}
      </Card>

      <SectionHeader title="训练目标" subtitle="短板自动关联训练库 Drill" />
      {result.trainingGoals.length ? result.trainingGoals.map((goal, index) => (
        <Card key={goal.skillId} style={styles.goalCard}>
          <View style={styles.goalTop}>
            <View style={styles.goalIndex}><Text style={styles.goalIndexText}>0{index + 1}</Text></View>
            <Text style={styles.goalTitle}>{goal.title}</Text>
          </View>
          <Text style={styles.goalDetail}>{goal.detail}</Text>
          {goal.drillIds[0] ? (
            <Link href={{ pathname: "/training/drill/[id]", params: { id: goal.drillIds[0] } }} asChild>
              <TouchableOpacity style={styles.goalLink}>
                <Text style={styles.goalLinkText}>查看训练步骤</Text>
                <Ionicons name="chevron-forward" size={14} color={colors.secondaryDark} />
              </TouchableOpacity>
            </Link>
          ) : null}
        </Card>
      )) : <Card><Text style={styles.muted}>完成更多自评或实测后会自动生成训练目标。</Text></Card>}

      {topCategories.length ? (
        <Text style={styles.footer}>
          当前最强类别：{topCategories.slice(0, 3).map((item) => `${item.nameZh} ${item.score}`).join(" · ")}
        </Text>
      ) : null}
      <View style={styles.actions}>
        <Link href="/assessment/v2" asChild>
          <TouchableOpacity style={styles.primaryButton}>
            <Ionicons name="refresh" size={17} color="#fff" />
            <Text style={styles.primaryButtonText}>再评一次</Text>
          </TouchableOpacity>
        </Link>
        <Link href="/assessment" asChild>
          <TouchableOpacity style={styles.ghostButton}><Text style={styles.ghostButtonText}>评估中心</Text></TouchableOpacity>
        </Link>
      </View>
      <Text style={styles.version}>评估版本 {result.version}</Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.bg },
  hero: { borderRadius: radius.xl, padding: spacing.xl, marginBottom: spacing.lg, overflow: "hidden" },
  heroDecoration: { position: "absolute", right: -48, top: -60, width: 190, height: 190, borderRadius: 95, borderWidth: 22, borderColor: "rgba(255,255,255,0.045)" },
  heroTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  heroLabelRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  heroLabel: { color: "rgba(255,255,255,0.76)", fontSize: fontSize.xs, fontWeight: "600" },
  statusPill: { backgroundColor: "rgba(255,255,255,0.12)", borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: 5 },
  statusText: { color: colors.accent, fontSize: 11, fontWeight: "800" },
  ratingRow: { flexDirection: "row", alignItems: "center", marginTop: spacing.md },
  rating: { color: "#fff", fontSize: 62, lineHeight: 68, fontWeight: "900", letterSpacing: -2 },
  ratingMeta: { marginLeft: spacing.lg, flex: 1 },
  ratingCaption: { color: colors.accent, fontSize: 10, fontWeight: "800", letterSpacing: 1.4 },
  ratingHint: { color: "rgba(255,255,255,0.66)", fontSize: fontSize.xs, marginTop: spacing.sm },
  confidenceRow: { flexDirection: "row", justifyContent: "space-between", marginTop: spacing.lg },
  confidenceLabel: { color: "rgba(255,255,255,0.7)", fontSize: fontSize.xs },
  confidenceValue: { color: "#fff", fontSize: fontSize.sm, fontWeight: "800" },
  track: { height: 7, backgroundColor: "rgba(255,255,255,0.14)", borderRadius: 4, marginTop: spacing.sm, overflow: "hidden" },
  progress: { height: 7, backgroundColor: colors.accent, borderRadius: 4 },
  coverageText: { color: "rgba(255,255,255,0.78)", fontSize: 11, marginTop: spacing.md },
  disclaimer: { color: "rgba(255,255,255,0.5)", fontSize: 10, marginTop: spacing.sm },
  categoryRow: { paddingVertical: spacing.sm },
  categoryHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 5 },
  categoryName: { color: colors.text, fontSize: fontSize.xs, fontWeight: "700" },
  categoryScore: { color: colors.secondaryDark, fontSize: fontSize.xs, fontWeight: "900" },
  categoryEmpty: { color: colors.textLight, fontWeight: "600" },
  barTrack: { height: 7, backgroundColor: colors.surfaceAlt, borderRadius: 4, overflow: "hidden" },
  barFill: { height: 7, backgroundColor: colors.secondary, borderRadius: 4 },
  categoryMeta: { color: colors.textLight, fontSize: 9, marginTop: 4 },
  blockLabel: { color: colors.textMuted, fontSize: 11, fontWeight: "800", marginBottom: spacing.sm },
  blockSpaced: { marginTop: spacing.lg },
  listRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 5 },
  listName: { color: colors.text, fontSize: fontSize.xs, fontWeight: "700", flex: 1 },
  listGood: { color: colors.success, fontSize: 11, fontWeight: "900" },
  listLow: { color: colors.danger, fontSize: 11, fontWeight: "900" },
  gapRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 6 },
  gapMeta: { color: colors.primaryDark, fontSize: 10, fontWeight: "700" },
  analysisRow: { flexDirection: "row", alignItems: "flex-start", paddingVertical: spacing.sm },
  analysisIndex: { width: 22, height: 22, borderRadius: 11, backgroundColor: colors.secondarySoft, alignItems: "center", justifyContent: "center", marginRight: spacing.md, marginTop: 1 },
  analysisIndexText: { color: colors.secondaryDark, fontSize: 10, fontWeight: "900" },
  analysisText: { flex: 1, color: colors.text, fontSize: fontSize.xs, lineHeight: 21 },
  goalCard: { borderLeftWidth: 3, borderLeftColor: colors.primary },
  goalTop: { flexDirection: "row", alignItems: "center" },
  goalIndex: { width: 30, height: 30, borderRadius: 10, backgroundColor: colors.primarySoft, alignItems: "center", justifyContent: "center", marginRight: spacing.md },
  goalIndexText: { color: colors.primaryDark, fontSize: 10, fontWeight: "900" },
  goalTitle: { color: colors.text, fontSize: fontSize.sm, fontWeight: "800" },
  goalDetail: { color: colors.textMuted, fontSize: fontSize.xs, lineHeight: 20, marginTop: spacing.sm },
  goalLink: { flexDirection: "row", alignItems: "center", gap: 3, alignSelf: "flex-start", marginTop: spacing.sm },
  goalLinkText: { color: colors.secondaryDark, fontSize: 11, fontWeight: "800" },
  muted: { color: colors.textMuted, fontSize: fontSize.sm, lineHeight: 21 },
  link: { color: colors.primary, fontWeight: "700", marginTop: spacing.md },
  footer: { color: colors.textMuted, fontSize: 10, lineHeight: 17, textAlign: "center", marginTop: spacing.lg },
  actions: { flexDirection: "row", gap: spacing.md, marginTop: spacing.lg },
  primaryButton: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, backgroundColor: colors.primary, borderRadius: radius.pill, paddingVertical: spacing.md },
  primaryButtonText: { color: "#fff", fontSize: fontSize.sm, fontWeight: "800" },
  ghostButton: { flex: 1, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: colors.primary, borderRadius: radius.pill, paddingVertical: spacing.md },
  ghostButtonText: { color: colors.primaryDark, fontSize: fontSize.sm, fontWeight: "800" },
  version: { color: colors.textLight, fontSize: 9, textAlign: "center", marginTop: spacing.xl },
});
