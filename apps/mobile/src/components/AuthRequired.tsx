import { View, Text, StyleSheet } from "react-native";
import { Link } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { colors, fontSize, radius, spacing } from "../theme";

export function AuthRequired() {
  return (
    <LinearGradient colors={[colors.navy, colors.navyLight]} style={styles.card}>
      <View style={styles.icon}><Ionicons name="person-circle-outline" size={30} color={colors.accent} /></View>
      <Text style={styles.eyebrow}>YOUR GROWTH PROFILE</Text>
      <Text style={styles.title}>登录后，保存每一次进步</Text>
      <Text style={styles.text}>自评、专项测试和历次评级都会安全关联到你的个人档案。</Text>
      <Link href="/auth" style={styles.button}>注册 / 登录 <Ionicons name="arrow-forward" size={16} /></Link>
      <View style={styles.footer}><Ionicons name="shield-checkmark-outline" size={14} color="rgba(255,255,255,0.55)" /><Text style={styles.footerText}>数据只属于当前账号</Text></View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.xl, padding: spacing.xl, marginBottom: spacing.lg, overflow: "hidden" },
  icon: { width: 52, height: 52, borderRadius: 18, backgroundColor: "rgba(255,255,255,0.1)", alignItems: "center", justifyContent: "center", marginBottom: spacing.lg },
  eyebrow: { color: colors.accent, fontSize: 10, fontWeight: "900", letterSpacing: 1.5 },
  title: { fontSize: fontSize.lg, lineHeight: 28, fontWeight: "900", color: "#fff", marginTop: spacing.xs },
  text: { fontSize: fontSize.sm, color: "rgba(255,255,255,0.65)", lineHeight: 21, marginTop: spacing.sm },
  button: { alignSelf: "flex-start", marginTop: spacing.xl, backgroundColor: colors.primary, color: "#fff", overflow: "hidden", borderRadius: radius.pill, paddingVertical: spacing.md, paddingHorizontal: spacing.xl, fontWeight: "800", fontSize: fontSize.sm },
  footer: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: spacing.lg },
  footerText: { color: "rgba(255,255,255,0.55)", fontSize: 11 },
});
