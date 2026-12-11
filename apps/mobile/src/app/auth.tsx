import { useState } from "react";
import { View, Text, TextInput, TouchableOpacity, StyleSheet } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { Card } from "../components/Card";
import { Screen } from "../components/Screen";
import { login, register } from "../services/api";
import { colors, fontSize, radius, shadow, spacing } from "../theme";

export default function AuthScreen() {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [nickname, setNickname] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async () => {
    setBusy(true);
    setError("");
    try {
      if (mode === "register") await register({ email, password, nickname });
      else await login({ email, password });
      if (router.canGoBack()) router.back();
      else router.replace("/profile");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "操作失败，请稍后重试");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen contentContainerStyle={styles.screenContent} keyboardShouldPersistTaps="handled">
      <LinearGradient colors={[colors.navy, colors.navyLight, "#14676B"]} style={[styles.hero, shadow.floating]}>
        <View pointerEvents="none" style={styles.heroDecoration} />
        <View style={styles.brandMark}><Ionicons name="tennisball" size={25} color={colors.navy} /></View>
        <Text style={styles.eyebrow}>YOUR PICKLEBALL JOURNEY</Text>
        <Text style={styles.heroTitle}>{mode === "login" ? "欢迎回到球场" : "开始你的成长路线"}</Text>
        <Text style={styles.heroText}>记录每一次训练与比赛，让下一步努力更有方向。</Text>
        <View style={styles.heroFeatures}>
          <View style={styles.feature}><Ionicons name="analytics-outline" size={16} color={colors.accent} /><Text style={styles.featureText}>能力评估</Text></View>
          <View style={styles.feature}><Ionicons name="fitness-outline" size={16} color={colors.accent} /><Text style={styles.featureText}>个性训练</Text></View>
          <View style={styles.feature}><Ionicons name="trophy-outline" size={16} color={colors.accent} /><Text style={styles.featureText}>好友比赛</Text></View>
        </View>
      </LinearGradient>

      <Card style={styles.formCard}>
        <View style={styles.modeSwitch}>
          <TouchableOpacity style={[styles.modeButton, mode === "login" && styles.modeActive]} onPress={() => { setMode("login"); setError(""); }}>
            <Text style={[styles.modeText, mode === "login" && styles.modeTextActive]}>登录</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.modeButton, mode === "register" && styles.modeActive]} onPress={() => { setMode("register"); setError(""); }}>
            <Text style={[styles.modeText, mode === "register" && styles.modeTextActive]}>注册账号</Text>
          </TouchableOpacity>
        </View>
        <Text style={styles.title}>{mode === "login" ? "登录你的档案" : "创建球员账号"}</Text>
        <Text style={styles.subtitle}>评估、训练与比赛数据将保存到当前账号。</Text>
        {mode === "register" && (
          <>
            <Text style={styles.label}>昵称</Text>
            <View style={styles.inputWrap}><Ionicons name="person-outline" size={19} color={colors.textLight} /><TextInput value={nickname} onChangeText={setNickname} style={styles.input} placeholder="场上称呼" placeholderTextColor={colors.textLight} maxLength={30} /></View>
          </>
        )}
        <Text style={styles.label}>邮箱</Text>
        <View style={styles.inputWrap}>
          <Ionicons name="mail-outline" size={19} color={colors.textLight} />
          <TextInput value={email} onChangeText={setEmail} style={styles.input} placeholder="name@example.com" placeholderTextColor={colors.textLight} autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
        </View>
        <Text style={styles.label}>密码</Text>
        <View style={styles.inputWrap}>
          <Ionicons name="lock-closed-outline" size={19} color={colors.textLight} />
          <TextInput value={password} onChangeText={setPassword} style={styles.input} placeholder={mode === "register" ? "至少 8 位" : "登录密码"} placeholderTextColor={colors.textLight} secureTextEntry autoCapitalize="none" />
        </View>
        {error ? <View style={styles.errorRow}><Ionicons name="alert-circle-outline" size={17} color={colors.danger} /><Text style={styles.error}>{error}</Text></View> : null}
        <TouchableOpacity style={[styles.button, busy && styles.disabled]} disabled={busy} onPress={submit}>
          <Text style={styles.buttonText}>{busy ? "处理中…" : mode === "login" ? "登录并继续" : "注册并登录"}</Text>
          {!busy ? <Ionicons name="arrow-forward" size={19} color="#fff" /> : null}
        </TouchableOpacity>
        <View style={styles.switchRow}>
          <Text style={styles.switchText}>{mode === "login" ? "还没有账号？" : "已有账号？"}</Text>
          <TouchableOpacity onPress={() => { setMode(mode === "login" ? "register" : "login"); setError(""); }}>
            <Text style={styles.switchLink}>{mode === "login" ? "立即注册" : "返回登录"}</Text>
          </TouchableOpacity>
        </View>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screenContent: { flexGrow: 1, justifyContent: "center" },
  hero: { borderRadius: radius.xl, padding: spacing.xl, overflow: "hidden", marginBottom: spacing.lg },
  heroDecoration: { position: "absolute", right: -45, top: -55, width: 180, height: 180, borderRadius: 90, borderWidth: 22, borderColor: "rgba(255,255,255,0.05)" },
  brandMark: { width: 46, height: 46, borderRadius: 15, backgroundColor: colors.accent, alignItems: "center", justifyContent: "center", marginBottom: spacing.lg },
  eyebrow: { color: colors.accent, fontSize: 10, fontWeight: "900", letterSpacing: 1.7 },
  heroTitle: { color: "#fff", fontSize: fontSize.xl, lineHeight: 36, fontWeight: "900", letterSpacing: -0.7, marginTop: spacing.xs },
  heroText: { color: "rgba(255,255,255,0.64)", fontSize: fontSize.sm, lineHeight: 21, marginTop: spacing.sm },
  heroFeatures: { flexDirection: "row", gap: spacing.lg, marginTop: spacing.xl },
  feature: { flexDirection: "row", alignItems: "center", gap: 5 },
  featureText: { color: "rgba(255,255,255,0.78)", fontSize: 11, fontWeight: "600" },
  formCard: { padding: spacing.xl },
  modeSwitch: { flexDirection: "row", backgroundColor: colors.surfaceAlt, borderRadius: radius.md, padding: 4, marginBottom: spacing.xl },
  modeButton: { flex: 1, alignItems: "center", paddingVertical: 10, borderRadius: 11 },
  modeActive: { backgroundColor: colors.surface, ...shadow.card },
  modeText: { color: colors.textMuted, fontSize: fontSize.sm, fontWeight: "700" },
  modeTextActive: { color: colors.navy },
  title: { color: colors.text, fontSize: fontSize.lg, fontWeight: "900", letterSpacing: -0.3 },
  subtitle: { fontSize: fontSize.xs, color: colors.textMuted, lineHeight: 19, marginTop: spacing.xs, marginBottom: spacing.md },
  label: { color: colors.textMuted, fontWeight: "600", fontSize: fontSize.xs, marginTop: spacing.md, marginBottom: spacing.xs },
  inputWrap: { flexDirection: "row", alignItems: "center", backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: spacing.md },
  input: { flex: 1, paddingVertical: spacing.md, paddingLeft: spacing.sm, fontSize: fontSize.md, color: colors.text },
  button: { flexDirection: "row", gap: spacing.sm, backgroundColor: colors.primary, borderRadius: radius.pill, paddingVertical: spacing.md, alignItems: "center", justifyContent: "center", marginTop: spacing.xl },
  buttonText: { color: "#fff", fontWeight: "800", fontSize: fontSize.md },
  disabled: { opacity: 0.6 },
  errorRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: spacing.md },
  error: { flex: 1, color: colors.danger, fontSize: fontSize.xs, lineHeight: 19 },
  switchRow: { flexDirection: "row", justifyContent: "center", marginTop: spacing.lg },
  switchText: { color: colors.textMuted, fontSize: fontSize.sm },
  switchLink: { color: colors.primary, fontWeight: "800", marginLeft: spacing.sm },
});
