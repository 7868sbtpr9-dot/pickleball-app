import { useEffect, useState } from "react";
import { View, Text, StyleSheet } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { Card } from "../../components/Card";
import { Screen } from "../../components/Screen";
import { SectionHeader } from "../../components/SectionHeader";
import { colors, fontSize, spacing, radius, shadow } from "../../theme";
import { getSkill, getCategories } from "../../services/api";
import type { Skill } from "../../data/types";

export default function SkillDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [skill, setSkill] = useState<Skill | undefined>(undefined);
  const [catName, setCatName] = useState<string>("");

  useEffect(() => {
    if (!id) return;
    getSkill(id).then((item) => {
      setSkill(item);
      if (item) getCategories().then((categories) => setCatName(categories.find((category) => category.id === item.categoryId)?.nameEn ?? ""));
    });
  }, [id]);

  if (!skill) {
    return <View style={styles.center}><Text style={styles.muted}>未找到该技术动作</Text></View>;
  }

  return (
    <Screen>
      <LinearGradient colors={[colors.navy, colors.navyLight, "#14676B"]} style={[styles.hero, shadow.floating]}>
        <View pointerEvents="none" style={styles.heroDecoration} />
        <View style={styles.categoryRow}>
          <View style={styles.categoryIcon}><Ionicons name="fitness-outline" size={17} color={colors.accent} /></View>
          <Text style={styles.cat}>{catName.toUpperCase()}</Text>
        </View>
        <Text style={styles.en}>{skill.nameEn}</Text>
        <Text style={styles.zh}>{skill.nameZh}</Text>
        <View style={styles.heroMeta}>
          <View style={styles.metaBlock}>
            <Text style={styles.metaLabel}>适用等级</Text>
            <View style={styles.chips}>
              {skill.applicableLevels.map((level) => <View key={level} style={styles.chip}><Text style={styles.chipText}>{level}</Text></View>)}
            </View>
          </View>
          <View style={styles.difficultyBlock}>
            <Text style={styles.metaLabel}>动作难度</Text>
            <View style={styles.difficulty}>
              {Array.from({ length: 5 }, (_, index) => <View key={index} style={[styles.difficultyDot, index < skill.difficulty && styles.difficultyDotActive]} />)}
            </View>
          </View>
        </View>
      </LinearGradient>

      <SectionHeader title="理解动作" subtitle="先明确目的，再建立正确动作模式" />
      <Card>
        <View style={styles.cardLabelRow}><Ionicons name="book-outline" size={19} color={colors.secondary} /><Text style={styles.label}>动作介绍</Text></View>
        <Text style={styles.body}>{skill.intro}</Text>
        <View style={styles.purposeBox}>
          <Ionicons name="locate-outline" size={21} color={colors.primary} />
          <View style={styles.purposeCopy}>
            <Text style={styles.purposeLabel}>技术目的</Text>
            <Text style={styles.purposeText}>{skill.purpose}</Text>
          </View>
        </View>
      </Card>

      <SectionHeader title="纠错与提升" subtitle="对照常见问题，逐点修正" />
      <Card>
        <View style={styles.cardLabelRow}><Ionicons name="alert-circle-outline" size={19} color={colors.danger} /><Text style={styles.label}>常见错误</Text></View>
        {skill.commonErrors.map((error, index) => (
          <View key={error} style={styles.listRow}>
            <View style={styles.errorIndex}><Text style={styles.errorIndexText}>{index + 1}</Text></View>
            <Text style={styles.listText}>{error}</Text>
          </View>
        ))}
      </Card>
      <Card>
        <View style={styles.cardLabelRow}><Ionicons name="checkmark-circle-outline" size={19} color={colors.success} /><Text style={styles.label}>纠正方法</Text></View>
        {skill.correction.map((correction, index) => (
          <View key={correction} style={styles.listRow}>
            <View style={styles.correctionIndex}><Ionicons name="checkmark" size={14} color={colors.success} /></View>
            <Text style={styles.listText}>{correction}</Text>
          </View>
        ))}
      </Card>

      <SectionHeader title="开始练习" subtitle="把理解转化为稳定的肌肉记忆" />
      <Card style={styles.trainingCard}>
        {skill.trainingMethods.map((method, index) => (
          <View key={method} style={[styles.trainingRow, index > 0 && styles.trainingBorder]}>
            <View style={styles.trainingIcon}><Ionicons name="barbell-outline" size={20} color={colors.secondaryDark} /></View>
            <Text style={styles.trainingText}>{method}</Text>
            <Ionicons name="chevron-forward" size={17} color={colors.textLight} />
          </View>
        ))}
      </Card>
      <Text style={styles.version}>内容版本 {skill.contentVersion} · 来源：{skill.source}</Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: colors.bg },
  muted: { color: colors.textMuted },
  hero: { borderRadius: radius.xl, padding: spacing.xl, marginBottom: spacing.xl, overflow: "hidden" },
  heroDecoration: { position: "absolute", right: -45, top: -45, width: 180, height: 180, borderRadius: 90, borderWidth: 20, borderColor: "rgba(255,255,255,0.045)" },
  categoryRow: { flexDirection: "row", alignItems: "center" },
  categoryIcon: { width: 30, height: 30, borderRadius: 10, backgroundColor: "rgba(255,255,255,0.1)", alignItems: "center", justifyContent: "center", marginRight: spacing.sm },
  cat: { fontSize: 10, color: colors.accent, fontWeight: "900", letterSpacing: 1.6 },
  en: { fontSize: fontSize.xl, lineHeight: 36, color: "#fff", fontWeight: "900", letterSpacing: -0.7, marginTop: spacing.lg },
  zh: { fontSize: fontSize.md, color: "rgba(255,255,255,0.68)", fontWeight: "600", marginTop: 2 },
  heroMeta: { flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", marginTop: spacing.xl },
  metaBlock: { flex: 1 },
  metaLabel: { color: "rgba(255,255,255,0.52)", fontSize: 10, marginBottom: spacing.sm },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  chip: { backgroundColor: "rgba(255,255,255,0.12)", borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 },
  chipText: { fontSize: 11, fontWeight: "800", color: "#fff" },
  difficultyBlock: { alignItems: "flex-end" },
  difficulty: { flexDirection: "row", gap: 5, height: 24, alignItems: "center" },
  difficultyDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: "rgba(255,255,255,0.18)" },
  difficultyDotActive: { backgroundColor: colors.accent },
  cardLabelRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginBottom: spacing.md },
  label: { fontSize: fontSize.md, fontWeight: "800", color: colors.text },
  body: { fontSize: fontSize.sm, color: colors.textMuted, lineHeight: 23 },
  purposeBox: { flexDirection: "row", backgroundColor: colors.primarySoft, borderRadius: radius.md, padding: spacing.lg, marginTop: spacing.lg },
  purposeCopy: { flex: 1, marginLeft: spacing.md },
  purposeLabel: { color: colors.primaryDark, fontSize: fontSize.xs, fontWeight: "800" },
  purposeText: { color: colors.text, fontSize: fontSize.sm, lineHeight: 21, marginTop: 3 },
  listRow: { flexDirection: "row", alignItems: "center", paddingVertical: spacing.sm },
  errorIndex: { width: 26, height: 26, borderRadius: 9, backgroundColor: "#FDECEC", alignItems: "center", justifyContent: "center", marginRight: spacing.md },
  errorIndexText: { color: colors.danger, fontSize: 11, fontWeight: "800" },
  correctionIndex: { width: 26, height: 26, borderRadius: 13, backgroundColor: colors.successSoft, alignItems: "center", justifyContent: "center", marginRight: spacing.md },
  listText: { flex: 1, color: colors.text, fontSize: fontSize.sm, lineHeight: 21 },
  trainingCard: { paddingVertical: spacing.sm },
  trainingRow: { flexDirection: "row", alignItems: "center", paddingVertical: spacing.md },
  trainingBorder: { borderTopWidth: 1, borderTopColor: colors.border },
  trainingIcon: { width: 40, height: 40, borderRadius: 13, backgroundColor: colors.secondarySoft, alignItems: "center", justifyContent: "center", marginRight: spacing.md },
  trainingText: { flex: 1, color: colors.text, fontSize: fontSize.sm, lineHeight: 21, fontWeight: "600" },
  version: { fontSize: 10, lineHeight: 17, color: colors.textMuted, textAlign: "center", marginTop: spacing.xl },
});
