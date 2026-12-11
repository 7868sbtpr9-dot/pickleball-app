import { useCallback, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Link, useFocusEffect, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { AuthRequired } from "../../../components/AuthRequired";
import { Card } from "../../../components/Card";
import { Screen } from "../../../components/Screen";
import { SectionHeader } from "../../../components/SectionHeader";
import { getPeerAssessment, hasAuthToken, type PeerAssessmentReport } from "../../../services/api";
import { colors, fontSize, radius, shadow, spacing } from "../../../theme";

export default function PeerAssessmentReportScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [report, setReport] = useState<PeerAssessmentReport | null>(null);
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
        if (!id) throw new Error("缺少评估记录 ID");
        const result = await getPeerAssessment(id);
        if (active) setReport(result);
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
  if (!report) {
    return (
      <Screen>
        <Card>
          <Text style={styles.muted}>{error || "评估报告不存在"}</Text>
          <Link href="/assessment/peer" style={styles.link}>返回球友评估</Link>
        </Card>
      </Screen>
    );
  }

  const confidence = Math.round(report.confidence * 100);
  return (
    <Screen>
      <LinearGradient colors={[colors.navy, colors.navyLight, "#14676B"]} style={[styles.hero, shadow.floating]}>
        <View pointerEvents="none" style={styles.heroDecoration} />
        <View style={styles.heroTop}>
          <View style={styles.heroLabelRow}>
            <Ionicons name="people-outline" size={17} color={colors.accent} />
            <Text style={styles.heroLabel}>球友比赛评估</Text>
          </View>
          <View style={styles.statusPill}><Text style={styles.statusText}>比赛观察</Text></View>
        </View>
        <Text style={styles.subject}>{report.subjectName}</Text>
        <Text style={styles.matchMeta}>
          {report.matchType === "doubles" ? "双打" : "单打"}
          {report.partnerName ? ` · 搭档 ${report.partnerName}` : ""}
          {" · "}{new Date(report.playedAt).toLocaleDateString("zh-CN")}
        </Text>
        <View style={styles.ratingRow}>
          <Text style={styles.rating}>{report.overallRating.toFixed(1)}</Text>
          <View style={styles.ratingMeta}>
            <Text style={styles.ratingCaption}>REFERENCE RATING</Text>
            <Text style={styles.ratingHint}>基于单场技术表现推算</Text>
          </View>
        </View>
        <View style={styles.confidenceRow}>
          <Text style={styles.confidenceLabel}>观察可信度</Text>
          <Text style={styles.confidenceValue}>{confidence}%</Text>
        </View>
        <View style={styles.track}><View style={[styles.progress, { width: `${confidence}%` }]} /></View>
        {report.totals.attempts > 0 ? (
          <Text style={styles.totalsText}>
            本场记录 {report.totals.attempts} 次击球 · 成功 {report.totals.successes} 次 · 总成功率 {Math.round((report.totals.successRate ?? 0) * 100)}%
          </Text>
        ) : null}
        <Text style={styles.disclaimer}>仅供参考，不代表官方认证评级或 DUPR。</Text>
      </LinearGradient>

      <Card>
        <Text style={styles.sectionTitle}>比赛信息</Text>
        <View style={styles.metaRow}>
          <Text style={styles.metaLabel}>对手</Text>
          <Text style={styles.metaValue}>{report.opponentNames || "未填写"}</Text>
        </View>
        <View style={styles.metaRow}>
          <Text style={styles.metaLabel}>比分</Text>
          <Text style={styles.metaValue}>
            {report.scoreFor !== null ? `${report.scoreFor} : ${report.scoreAgainst}` : "未填写"}
          </Text>
        </View>
        <View style={styles.metaRow}>
          <Text style={styles.metaLabel}>评估时间</Text>
          <Text style={styles.metaValue}>{new Date(report.createdAt).toLocaleString("zh-CN")}</Text>
        </View>
        {report.subjectNote ? <Text style={styles.note}>现场观察：{report.subjectNote}</Text> : null}
      </Card>

      <SectionHeader title="技术分析" subtitle="由服务端按统一评级配置生成" />
      <Card style={styles.analysisCard}>
        {report.analysis.map((line, index) => (
          <View key={`${index}-${line}`} style={styles.analysisRow}>
            <View style={styles.analysisIndex}><Text style={styles.analysisIndexText}>{index + 1}</Text></View>
            <Text style={styles.analysisText}>{line}</Text>
          </View>
        ))}
      </Card>

      <SectionHeader title="各项技术评分" subtitle="1 尚未掌握 · 5 稳定发挥；有实测计数时同时显示成功率" />
      <Card>
        {report.skills.map((skill, index) => (
          <View key={skill.skillId} style={[styles.skillRow, index > 0 && styles.skillBorder]}>
            <View style={styles.skillHead}>
              <View style={styles.skillCopy}>
                <Text style={styles.skillName}>{skill.nameZh}</Text>
                <Text style={styles.skillEn}>{skill.nameEn}</Text>
                {skill.successRate !== null ? (
                  <Text style={styles.skillRate}>
                    成功率 {Math.round(skill.successRate * 100)}% · {skill.successes}/{skill.attempts} · 基准 {Math.round(skill.benchmark * 100)}%
                  </Text>
                ) : null}
              </View>
              <Text style={[styles.skillScore, skill.score >= 4 ? styles.scoreGood : skill.score <= 2 ? styles.scoreLow : null]}>
                {skill.score.toFixed(1)}/5
              </Text>
            </View>
            <View style={styles.barTrack}>
              <View
                style={[
                  styles.barFill,
                  { width: `${(skill.score / 5) * 100}%` },
                  skill.score >= 4 ? styles.barGood : skill.score <= 2 ? styles.barLow : null,
                ]}
              />
            </View>
          </View>
        ))}
      </Card>

      <SectionHeader title="亮点与优先改善" subtitle="下一场可以重点观察的方向" />
      <Card>
        <Text style={styles.blockLabel}>本场亮点</Text>
        <View style={styles.chipRow}>
          {report.strengths.length ? report.strengths.map((skill) => (
            <View key={skill.skillId} style={styles.chipGood}>
              <Text style={styles.chipGoodText}>
                {skill.nameZh} {skill.successRate !== null ? `${Math.round(skill.successRate * 100)}%` : `${skill.score.toFixed(1)}/5`}
              </Text>
            </View>
          )) : <Text style={styles.muted}>暂无达到 4 分的突出强项。</Text>}
        </View>
        <Text style={[styles.blockLabel, styles.blockLabelSpaced]}>优先改善</Text>
        {report.weaknesses.length ? report.weaknesses.map((skill) => (
          <View key={skill.skillId} style={styles.weaknessRow}>
            <Text style={styles.weaknessName}>{skill.nameZh}</Text>
            <Text style={styles.weaknessMeta}>
              {skill.successRate !== null ? `成功率 ${Math.round(skill.successRate * 100)}%（${skill.successes}/${skill.attempts}）` : `${skill.score.toFixed(1)}/5`}
              {skill.shortfall > 0 ? ` · 距门槛 ${Math.round(skill.shortfall * 100)}%` : ""}
            </Text>
          </View>
        )) : <Text style={styles.muted}>当前评分没有明显短板，可提高比赛强度再观察。</Text>}
      </Card>

      <SectionHeader title="训练目标" subtitle="按短板匹配现有训练库" />
      {report.trainingGoals.map((goal, index) => (
        <Card key={goal.skillId} style={styles.goalCard}>
          <View style={styles.goalTop}>
            <View style={styles.goalIndex}><Text style={styles.goalIndexText}>0{index + 1}</Text></View>
            <Text style={styles.goalTitle}>{goal.title}</Text>
          </View>
          <Text style={styles.goalDetail}>{goal.detail}</Text>
          {goal.drillId ? (
            <Link href={{ pathname: "/training/drill/[id]", params: { id: goal.drillId } }} asChild>
              <TouchableOpacity style={styles.goalLink}>
                <Text style={styles.goalLinkText}>查看「{goal.drillNameZh}」训练步骤</Text>
                <Ionicons name="chevron-forward" size={14} color={colors.secondaryDark} />
              </TouchableOpacity>
            </Link>
          ) : null}
        </Card>
      ))}

      <View style={styles.actions}>
        <Link href="/assessment/peer" asChild>
          <TouchableOpacity accessibilityLabel="再评估一位球友" style={styles.primaryButton}>
            <Ionicons name="add" size={18} color="#fff" />
            <Text style={styles.primaryButtonText}>再评一位</Text>
          </TouchableOpacity>
        </Link>
        <Link href="/assessment" asChild>
          <TouchableOpacity accessibilityLabel="返回评估中心" style={styles.ghostButton}>
            <Text style={styles.ghostButtonText}>返回评估中心</Text>
          </TouchableOpacity>
        </Link>
      </View>
      <Text style={styles.footer}>评级版本 {report.ratingVersion} · 单场观察会随样本增加而更准确。</Text>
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
  subject: { color: "#fff", fontSize: fontSize.lg, lineHeight: 27, fontWeight: "800", marginTop: spacing.md },
  matchMeta: { color: "rgba(255,255,255,0.62)", fontSize: fontSize.xs, marginTop: 3 },
  ratingRow: { flexDirection: "row", alignItems: "center", marginTop: spacing.md },
  rating: { color: "#fff", fontSize: 60, lineHeight: 66, fontWeight: "900", letterSpacing: -2 },
  ratingMeta: { marginLeft: spacing.lg, flex: 1 },
  ratingCaption: { color: colors.accent, fontSize: 10, fontWeight: "800", letterSpacing: 1.4 },
  ratingHint: { color: "rgba(255,255,255,0.66)", fontSize: fontSize.xs, marginTop: spacing.sm },
  confidenceRow: { flexDirection: "row", justifyContent: "space-between", marginTop: spacing.lg },
  confidenceLabel: { color: "rgba(255,255,255,0.7)", fontSize: fontSize.xs },
  confidenceValue: { color: "#fff", fontSize: fontSize.sm, fontWeight: "800" },
  track: { height: 7, backgroundColor: "rgba(255,255,255,0.14)", borderRadius: 4, marginTop: spacing.sm, overflow: "hidden" },
  progress: { height: 7, backgroundColor: colors.accent, borderRadius: 4 },
  totalsText: { color: "rgba(255,255,255,0.78)", fontSize: 11, lineHeight: 17, marginTop: spacing.md },
  disclaimer: { color: "rgba(255,255,255,0.5)", fontSize: 10, marginTop: spacing.md },
  sectionTitle: { color: colors.text, fontSize: fontSize.md, fontWeight: "800", marginBottom: spacing.sm },
  metaRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 5 },
  metaLabel: { color: colors.textMuted, fontSize: fontSize.xs },
  metaValue: { color: colors.text, fontSize: fontSize.xs, fontWeight: "700", flexShrink: 1, textAlign: "right", marginLeft: spacing.lg },
  note: { color: colors.textMuted, fontSize: fontSize.xs, lineHeight: 19, marginTop: spacing.md, backgroundColor: colors.surfaceAlt, borderRadius: radius.sm, padding: spacing.md },
  analysisCard: { backgroundColor: colors.surface },
  analysisRow: { flexDirection: "row", alignItems: "flex-start", paddingVertical: spacing.sm },
  analysisIndex: { width: 22, height: 22, borderRadius: 11, backgroundColor: colors.secondarySoft, alignItems: "center", justifyContent: "center", marginRight: spacing.md, marginTop: 1 },
  analysisIndexText: { color: colors.secondaryDark, fontSize: 10, fontWeight: "900" },
  analysisText: { flex: 1, color: colors.text, fontSize: fontSize.xs, lineHeight: 21 },
  skillRow: { paddingVertical: spacing.md },
  skillBorder: { borderTopWidth: 1, borderTopColor: colors.border },
  skillHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 7 },
  skillCopy: { flex: 1 },
  skillName: { color: colors.text, fontSize: fontSize.sm, fontWeight: "700" },
  skillEn: { color: colors.textMuted, fontSize: 10, marginTop: 2 },
  skillRate: { color: colors.secondaryDark, fontSize: 10, fontWeight: "600", marginTop: 3 },
  skillScore: { color: colors.text, fontSize: fontSize.sm, fontWeight: "900" },
  scoreGood: { color: colors.success },
  scoreLow: { color: colors.danger },
  barTrack: { height: 7, backgroundColor: colors.surfaceAlt, borderRadius: 4, overflow: "hidden" },
  barFill: { height: 7, backgroundColor: colors.secondary, borderRadius: 4 },
  barGood: { backgroundColor: colors.success },
  barLow: { backgroundColor: colors.primary },
  blockLabel: { color: colors.textMuted, fontSize: 11, fontWeight: "800", marginBottom: spacing.sm },
  blockLabelSpaced: { marginTop: spacing.lg },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  chipGood: { backgroundColor: colors.successSoft, borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: 6 },
  chipGoodText: { color: colors.success, fontSize: 11, fontWeight: "800" },
  weaknessRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 6 },
  weaknessName: { color: colors.text, fontSize: fontSize.xs, fontWeight: "700" },
  weaknessMeta: { color: colors.danger, fontSize: 11, fontWeight: "700" },
  goalCard: { borderLeftWidth: 3, borderLeftColor: colors.primary },
  goalTop: { flexDirection: "row", alignItems: "center" },
  goalIndex: { width: 30, height: 30, borderRadius: 10, backgroundColor: colors.primarySoft, alignItems: "center", justifyContent: "center", marginRight: spacing.md },
  goalIndexText: { color: colors.primaryDark, fontSize: 10, fontWeight: "900" },
  goalTitle: { color: colors.text, fontSize: fontSize.sm, fontWeight: "800" },
  goalDetail: { color: colors.textMuted, fontSize: fontSize.xs, lineHeight: 20, marginTop: spacing.sm },
  goalLink: { flexDirection: "row", alignItems: "center", gap: 3, alignSelf: "flex-start", marginTop: spacing.sm },
  goalLinkText: { color: colors.secondaryDark, fontSize: 11, fontWeight: "800" },
  actions: { flexDirection: "row", gap: spacing.md, marginTop: spacing.lg },
  primaryButton: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, backgroundColor: colors.primary, borderRadius: radius.pill, paddingVertical: spacing.md },
  primaryButtonText: { color: "#fff", fontSize: fontSize.sm, fontWeight: "800" },
  ghostButton: { flex: 1, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: colors.primary, borderRadius: radius.pill, paddingVertical: spacing.md },
  ghostButtonText: { color: colors.primaryDark, fontSize: fontSize.sm, fontWeight: "800" },
  muted: { color: colors.textMuted, fontSize: fontSize.sm, lineHeight: 21 },
  link: { color: colors.primary, fontWeight: "700", marginTop: spacing.md },
  footer: { color: colors.textMuted, fontSize: 10, lineHeight: 17, textAlign: "center", marginTop: spacing.xl },
});
