import { useCallback, useEffect, useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import { Link, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { Card } from "../../components/Card";
import { Screen } from "../../components/Screen";
import { SectionHeader } from "../../components/SectionHeader";
import { colors, fontSize, spacing, radius, shadow } from "../../theme";
import {
  getAssessmentReport,
  getCategories,
  getMyProfile,
  hasAuthToken,
  type AssessmentReport,
  type PlayerProfile,
} from "../../services/api";
import type { SkillCategory } from "../../data/types";

const quickActions = [
  { href: "/training", icon: "fitness-outline", label: "个性化训练", caption: "计划与打卡", bg: colors.blueSoft, color: colors.blue },
  { href: "/assessment", icon: "stats-chart-outline", label: "能力评估", caption: "发现短板", bg: colors.secondarySoft, color: colors.secondary },
  { href: "/tournament", icon: "add-circle-outline", label: "创建比赛", caption: "组织好友切磋", bg: colors.primarySoft, color: colors.primary },
] as const;

export default function HomeScreen() {
  const [categories, setCategories] = useState<SkillCategory[]>([]);
  const [profile, setProfile] = useState<PlayerProfile | null>(null);
  const [latestReport, setLatestReport] = useState<AssessmentReport | null>(null);

  useEffect(() => {
    getCategories().then(setCategories);
  }, []);

  useFocusEffect(useCallback(() => {
    let active = true;
    const load = async () => {
      try {
        if (!(await hasAuthToken())) {
          if (active) {
            setProfile(null);
            setLatestReport(null);
          }
          return;
        }
        const current = await getMyProfile();
        const report = current.currentAssessmentId ? await getAssessmentReport(current.currentAssessmentId) : null;
        if (active) {
          setProfile(current);
          setLatestReport(report);
        }
      } catch {
        if (active) {
          setProfile(null);
          setLatestReport(null);
        }
      }
    };
    void load();
    return () => { active = false; };
  }, []));

  const weakness = latestReport?.weaknesses[0];
  const status = profile?.currentRatingStatus === "rated"
    ? "实测加权"
    : profile?.currentRating !== null && profile?.currentRating !== undefined ? "初步推算" : "等待首次评估";

  return (
    <Screen>
      <LinearGradient
        colors={[colors.navy, colors.navyLight, "#14676B"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.hero, shadow.floating]}
      >
        <View pointerEvents="none" style={styles.courtCircle} />
        <View pointerEvents="none" style={styles.courtLine} />
        <View style={styles.brandRow}>
          <View style={styles.brandMark}><Ionicons name="tennisball" size={20} color={colors.navy} /></View>
          <View>
            <Text style={styles.brandTitle}>PICKLEBALL</Text>
            <Text style={styles.brandSubtitle}>训练 · 比赛 · 持续成长</Text>
          </View>
          <Link href="/profile" asChild>
            <TouchableOpacity style={styles.profileButton} accessibilityLabel="打开我的档案">
              <Ionicons name="person-outline" size={20} color="#fff" />
            </TouchableOpacity>
          </Link>
        </View>

        <Text style={styles.greeting}>你好，{profile?.displayName ?? "球员"}</Text>
        <View style={styles.heroMain}>
          <View style={styles.heroCopy}>
            <Text style={styles.ratingLabel}>当前参考等级</Text>
            <View style={styles.statusPill}>
              <View style={styles.statusDot} />
              <Text style={styles.statusText}>{status}</Text>
            </View>
            <Text style={styles.heroHint}>{latestReport ? "每一次训练，都让身体记住进步" : "完成评估，开启你的成长路线"}</Text>
          </View>
          <View style={styles.ratingOrb}>
            <Text style={styles.ratingValue}>{profile?.currentRating?.toFixed(1) ?? "—"}</Text>
            <Text style={styles.ratingUnit}>RATING</Text>
          </View>
        </View>

        <View style={styles.heroStats}>
          <View style={styles.heroStat}>
            <Ionicons name="speedometer-outline" size={17} color={colors.accent} />
            <Text style={styles.heroStatText}>可信度 {latestReport ? `${Math.round(latestReport.confidence * 100)}%` : "暂无"}</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.heroStat}>
            <Ionicons name="clipboard-outline" size={17} color={colors.accent} />
            <Text style={styles.heroStatText}>实测 {latestReport?.testResultCount ?? 0} 项</Text>
          </View>
        </View>
      </LinearGradient>

      <Link href="/guide" asChild>
        <TouchableOpacity accessibilityLabel="打开新手入门规则介绍" style={styles.guideBanner}>
          <View style={styles.guideIcon}><Ionicons name="school" size={23} color="#fff" /></View>
          <View style={styles.guideCopy}>
            <Text style={styles.guideTag}>新手入门 · ROOKIE GUIDE</Text>
            <Text style={styles.guideTitle}>第一次打匹克球？先看懂规则</Text>
            <Text style={styles.guideText}>场地、计分、发球与双打站位，5 分钟上手</Text>
          </View>
          <Ionicons name="arrow-forward" size={20} color={colors.secondaryDark} />
        </TouchableOpacity>
      </Link>

      <SectionHeader title="今日重点" subtitle="根据你的最新能力报告生成" />
      <Card style={styles.focusCard}>
        <View style={styles.focusTop}>
          <View style={styles.focusIcon}>
            <Ionicons name={weakness ? "fitness-outline" : "compass-outline"} size={26} color={colors.primary} />
          </View>
          <View style={styles.focusBadge}><Text style={styles.focusBadgeText}>{weakness ? "优先改善" : "成长第一步"}</Text></View>
        </View>
        <Text style={styles.focusTitle}>
          {weakness ? `${weakness.skillNameZh} · ${weakness.skillNameEn}` : "建立你的能力基线"}
        </Text>
        <Text style={styles.focusText}>
          {weakness ? "查看常见错误、纠正方法与针对性训练建议。" : "用 24 项自评和标准化实测，找到真正值得练习的方向。"}
        </Text>
        <Link href={weakness ? "/training" : "/assessment"} asChild>
          <TouchableOpacity style={styles.focusButton}>
            <Text style={styles.focusButtonText}>{weakness ? "查看训练方法" : "开始能力评估"}</Text>
            <Ionicons name="arrow-forward" size={18} color="#fff" />
          </TouchableOpacity>
        </Link>
      </Card>

      <SectionHeader title="快速开始" subtitle="训练、评估与比赛，一键直达" />
      <View style={styles.quickGrid}>
        {quickActions.map((action) => (
          <Link key={action.href} href={action.href} asChild>
            <TouchableOpacity style={StyleSheet.flatten([styles.quickItem, { backgroundColor: action.bg }])}>
              <View style={[styles.quickIcon, { backgroundColor: action.color }]}>
                <Ionicons name={action.icon} size={23} color="#fff" />
              </View>
              <Text style={styles.quickLabel}>{action.label}</Text>
              <Text style={[styles.quickCaption, { color: action.color }]}>{action.caption}</Text>
            </TouchableOpacity>
          </Link>
        ))}
        <TouchableOpacity style={[styles.quickItem, { backgroundColor: colors.accentSoft }]}>
          <View style={[styles.quickIcon, { backgroundColor: colors.warning }]}>
            <Ionicons name="qr-code-outline" size={23} color="#fff" />
          </View>
          <Text style={styles.quickLabel}>扫码加入</Text>
          <Text style={[styles.quickCaption, { color: colors.warning }]}>加入好友比赛</Text>
        </TouchableOpacity>
      </View>

      <SectionHeader
        title="探索技术"
        subtitle="从基础动作到双打配合"
        action={<Link href="/training" style={styles.viewAll}>全部动作 <Ionicons name="chevron-forward" size={13} /></Link>}
      />
      <View style={styles.categoryGrid}>
        {categories.slice(0, 6).map((category, index) => (
          <Link key={category.id} href="/training" asChild>
            <TouchableOpacity style={styles.categoryCard}>
              <View style={styles.categoryTop}>
                <Text style={styles.categoryNumber}>{String(index + 1).padStart(2, "0")}</Text>
                <Ionicons name="arrow-up-outline" size={16} color={colors.secondary} style={styles.categoryArrow} />
              </View>
              <Text style={styles.categoryEn}>{category.nameEn}</Text>
              <Text style={styles.categoryZh}>{category.nameZh}</Text>
            </TouchableOpacity>
          </Link>
        ))}
      </View>
      <Text style={styles.disclaimer}>参考等级仅用于训练建议，不代表官方认证评级或 DUPR。</Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { borderRadius: radius.xl, padding: spacing.xl, marginBottom: spacing.xl, overflow: "hidden" },
  courtCircle: { position: "absolute", width: 210, height: 210, borderRadius: 105, borderWidth: 1, borderColor: "rgba(255,255,255,0.12)", right: -62, top: 44 },
  courtLine: { position: "absolute", width: 150, height: 1, backgroundColor: "rgba(255,255,255,0.12)", right: -10, top: 149, transform: [{ rotate: "-35deg" }] },
  brandRow: { flexDirection: "row", alignItems: "center" },
  brandMark: { width: 36, height: 36, borderRadius: 12, backgroundColor: colors.accent, alignItems: "center", justifyContent: "center", marginRight: spacing.md },
  brandTitle: { color: "#fff", fontSize: fontSize.sm, fontWeight: "900", letterSpacing: 2.2 },
  brandSubtitle: { color: "rgba(255,255,255,0.62)", fontSize: 10, marginTop: 2, letterSpacing: 0.6 },
  profileButton: { marginLeft: "auto", width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255,255,255,0.12)", borderWidth: 1, borderColor: "rgba(255,255,255,0.16)" },
  greeting: { color: "#fff", fontSize: fontSize.lg, fontWeight: "700", marginTop: spacing.xl, letterSpacing: -0.3 },
  heroMain: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: spacing.lg },
  heroCopy: { flex: 1, paddingRight: spacing.sm },
  ratingLabel: { color: "rgba(255,255,255,0.7)", fontSize: fontSize.xs },
  statusPill: { flexDirection: "row", alignItems: "center", alignSelf: "flex-start", backgroundColor: "rgba(255,255,255,0.12)", borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: 6, marginTop: spacing.sm },
  statusDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.accent, marginRight: 6 },
  statusText: { color: "#fff", fontSize: fontSize.xs, fontWeight: "700" },
  heroHint: { color: "rgba(255,255,255,0.58)", fontSize: 11, lineHeight: 17, marginTop: spacing.md },
  ratingOrb: { width: 112, height: 112, borderRadius: 56, backgroundColor: "rgba(255,255,255,0.1)", borderWidth: 6, borderColor: "rgba(255,201,74,0.75)", alignItems: "center", justifyContent: "center" },
  ratingValue: { color: "#fff", fontSize: 42, lineHeight: 46, fontWeight: "900", letterSpacing: -1.5 },
  ratingUnit: { color: colors.accent, fontSize: 9, fontWeight: "800", letterSpacing: 1.6, marginTop: 2 },
  heroStats: { flexDirection: "row", alignItems: "center", backgroundColor: "rgba(5,24,39,0.24)", borderRadius: radius.md, paddingVertical: spacing.md, paddingHorizontal: spacing.lg, marginTop: spacing.xl },
  heroStat: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 },
  heroStatText: { color: "rgba(255,255,255,0.88)", fontSize: fontSize.xs, fontWeight: "600" },
  statDivider: { width: 1, height: 18, backgroundColor: "rgba(255,255,255,0.18)" },
  guideBanner: { flexDirection: "row", alignItems: "center", backgroundColor: colors.secondarySoft, borderRadius: radius.lg, borderWidth: 1, borderColor: "rgba(13,159,154,0.16)", padding: spacing.lg, marginBottom: spacing.md },
  guideIcon: { width: 46, height: 46, borderRadius: 15, backgroundColor: colors.secondary, alignItems: "center", justifyContent: "center", marginRight: spacing.md },
  guideCopy: { flex: 1, paddingRight: spacing.sm },
  guideTag: { color: colors.secondaryDark, fontSize: 9, fontWeight: "900", letterSpacing: 1 },
  guideTitle: { color: colors.navy, fontSize: fontSize.sm, fontWeight: "900", marginTop: 3 },
  guideText: { color: colors.textMuted, fontSize: 11, lineHeight: 17, marginTop: 3 },
  focusCard: { borderLeftWidth: 4, borderLeftColor: colors.primary },
  focusTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  focusIcon: { width: 46, height: 46, borderRadius: 15, backgroundColor: colors.primarySoft, alignItems: "center", justifyContent: "center" },
  focusBadge: { backgroundColor: colors.primarySoft, paddingHorizontal: spacing.md, paddingVertical: 5, borderRadius: radius.pill },
  focusBadgeText: { color: colors.primaryDark, fontSize: 11, fontWeight: "700" },
  focusTitle: { color: colors.text, fontSize: fontSize.lg, lineHeight: 27, fontWeight: "800", marginTop: spacing.md, letterSpacing: -0.3 },
  focusText: { color: colors.textMuted, fontSize: fontSize.sm, lineHeight: 21, marginTop: spacing.xs },
  focusButton: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing.sm, alignSelf: "flex-start", backgroundColor: colors.primary, borderRadius: radius.pill, paddingHorizontal: spacing.xl, paddingVertical: spacing.md, marginTop: spacing.lg },
  focusButtonText: { color: "#fff", fontWeight: "700", fontSize: fontSize.sm },
  quickGrid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.md },
  quickItem: { width: "48%", flexGrow: 1, minWidth: 145, borderRadius: radius.lg, padding: spacing.lg, borderWidth: 1, borderColor: "rgba(21,37,54,0.04)" },
  quickIcon: { width: 42, height: 42, borderRadius: 14, alignItems: "center", justifyContent: "center", marginBottom: spacing.md },
  quickLabel: { color: colors.text, fontSize: fontSize.md, fontWeight: "800" },
  quickCaption: { fontSize: 11, fontWeight: "600", marginTop: 3 },
  viewAll: { color: colors.secondary, fontSize: fontSize.xs, fontWeight: "700" },
  categoryGrid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.md },
  categoryCard: { width: "48%", flexGrow: 1, minWidth: 145, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.lg },
  categoryTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: spacing.md },
  categoryNumber: { color: colors.textLight, fontSize: 11, fontWeight: "800", letterSpacing: 1 },
  categoryArrow: { transform: [{ rotate: "45deg" }] },
  categoryEn: { color: colors.secondaryDark, fontSize: fontSize.xs, fontWeight: "800" },
  categoryZh: { color: colors.text, fontSize: fontSize.sm, fontWeight: "600", marginTop: 3 },
  disclaimer: { color: colors.textMuted, fontSize: 11, lineHeight: 18, textAlign: "center", marginTop: spacing.xl },
});
