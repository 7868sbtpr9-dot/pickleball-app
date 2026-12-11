import { useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Link, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { SKILLS, type TrainingDrill } from "@pickleball/core";
import { Card } from "../../../components/Card";
import { Screen } from "../../../components/Screen";
import { SectionHeader } from "../../../components/SectionHeader";
import { colors, fontSize, radius, shadow, spacing } from "../../../theme";
import { getDrill } from "../../../services/api";

export default function DrillDetailScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const id = typeof params.id === "string" ? params.id : "";
  const [drill, setDrill] = useState<TrainingDrill | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setError("");
      try {
        if (!id) throw new Error("缺少训练动作参数");
        const result = await getDrill(id);
        if (active) setDrill(result);
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : "训练详情加载失败");
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => { active = false; };
  }, [id]);

  if (loading) {
    return (
      <Screen>
        <ActivityIndicator color={colors.primary} style={styles.loading} />
      </Screen>
    );
  }

  if (error || !drill) {
    return (
      <Screen>
        <Card style={styles.errorCard}>
          <Ionicons name="alert-circle-outline" size={34} color={colors.danger} />
          <Text style={styles.errorTitle}>训练内容不可用</Text>
          <Text style={styles.errorText}>{error || "未找到该训练动作"}</Text>
          <Link href="/training" style={styles.backLink}>返回训练中心</Link>
        </Card>
      </Screen>
    );
  }

  const skill = SKILLS.find((item) => item.id === drill.skillId);
  return (
    <Screen>
      <LinearGradient colors={[colors.navy, colors.navyLight, "#14676B"]} style={[styles.hero, shadow.floating]}>
        <View pointerEvents="none" style={styles.heroCircle} />
        <View style={styles.heroTop}>
          <View style={styles.heroIcon}><Ionicons name="fitness" size={25} color={colors.navy} /></View>
          <View style={styles.versionPill}><Text style={styles.versionText}>{drill.version}</Text></View>
        </View>
        <Text style={styles.heroEn}>{drill.nameEn}</Text>
        <Text style={styles.heroTitle}>{drill.nameZh}</Text>
        <Text style={styles.heroPurpose}>{drill.purpose}</Text>
        <View style={styles.heroMeta}>
          <View style={styles.metaItem}><Ionicons name="time-outline" size={15} color={colors.accent} /><Text style={styles.metaText}>{drill.durationMin} 分钟</Text></View>
          <View style={styles.metaItem}><Ionicons name="repeat-outline" size={15} color={colors.accent} /><Text style={styles.metaText}>{drill.repetitions} 次</Text></View>
          <View style={styles.metaItem}><Ionicons name="speedometer-outline" size={15} color={colors.accent} /><Text style={styles.metaText}>难度 {drill.difficulty}/5</Text></View>
        </View>
      </LinearGradient>

      <Card>
        <View style={styles.infoRow}>
          <View style={styles.infoItem}>
            <Text style={styles.infoLabel}>适用等级</Text>
            <Text style={styles.infoValue}>{drill.applicableLevels.join(" / ")}</Text>
          </View>
          <View style={styles.infoDivider} />
          <View style={styles.infoItem}>
            <Text style={styles.infoLabel}>搭档</Text>
            <Text style={styles.infoValue}>{drill.needsPartner ? "需要" : "不需要"}</Text>
          </View>
          <View style={styles.infoDivider} />
          <View style={styles.infoItem}>
            <Text style={styles.infoLabel}>场地</Text>
            <Text style={styles.infoValue}>{drill.needsCourt ? "需要球场" : "不限场地"}</Text>
          </View>
        </View>
        <Text style={styles.equipment}>装备：{drill.equipment}</Text>
      </Card>

      <SectionHeader title="训练步骤" subtitle="按顺序完成，记录每组有效次数" />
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
        <View style={styles.titleRow}><Ionicons name="flag-outline" size={19} color={colors.secondaryDark} /><Text style={styles.title}>成功标准</Text></View>
        <Text style={styles.criteriaText}>{drill.successCriteria}</Text>
      </Card>

      <SectionHeader title="常见错误" subtitle="训练时主动检查这几点" />
      <Card>
        {drill.commonErrors.length ? drill.commonErrors.map((item, index) => (
          <View key={item} style={[styles.errorRow, index > 0 && styles.rowBorder]}>
            <Ionicons name="close-circle-outline" size={17} color={colors.danger} />
            <Text style={styles.errorItem}>{item}</Text>
          </View>
        )) : <Text style={styles.muted}>暂无记录的常见错误。</Text>}
        {drill.progression ? (
          <View style={styles.progression}>
            <Ionicons name="trending-up" size={17} color={colors.success} />
            <Text style={styles.progressionText}>进阶：{drill.progression}</Text>
          </View>
        ) : null}
      </Card>

      {skill ? (
        <Link href={`/skill/${skill.id}`} asChild>
          <TouchableOpacity style={styles.skillRow}>
            <View style={styles.skillIcon}><Ionicons name="book-outline" size={20} color={colors.secondaryDark} /></View>
            <View style={styles.skillCopy}>
              <Text style={styles.skillTitle}>{skill.nameZh}</Text>
              <Text style={styles.skillEn}>{skill.nameEn} · 查看动作要领与纠正</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textLight} />
          </TouchableOpacity>
        </Link>
      ) : null}

      <Link href={{ pathname: "/training/session", params: { drillId: drill.id } }} asChild>
        <TouchableOpacity accessibilityLabel="开始这项训练" style={styles.primaryButton}>
          <Ionicons name="play" size={19} color="#fff" />
          <Text style={styles.primaryText}>开始这项训练</Text>
        </TouchableOpacity>
      </Link>
    </Screen>
  );
}

const styles = StyleSheet.create({
  loading: { marginVertical: spacing.xxl },
  hero: { borderRadius: radius.xl, padding: spacing.xl, marginBottom: spacing.xl, overflow: "hidden" },
  heroCircle: { position: "absolute", width: 190, height: 190, borderRadius: 95, borderWidth: 20, borderColor: "rgba(255,255,255,0.045)", right: -70, top: -60 },
  heroTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  heroIcon: { width: 46, height: 46, borderRadius: 15, backgroundColor: colors.accent, alignItems: "center", justifyContent: "center" },
  versionPill: { backgroundColor: "rgba(255,255,255,0.1)", borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: 6 },
  versionText: { color: colors.accent, fontSize: 10, fontWeight: "800", letterSpacing: 0.6 },
  heroEn: { color: colors.accent, fontSize: 10, fontWeight: "900", letterSpacing: 1.1, marginTop: spacing.xl },
  heroTitle: { color: "#fff", fontSize: fontSize.xl, lineHeight: 36, fontWeight: "900", marginTop: 3 },
  heroPurpose: { color: "rgba(255,255,255,0.65)", fontSize: fontSize.sm, lineHeight: 21, marginTop: spacing.sm },
  heroMeta: { flexDirection: "row", flexWrap: "wrap", gap: spacing.md, marginTop: spacing.lg },
  metaItem: { flexDirection: "row", alignItems: "center", gap: 5 },
  metaText: { color: "#fff", fontSize: 11, fontWeight: "600" },
  infoRow: { flexDirection: "row", alignItems: "center" },
  infoItem: { flex: 1, alignItems: "center" },
  infoLabel: { color: colors.textMuted, fontSize: 10 },
  infoValue: { color: colors.text, fontSize: fontSize.sm, fontWeight: "800", marginTop: 4, textAlign: "center" },
  infoDivider: { width: 1, height: 30, backgroundColor: colors.border },
  equipment: { color: colors.textMuted, fontSize: fontSize.xs, lineHeight: 20, marginTop: spacing.lg },
  stepsCard: { paddingTop: spacing.sm, paddingBottom: spacing.sm },
  stepRow: { flexDirection: "row", paddingVertical: spacing.md },
  stepNumber: { width: 30, height: 30, borderRadius: 10, backgroundColor: colors.secondarySoft, alignItems: "center", justifyContent: "center", marginRight: spacing.md },
  stepNumberText: { color: colors.secondaryDark, fontSize: fontSize.xs, fontWeight: "900" },
  stepCopy: { flex: 1 },
  stepText: { color: colors.text, fontSize: fontSize.sm, lineHeight: 21 },
  stepMeta: { color: colors.textMuted, fontSize: 11, marginTop: 4 },
  criteriaCard: { backgroundColor: colors.secondarySoft, borderColor: "rgba(13,159,154,0.18)" },
  titleRow: { flexDirection: "row", alignItems: "center", gap: 7 },
  title: { color: colors.navy, fontSize: fontSize.sm, fontWeight: "900" },
  criteriaText: { color: colors.secondaryDark, fontSize: fontSize.sm, lineHeight: 21, marginTop: spacing.sm },
  errorRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingVertical: spacing.sm },
  rowBorder: { borderTopWidth: 1, borderTopColor: colors.border },
  errorItem: { flex: 1, color: colors.text, fontSize: fontSize.sm, lineHeight: 20 },
  progression: { flexDirection: "row", alignItems: "flex-start", gap: spacing.sm, backgroundColor: colors.successSoft, borderRadius: radius.md, padding: spacing.md, marginTop: spacing.md },
  progressionText: { flex: 1, color: colors.success, fontSize: fontSize.xs, lineHeight: 19 },
  skillRow: { flexDirection: "row", alignItems: "center", backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg, padding: spacing.lg, marginBottom: spacing.md },
  skillIcon: { width: 42, height: 42, borderRadius: 14, backgroundColor: colors.secondarySoft, alignItems: "center", justifyContent: "center", marginRight: spacing.md },
  skillCopy: { flex: 1 },
  skillTitle: { color: colors.text, fontSize: fontSize.sm, fontWeight: "800" },
  skillEn: { color: colors.textMuted, fontSize: 11, marginTop: 3 },
  primaryButton: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing.sm, backgroundColor: colors.primary, borderRadius: radius.pill, paddingVertical: spacing.md + 2 },
  primaryText: { color: "#fff", fontSize: fontSize.sm, fontWeight: "800" },
  errorCard: { alignItems: "center" },
  errorTitle: { color: colors.navy, fontSize: fontSize.md, fontWeight: "900", marginTop: spacing.md },
  errorText: { color: colors.textMuted, fontSize: fontSize.sm, lineHeight: 21, textAlign: "center", marginTop: spacing.sm },
  backLink: { color: colors.primary, fontWeight: "800", marginTop: spacing.lg, padding: spacing.sm },
  muted: { color: colors.textMuted, fontSize: fontSize.sm, lineHeight: 21 },
});
