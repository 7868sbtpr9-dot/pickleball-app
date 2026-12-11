import { View, Text, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { Card } from "../../components/Card";
import { Screen } from "../../components/Screen";
import { SectionHeader } from "../../components/SectionHeader";
import { colors, fontSize, radius, shadow, spacing } from "../../theme";

const features = [
  { icon: "people-outline", title: "轮换搭档", text: "公平自动排赛", color: colors.secondary, bg: colors.secondarySoft },
  { icon: "qr-code-outline", title: "邀请加入", text: "二维码与邀请码", color: colors.blue, bg: colors.blueSoft },
  { icon: "add-circle-outline", title: "现场记分", text: "大号比分与撤销", color: colors.primary, bg: colors.primarySoft },
  { icon: "podium-outline", title: "个人排行", text: "可追溯积分报告", color: colors.warning, bg: colors.accentSoft },
] as const;

export default function TournamentScreen() {
  return (
    <Screen>
      <LinearGradient colors={[colors.navy, colors.navyLight, "#14676B"]} style={[styles.hero, shadow.floating]}>
        <View pointerEvents="none" style={styles.heroDecoration} />
        <View style={styles.badge}><Text style={styles.badgeText}>PHASE 4 · 开发中</Text></View>
        <View style={styles.heroIcon}><Ionicons name="trophy" size={32} color={colors.navy} /></View>
        <Text style={styles.heroTitle}>下一场，和朋友一起上场</Text>
        <Text style={styles.heroText}>创建比赛、扫码邀请、自动排赛、实时记分与个人排行榜，将在比赛阶段完整开放。</Text>
      </LinearGradient>

      <SectionHeader title="比赛中心规划" subtitle="底层排赛、记分和排名算法已完成并通过测试" />
      <View style={styles.grid}>
        {features.map((feature) => (
          <Card key={feature.title} style={styles.featureCard}>
            <View style={[styles.featureIcon, { backgroundColor: feature.bg }]}>
              <Ionicons name={feature.icon} size={25} color={feature.color} />
            </View>
            <Text style={styles.featureTitle}>{feature.title}</Text>
            <Text style={styles.featureText}>{feature.text}</Text>
          </Card>
        ))}
      </View>
      <View style={styles.notice}>
        <Ionicons name="construct-outline" size={20} color={colors.secondary} />
        <View style={styles.noticeCopy}>
          <Text style={styles.noticeTitle}>当前仍未开放比赛操作</Text>
          <Text style={styles.noticeText}>本页仅展示阶段规划，不代表创建比赛、扫码加入等功能已经上线。</Text>
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { borderRadius: radius.xl, padding: spacing.xl, marginBottom: spacing.xl, overflow: "hidden" },
  heroDecoration: { position: "absolute", right: -40, bottom: -90, width: 210, height: 210, borderRadius: 105, borderWidth: 24, borderColor: "rgba(255,255,255,0.05)" },
  badge: { alignSelf: "flex-start", backgroundColor: "rgba(255,255,255,0.1)", borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: 5 },
  badgeText: { color: colors.accent, fontSize: 10, fontWeight: "900", letterSpacing: 1 },
  heroIcon: { width: 60, height: 60, borderRadius: 20, backgroundColor: colors.accent, alignItems: "center", justifyContent: "center", marginTop: spacing.xl, marginBottom: spacing.lg },
  heroTitle: { color: "#fff", fontSize: fontSize.xl, lineHeight: 36, fontWeight: "900", letterSpacing: -0.7 },
  heroText: { color: "rgba(255,255,255,0.64)", fontSize: fontSize.sm, lineHeight: 22, marginTop: spacing.sm },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.md },
  featureCard: { width: "48%", flexGrow: 1, minWidth: 145, marginBottom: 0 },
  featureIcon: { width: 46, height: 46, borderRadius: 15, alignItems: "center", justifyContent: "center", marginBottom: spacing.md },
  featureTitle: { color: colors.text, fontSize: fontSize.md, fontWeight: "800" },
  featureText: { color: colors.textMuted, fontSize: fontSize.xs, lineHeight: 18, marginTop: 3 },
  notice: { flexDirection: "row", alignItems: "center", backgroundColor: colors.secondarySoft, borderRadius: radius.md, padding: spacing.lg, marginTop: spacing.xl },
  noticeCopy: { flex: 1, marginLeft: spacing.md },
  noticeTitle: { color: colors.secondaryDark, fontSize: fontSize.xs, fontWeight: "800" },
  noticeText: { color: colors.textMuted, fontSize: 11, lineHeight: 18, marginTop: 3 },
});
