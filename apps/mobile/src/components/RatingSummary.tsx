import { View, Text, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import type { AssessmentReport } from "../services/api";
import { colors, fontSize, radius, shadow, spacing } from "../theme";

export function RatingSummary({ report }: { report: AssessmentReport }) {
  const confidence = Math.round(report.confidence * 100);
  return (
    <LinearGradient
      colors={[colors.navy, colors.navyLight, "#14676B"]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.card, shadow.floating]}
    >
      <View pointerEvents="none" style={styles.decoration} />
      <View style={styles.topRow}>
        <View style={styles.labelRow}>
          <Ionicons name="analytics-outline" size={17} color={colors.accent} />
          <Text style={styles.label}>系统推算参考等级</Text>
        </View>
        <View style={styles.statusPill}>
          <Text style={styles.status}>{report.status === "rated" ? "实测加权" : "初步推算"}</Text>
        </View>
      </View>
      <View style={styles.ratingRow}>
        <Text style={styles.rating}>{report.overallRating.toFixed(1)}</Text>
        <View style={styles.ratingMeta}>
          <Text style={styles.ratingCaption}>PICKLEBALL RATING</Text>
          <Text style={styles.testCount}>{report.testResultCount} 个动作已完成专项实测</Text>
        </View>
      </View>
      <View style={styles.confidenceRow}>
        <Text style={styles.confidenceLabel}>数据可信度</Text>
        <Text style={styles.confidenceValue}>{confidence}%</Text>
      </View>
      <View style={styles.track}>
        <View style={[styles.progress, { width: `${confidence}%` }]} />
      </View>
      <View style={styles.versionRow}>
        <Ionicons name="git-commit-outline" size={14} color="rgba(255,255,255,0.58)" />
        <Text style={styles.version}>{report.ratingVersion} · {new Date(report.createdAt).toLocaleString("zh-CN")}</Text>
      </View>
      <Text style={styles.note}>仅供参考，不代表官方认证评级或 DUPR。</Text>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.xl, padding: spacing.xl, marginBottom: spacing.lg, overflow: "hidden" },
  decoration: { position: "absolute", right: -48, top: -60, width: 190, height: 190, borderRadius: 95, borderWidth: 22, borderColor: "rgba(255,255,255,0.045)" },
  topRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  labelRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  label: { color: "rgba(255,255,255,0.76)", fontSize: fontSize.xs, fontWeight: "600" },
  statusPill: { backgroundColor: "rgba(255,255,255,0.12)", borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: 5 },
  status: { color: colors.accent, fontSize: 11, fontWeight: "800" },
  ratingRow: { flexDirection: "row", alignItems: "center", marginTop: spacing.md },
  rating: { color: "#fff", fontSize: 64, lineHeight: 70, fontWeight: "900", letterSpacing: -2 },
  ratingMeta: { marginLeft: spacing.lg, flex: 1 },
  ratingCaption: { color: colors.accent, fontSize: 10, fontWeight: "800", letterSpacing: 1.4 },
  testCount: { color: "rgba(255,255,255,0.66)", fontSize: fontSize.xs, lineHeight: 18, marginTop: spacing.sm },
  confidenceRow: { flexDirection: "row", justifyContent: "space-between", marginTop: spacing.lg },
  confidenceLabel: { color: "rgba(255,255,255,0.7)", fontSize: fontSize.xs },
  confidenceValue: { color: "#fff", fontSize: fontSize.sm, fontWeight: "800" },
  track: { height: 7, backgroundColor: "rgba(255,255,255,0.14)", borderRadius: 4, marginTop: spacing.sm, overflow: "hidden" },
  progress: { height: 7, backgroundColor: colors.accent, borderRadius: 4 },
  versionRow: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: spacing.lg },
  version: { color: "rgba(255,255,255,0.58)", fontSize: 11 },
  note: { color: "rgba(255,255,255,0.5)", fontSize: 10, lineHeight: 16, marginTop: spacing.sm },
});
