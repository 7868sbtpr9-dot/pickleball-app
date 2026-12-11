import { useCallback, useState } from "react";
import { View, Text, TextInput, StyleSheet, TouchableOpacity, ActivityIndicator } from "react-native";
import { Link, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { AuthRequired } from "../../components/AuthRequired";
import { Card } from "../../components/Card";
import { Screen } from "../../components/Screen";
import { SectionHeader } from "../../components/SectionHeader";
import { getMe, hasAuthToken, logout, updateMyProfile, type AuthUser } from "../../services/api";
import { colors, fontSize, radius, shadow, spacing } from "../../theme";

export default function ProfileScreen() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [needsAuth, setNeedsAuth] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [displayName, setDisplayName] = useState("");
  const [experienceYears, setExperienceYears] = useState("0");
  const [trainingGoal, setTrainingGoal] = useState("");
  const [message, setMessage] = useState("");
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
        const current = await getMe();
        if (active) {
          setUser(current);
          setNeedsAuth(false);
          setDisplayName(current.profile.displayName);
          setExperienceYears(String(current.profile.experienceYears));
          setTrainingGoal(current.profile.trainingGoal);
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

  const save = async () => {
    setSaving(true);
    setMessage("");
    setError("");
    try {
      const profile = await updateMyProfile({
        displayName,
        experienceYears: Number(experienceYears),
        trainingGoal,
      });
      if (user) setUser({ ...user, profile });
      setMessage("个人资料已保存");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "保存失败");
    } finally {
      setSaving(false);
    }
  };

  const signOut = async () => {
    await logout();
    setUser(null);
    setNeedsAuth(true);
  };

  const profile = user?.profile;
  return (
    <Screen keyboardShouldPersistTaps="handled">
      <View style={styles.pageHeader}>
        <Text style={styles.eyebrow}>PLAYER PROFILE</Text>
        <Text style={styles.h1}>我的成长档案</Text>
      </View>
      {loading ? <ActivityIndicator color={colors.primary} style={styles.loading} /> : null}
      {needsAuth ? <AuthRequired /> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {user && profile ? (
        <>
          <LinearGradient colors={[colors.navy, colors.navyLight, "#14676B"]} style={[styles.hero, shadow.floating]}>
            <View pointerEvents="none" style={styles.heroDecoration} />
            <View style={styles.avatarRow}>
              <View style={styles.avatar}><Text style={styles.avatarText}>{profile.displayName.slice(0, 1).toUpperCase()}</Text></View>
              <View style={styles.identity}>
                <Text style={styles.name}>{profile.displayName}</Text>
                <Text style={styles.email}>{user.email}</Text>
                <View style={styles.levelPill}>
                  <Ionicons name="stats-chart" size={12} color={colors.accent} />
                  <Text style={styles.level}>{profile.currentRating === null ? "尚未完成评估" : `参考等级 ${profile.currentRating.toFixed(1)}`}</Text>
                </View>
              </View>
            </View>
            <View style={styles.statsRow}>
              <View style={styles.stat}>
                <Text style={styles.statValue}>{profile.currentRating?.toFixed(1) ?? "—"}</Text>
                <Text style={styles.statLabel}>当前等级</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.stat}>
                <Text style={styles.statValue}>{profile.currentRating === null ? "—" : `${Math.round(profile.currentRatingConfidence * 100)}%`}</Text>
                <Text style={styles.statLabel}>数据可信度</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.stat}>
                <Text style={styles.statStatus}>{profile.currentRatingStatus === "rated" ? "实测加权" : profile.currentRatingStatus ? "初步推算" : "待评估"}</Text>
                <Text style={styles.statLabel}>评级状态</Text>
              </View>
            </View>
          </LinearGradient>

          <SectionHeader title="个人资料" subtitle="完善信息，让训练建议更贴合你" />
          <Card>
            <View style={styles.fieldHeader}><Ionicons name="person-outline" size={17} color={colors.secondary} /><Text style={styles.fieldLabel}>昵称</Text></View>
            <TextInput value={displayName} onChangeText={setDisplayName} style={styles.input} maxLength={30} placeholderTextColor={colors.textLight} />
            <View style={styles.fieldHeader}><Ionicons name="time-outline" size={17} color={colors.secondary} /><Text style={styles.fieldLabel}>打球经验（年）</Text></View>
            <TextInput value={experienceYears} onChangeText={setExperienceYears} style={styles.input} keyboardType="decimal-pad" placeholderTextColor={colors.textLight} />
            <View style={styles.fieldHeader}><Ionicons name="flag-outline" size={17} color={colors.secondary} /><Text style={styles.fieldLabel}>训练目标</Text></View>
            <TextInput value={trainingGoal} onChangeText={setTrainingGoal} style={[styles.input, styles.textArea]} multiline maxLength={300} placeholder="例如：提高第三拍 Drop 稳定性" placeholderTextColor={colors.textLight} />
            {message ? <View style={styles.messageRow}><Ionicons name="checkmark-circle" size={17} color={colors.success} /><Text style={styles.message}>{message}</Text></View> : null}
            <TouchableOpacity style={styles.primaryButton} disabled={saving} onPress={save}>
              <Text style={styles.primaryText}>{saving ? "保存中…" : "保存资料"}</Text>
              {!saving ? <Ionicons name="arrow-forward" size={18} color="#fff" /> : null}
            </TouchableOpacity>
          </Card>

          <SectionHeader title="能力档案" subtitle="评级与历史数据入口" />
          <Card style={styles.abilityCard}>
            <View style={styles.abilityIcon}><Ionicons name="analytics-outline" size={25} color={colors.secondary} /></View>
            <View style={styles.abilityCopy}>
              <Text style={styles.abilityTitle}>{profile.currentAssessmentId ? "已有能力评估记录" : "还没有 V2 能力评估"}</Text>
              <Text style={styles.abilityText}>{profile.currentAssessmentId ? "查看 12 类能力分布、短板与训练目标" : "从 115 项 V2 自评开始建立能力基线"}</Text>
            </View>
            <Link href="/assessment/v2" asChild>
              <TouchableOpacity style={styles.abilityButton}><Ionicons name="chevron-forward" size={19} color="#fff" /></TouchableOpacity>
            </Link>
          </Card>
          <TouchableOpacity style={styles.logoutButton} onPress={signOut}>
            <Ionicons name="log-out-outline" size={18} color={colors.danger} />
            <Text style={styles.logoutText}>退出登录</Text>
          </TouchableOpacity>
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  pageHeader: { marginBottom: spacing.lg, paddingTop: spacing.sm },
  eyebrow: { color: colors.secondaryDark, fontSize: 10, fontWeight: "900", letterSpacing: 1.8 },
  h1: { fontSize: fontSize.xl, lineHeight: 36, fontWeight: "900", color: colors.navy, letterSpacing: -0.8, marginTop: 3 },
  loading: { marginVertical: spacing.xl },
  hero: { borderRadius: radius.xl, padding: spacing.xl, marginBottom: spacing.xl, overflow: "hidden" },
  heroDecoration: { position: "absolute", right: -50, top: -70, width: 200, height: 200, borderRadius: 100, borderWidth: 24, borderColor: "rgba(255,255,255,0.045)" },
  avatarRow: { flexDirection: "row", alignItems: "center" },
  avatar: { width: 72, height: 72, borderRadius: 24, backgroundColor: colors.accent, justifyContent: "center", alignItems: "center", marginRight: spacing.lg },
  avatarText: { color: colors.navy, fontSize: 30, fontWeight: "900" },
  identity: { flex: 1 },
  name: { fontSize: fontSize.xl, fontWeight: "900", color: "#fff", letterSpacing: -0.5 },
  email: { fontSize: fontSize.xs, color: "rgba(255,255,255,0.58)", marginTop: 3 },
  levelPill: { flexDirection: "row", alignItems: "center", gap: 5, alignSelf: "flex-start", backgroundColor: "rgba(255,255,255,0.1)", borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 4, marginTop: spacing.sm },
  level: { fontSize: 11, color: colors.accent, fontWeight: "700" },
  statsRow: { flexDirection: "row", alignItems: "center", backgroundColor: "rgba(5,24,39,0.24)", borderRadius: radius.md, paddingVertical: spacing.md, marginTop: spacing.xl },
  stat: { flex: 1, alignItems: "center" },
  statValue: { color: "#fff", fontSize: fontSize.lg, fontWeight: "900" },
  statStatus: { color: "#fff", fontSize: fontSize.sm, fontWeight: "800", height: 26, textAlignVertical: "center" },
  statLabel: { color: "rgba(255,255,255,0.55)", fontSize: 10, marginTop: 2 },
  statDivider: { width: 1, height: 32, backgroundColor: "rgba(255,255,255,0.15)" },
  fieldHeader: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: spacing.sm, marginBottom: spacing.xs },
  fieldLabel: { fontSize: fontSize.xs, color: colors.textMuted, fontWeight: "600" },
  input: { borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceAlt, borderRadius: radius.md, padding: spacing.md, color: colors.text, fontSize: fontSize.md },
  textArea: { minHeight: 96, textAlignVertical: "top", lineHeight: 22 },
  primaryButton: { flexDirection: "row", gap: spacing.sm, backgroundColor: colors.primary, borderRadius: radius.pill, paddingVertical: spacing.md, alignItems: "center", justifyContent: "center", marginTop: spacing.lg },
  primaryText: { color: "#fff", fontWeight: "800" },
  abilityCard: { flexDirection: "row", alignItems: "center" },
  abilityIcon: { width: 48, height: 48, borderRadius: 16, backgroundColor: colors.secondarySoft, alignItems: "center", justifyContent: "center", marginRight: spacing.md },
  abilityCopy: { flex: 1 },
  abilityTitle: { color: colors.text, fontSize: fontSize.sm, fontWeight: "800" },
  abilityText: { color: colors.textMuted, fontSize: 11, lineHeight: 17, marginTop: 3 },
  abilityButton: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.secondary, alignItems: "center", justifyContent: "center" },
  logoutButton: { flexDirection: "row", gap: 6, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, borderRadius: radius.pill, paddingVertical: spacing.md, alignItems: "center", justifyContent: "center", marginTop: spacing.lg },
  logoutText: { color: colors.danger, fontWeight: "700", fontSize: fontSize.sm },
  error: { color: colors.danger, marginBottom: spacing.md },
  messageRow: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: spacing.md },
  message: { color: colors.success, fontSize: fontSize.xs, fontWeight: "600" },
});
