import { useCallback, useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator } from "react-native";
import { Link, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { AuthRequired } from "../../components/AuthRequired";
import { Card } from "../../components/Card";
import { RatingSummary } from "../../components/RatingSummary";
import { Screen } from "../../components/Screen";
import { SectionHeader } from "../../components/SectionHeader";
import { getAssessmentHistory, hasAuthToken, type AssessmentReport } from "../../services/api";
import { colors, fontSize, radius, spacing } from "../../theme";

const actions = [
  { href: "/assessment/v2", icon: "ribbon-outline", title: "能力自评 V2.0", text: "12 类 115 项 · 分步评估", bg: colors.primarySoft, color: colors.primary },
  { href: "/assessment/v2", icon: "clipboard-outline", title: "专项实测", text: "14 项标准测试（V2）", bg: colors.secondarySoft, color: colors.secondary },
  { href: "/assessment/peer", icon: "people-outline", title: "给球友评估", text: "记录一场比赛的技术表现", bg: colors.successSoft, color: colors.success },
  { href: "/assessment/report", icon: "analytics-outline", title: "旧版报告", text: "8 项旧数据只读", bg: colors.blueSoft, color: colors.blue },
  { href: "/assessment/history", icon: "time-outline", title: "旧版历史", text: "8 项旧数据对比", bg: colors.accentSoft, color: colors.warning },
] as const;

export default function AssessmentScreen() {
  const [history, setHistory] = useState<AssessmentReport[]>([]);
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
        const items = await getAssessmentHistory();
        if (active) {
          setHistory(items);
          setNeedsAuth(false);
        }
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : "加载失败");
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => { active = false; };
  }, []));

  const latest = history[0];
  return (
    <Screen>
      <View style={styles.pageHeader}>
        <Text style={styles.eyebrow}>ABILITY CENTER</Text>
        <Text style={styles.h1}>看见短板，更看见进步</Text>
        <Text style={styles.sub}>自评与标准化实测共同推算，每次结果都可追溯、可重算。</Text>
      </View>
      {loading ? <ActivityIndicator color={colors.primary} style={styles.loading} /> : null}
      {needsAuth ? <AuthRequired /> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {!needsAuth && latest ? (
        <>
          <RatingSummary report={latest} />
          <SectionHeader title="当前优先改善" subtitle="距离下一等级的关键能力门槛" />
          <Card>
            {latest.weaknesses.length ? latest.weaknesses.slice(0, 3).map((item, index) => (
              <View key={item.skillId} style={[styles.weaknessRow, index > 0 && styles.weaknessBorder]}>
                <View style={styles.weaknessIndex}><Text style={styles.weaknessIndexText}>{index + 1}</Text></View>
                <View style={styles.weaknessCopy}>
                  <Text style={styles.weaknessName}>{item.skillNameZh}</Text>
                  <Text style={styles.weaknessEn}>{item.skillNameEn}</Text>
                </View>
                <View style={styles.gapBadge}><Text style={styles.weaknessValue}>差距 {Math.round(item.shortfall * 100)}%</Text></View>
              </View>
            )) : <Text style={styles.muted}>当前已保存数据未发现下一等级关键短板。</Text>}
          </Card>
        </>
      ) : null}
      {!needsAuth && !loading && !latest ? (
        <Card style={styles.emptyCard}>
          <View style={styles.emptyIcon}><Ionicons name="compass-outline" size={30} color={colors.primary} /></View>
          <Text style={styles.emptyTitle}>建立你的第一份能力档案</Text>
          <Text style={styles.muted}>先完成一次完整自评，再添加专项实测来提高可信度。</Text>
        </Card>
      ) : null}
      {!needsAuth ? (
        <>
          <SectionHeader title="评估工具" subtitle="从了解现状，到持续追踪成长" />
          <View style={styles.grid}>
            {actions.map((action) => (
              <Link key={action.href} href={action.href} asChild>
                <TouchableOpacity style={styles.action}>
                  <View style={[styles.actionIcon, { backgroundColor: action.bg }]}>
                    <Ionicons name={action.icon} size={25} color={action.color} />
                  </View>
                  <View style={styles.actionCopy}>
                    <Text style={styles.actionTitle}>{action.title}</Text>
                    <Text style={styles.actionText}>{action.text}</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={colors.textLight} />
                </TouchableOpacity>
              </Link>
            ))}
          </View>
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  pageHeader: { marginBottom: spacing.xl, paddingTop: spacing.sm },
  eyebrow: { color: colors.secondaryDark, fontSize: 10, fontWeight: "900", letterSpacing: 1.8 },
  h1: { fontSize: fontSize.xl, lineHeight: 36, fontWeight: "900", color: colors.navy, letterSpacing: -0.8, marginTop: 3 },
  sub: { fontSize: fontSize.sm, color: colors.textMuted, lineHeight: 21, marginTop: spacing.xs },
  loading: { marginVertical: spacing.lg },
  muted: { color: colors.textMuted, fontSize: fontSize.sm, lineHeight: 21 },
  error: { color: colors.danger, marginBottom: spacing.md },
  weaknessRow: { flexDirection: "row", alignItems: "center", paddingVertical: spacing.sm },
  weaknessBorder: { borderTopWidth: 1, borderTopColor: colors.border },
  weaknessIndex: { width: 32, height: 32, borderRadius: 11, backgroundColor: colors.primarySoft, alignItems: "center", justifyContent: "center", marginRight: spacing.md },
  weaknessIndexText: { color: colors.primaryDark, fontSize: fontSize.xs, fontWeight: "900" },
  weaknessCopy: { flex: 1 },
  weaknessName: { color: colors.text, fontSize: fontSize.sm, fontWeight: "700" },
  weaknessEn: { color: colors.textMuted, fontSize: 11, marginTop: 2 },
  gapBadge: { backgroundColor: colors.accentSoft, borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 5 },
  weaknessValue: { color: colors.warning, fontSize: 10, fontWeight: "800" },
  emptyCard: { alignItems: "center", paddingVertical: spacing.xl },
  emptyIcon: { width: 58, height: 58, borderRadius: 20, backgroundColor: colors.primarySoft, alignItems: "center", justifyContent: "center", marginBottom: spacing.md },
  emptyTitle: { color: colors.text, fontSize: fontSize.md, fontWeight: "800", marginBottom: spacing.sm },
  grid: { gap: spacing.md },
  action: { flexDirection: "row", alignItems: "center", backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: spacing.lg },
  actionIcon: { width: 48, height: 48, borderRadius: 16, alignItems: "center", justifyContent: "center", marginRight: spacing.md },
  actionCopy: { flex: 1 },
  actionTitle: { color: colors.text, fontWeight: "800", fontSize: fontSize.md },
  actionText: { color: colors.textMuted, fontSize: fontSize.xs, lineHeight: 18, marginTop: 2 },
});
