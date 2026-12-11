import { useCallback, useState } from "react";
import { Text, TouchableOpacity, StyleSheet, ActivityIndicator } from "react-native";
import { Link, useFocusEffect, useLocalSearchParams } from "expo-router";
import { SKILLS } from "@pickleball/core";
import { AuthRequired } from "../../components/AuthRequired";
import { Card } from "../../components/Card";
import { Screen } from "../../components/Screen";
import { RatingSummary } from "../../components/RatingSummary";
import {
  getAssessmentHistory,
  getAssessmentReport,
  hasAuthToken,
  recalculateAssessment,
  type AssessmentReport,
} from "../../services/api";
import { colors, fontSize, radius, spacing } from "../../theme";

export default function AssessmentReportScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const [report, setReport] = useState<AssessmentReport | null>(null);
  const [needsAuth, setNeedsAuth] = useState(false);
  const [loading, setLoading] = useState(true);
  const [recalculating, setRecalculating] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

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
        const result = params.id ? await getAssessmentReport(params.id) : (await getAssessmentHistory())[0] ?? null;
        if (active) setReport(result);
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : "加载失败");
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => { active = false; };
  }, [params.id]));

  const recalculate = async () => {
    if (!report) return;
    setRecalculating(true);
    setMessage("");
    try {
      const result = await recalculateAssessment(report.id);
      setReport(result);
      setMessage(`已按 ${result.ratingVersion} 的保存配置重新核算。`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "重算失败");
    } finally {
      setRecalculating(false);
    }
  };

  const selfCount = report?.inputs.filter((input) => input.source === "self").length ?? 0;
  return (
    <Screen>
      <Text style={styles.h1}>能力报告</Text>
      {loading ? <ActivityIndicator color={colors.primary} style={styles.loading} /> : null}
      {needsAuth ? <AuthRequired /> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {!needsAuth && !loading && !report ? (
        <Card><Text style={styles.muted}>还没有能力报告，请先完成一次自评。</Text><Link href="/assessment/self" style={styles.link}>开始自评</Link></Card>
      ) : null}
      {report ? (
        <>
          <RatingSummary report={report} />
          <Card>
            <Text style={styles.sectionTitle}>数据依据</Text>
            <Text style={styles.row}>自评 {selfCount} 项 · 专项实测 {report.testResultCount} 个动作</Text>
            <Text style={styles.row}>触发方式：{report.triggerType === "self" ? "提交自评" : "保存专项实测"}</Text>
            <Text style={styles.muted}>实测权重、关键门槛与短板封顶均在服务端按 {report.ratingVersion} 执行。</Text>
          </Card>
          <Card>
            <Text style={styles.sectionTitle}>短板与下一等级门槛</Text>
            {report.weaknesses.length ? report.weaknesses.map((item) => (
              <Text key={item.skillId} style={styles.weakness}>{item.skillNameZh}（{item.skillNameEn}）：差距 {Math.round(item.shortfall * 100)}%</Text>
            )) : <Text style={styles.muted}>当前没有未达标的关键动作。</Text>}
          </Card>
          <Card>
            <Text style={styles.sectionTitle}>已达到的关键动作</Text>
            <Text style={styles.row}>{report.keySkillsMet.length ? report.keySkillsMet.map(skillLabel).join("、") : "暂无"}</Text>
          </Card>
          <Card>
            <Text style={styles.sectionTitle}>评级解释</Text>
            {report.explanation.map((line, index) => <Text key={`${index}-${line}`} style={styles.explanation}>{index + 1}. {line}</Text>)}
          </Card>
          {message ? <Text style={styles.message}>{message}</Text> : null}
          <TouchableOpacity style={styles.secondaryButton} disabled={recalculating} onPress={recalculate}>
            <Text style={styles.secondaryText}>{recalculating ? "重算中…" : "按保存版本重新核算"}</Text>
          </TouchableOpacity>
          <Link href="/assessment/tests" style={styles.primaryLink}>添加专项实测</Link>
        </>
      ) : null}
    </Screen>
  );
}

function skillLabel(id: string): string {
  const skill = SKILLS.find((item) => item.id === id);
  return skill ? `${skill.nameZh}（${skill.nameEn}）` : id;
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.lg, paddingBottom: 80 },
  h1: { fontSize: fontSize.xl, fontWeight: "800", color: colors.text, marginBottom: spacing.lg },
  loading: { marginVertical: spacing.xl },
  sectionTitle: { fontSize: fontSize.md, fontWeight: "700", color: colors.text, marginBottom: spacing.sm },
  row: { color: colors.text, fontSize: fontSize.sm, lineHeight: 22 },
  muted: { color: colors.textMuted, fontSize: fontSize.sm, lineHeight: 20, marginTop: spacing.sm },
  weakness: { color: colors.text, fontSize: fontSize.sm, lineHeight: 24 },
  explanation: { color: colors.text, fontSize: fontSize.sm, lineHeight: 22, marginBottom: spacing.sm },
  error: { color: colors.danger, marginBottom: spacing.md },
  message: { color: colors.success, marginVertical: spacing.sm },
  secondaryButton: { borderWidth: 1, borderColor: colors.primary, borderRadius: radius.pill, paddingVertical: spacing.md, alignItems: "center", marginTop: spacing.sm },
  secondaryText: { color: colors.primary, fontWeight: "700" },
  primaryLink: { backgroundColor: colors.primary, color: "#fff", overflow: "hidden", borderRadius: radius.pill, paddingVertical: spacing.md, textAlign: "center", fontWeight: "700", marginTop: spacing.md },
  link: { color: colors.primary, fontWeight: "700", marginTop: spacing.md },
});
