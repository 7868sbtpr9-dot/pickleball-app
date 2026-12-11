import { useCallback, useState } from "react";
import { Text, TouchableOpacity, StyleSheet, ActivityIndicator } from "react-native";
import { Link, useFocusEffect } from "expo-router";
import { AuthRequired } from "../../components/AuthRequired";
import { Card } from "../../components/Card";
import { Screen } from "../../components/Screen";
import { getAssessmentHistory, hasAuthToken, type AssessmentReport } from "../../services/api";
import { colors, fontSize, spacing } from "../../theme";

export default function AssessmentHistoryScreen() {
  const [items, setItems] = useState<AssessmentReport[]>([]);
  const [needsAuth, setNeedsAuth] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useFocusEffect(useCallback(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      try {
        if (!(await hasAuthToken())) {
          if (active) setNeedsAuth(true);
          return;
        }
        const history = await getAssessmentHistory();
        if (active) setItems(history);
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : "加载失败");
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => { active = false; };
  }, []));

  const latest = items[0];
  const previous = items[1];
  const delta = latest && previous ? latest.overallRating - previous.overallRating : null;
  return (
    <Screen>
      <Text style={styles.h1}>历史对比</Text>
      <Text style={styles.sub}>每次自评和实测都会生成独立快照，不覆盖旧记录。</Text>
      {loading ? <ActivityIndicator color={colors.primary} /> : null}
      {needsAuth ? <AuthRequired /> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {!needsAuth && !loading && !items.length ? (
        <Card><Text style={styles.muted}>暂无历史记录。</Text><Link href="/assessment/self" style={styles.link}>完成第一次自评</Link></Card>
      ) : null}
      {latest && previous ? (
        <Card>
          <Text style={styles.sectionTitle}>最近两次对比</Text>
          <Text style={styles.comparison}>{previous.overallRating.toFixed(1)} → {latest.overallRating.toFixed(1)}</Text>
          <Text style={styles.muted}>等级变化 {delta! > 0 ? "+" : ""}{delta!.toFixed(1)} · 可信度 {Math.round(previous.confidence * 100)}% → {Math.round(latest.confidence * 100)}%</Text>
        </Card>
      ) : null}
      {items.map((item, index) => {
        const older = items[index + 1];
        const change = older ? item.overallRating - older.overallRating : null;
        return (
          <Link key={item.id} href={{ pathname: "/assessment/report", params: { id: item.id } }} asChild>
            <TouchableOpacity>
              <Card>
                <Text style={styles.date}>{new Date(item.createdAt).toLocaleString("zh-CN")}</Text>
                <Text style={styles.rating}>{item.overallRating.toFixed(1)} <Text style={styles.status}>{item.status === "rated" ? "实测加权" : "初步推算"}</Text></Text>
                <Text style={styles.meta}>
                  {item.triggerType === "self" ? "自评" : "专项实测"} · 可信度 {Math.round(item.confidence * 100)}% · {item.ratingVersion}
                  {change !== null ? ` · 较上次 ${change > 0 ? "+" : ""}${change.toFixed(1)}` : ""}
                </Text>
              </Card>
            </TouchableOpacity>
          </Link>
        );
      })}
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.lg, paddingBottom: 80 },
  h1: { fontSize: fontSize.xl, fontWeight: "800", color: colors.text },
  sub: { color: colors.textMuted, fontSize: fontSize.sm, lineHeight: 20, marginTop: spacing.xs, marginBottom: spacing.lg },
  sectionTitle: { fontSize: fontSize.md, fontWeight: "700", color: colors.text },
  comparison: { fontSize: fontSize.xxl, fontWeight: "800", color: colors.primary, marginVertical: spacing.sm },
  date: { fontSize: fontSize.xs, color: colors.textMuted },
  rating: { fontSize: fontSize.xxl, fontWeight: "800", color: colors.text, marginVertical: spacing.xs },
  status: { fontSize: fontSize.sm, color: colors.primary, fontWeight: "600" },
  meta: { fontSize: fontSize.xs, color: colors.textMuted, lineHeight: 19 },
  muted: { color: colors.textMuted, fontSize: fontSize.sm, lineHeight: 20 },
  error: { color: colors.danger, marginBottom: spacing.md },
  link: { color: colors.primary, fontWeight: "700", marginTop: spacing.md },
});
