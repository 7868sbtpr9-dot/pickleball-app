import { useCallback, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { Link, router, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { ASSESSMENT_SKILL_IDS, SKILLS } from "@pickleball/core";
import { AuthRequired } from "../../../components/AuthRequired";
import { Card } from "../../../components/Card";
import { Screen } from "../../../components/Screen";
import { SectionHeader } from "../../../components/SectionHeader";
import {
  getPeerAssessments,
  hasAuthToken,
  submitPeerAssessment,
  type PeerAssessmentReport,
} from "../../../services/api";
import { colors, fontSize, radius, spacing } from "../../../theme";

const DIMENSION_HINT = "1 尚未掌握 · 3 基本可用 · 5 稳定发挥";

function initialScores(): Record<string, number> {
  return Object.fromEntries(ASSESSMENT_SKILL_IDS.map((skillId) => [skillId, 3]));
}

function today(): string {
  const date = new Date();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

export default function PeerAssessmentScreen() {
  const [subjectName, setSubjectName] = useState("");
  const [subjectNote, setSubjectNote] = useState("");
  const [matchType, setMatchType] = useState<"singles" | "doubles">("doubles");
  const [partnerName, setPartnerName] = useState("");
  const [opponentNames, setOpponentNames] = useState("");
  const [scoreFor, setScoreFor] = useState("");
  const [scoreAgainst, setScoreAgainst] = useState("");
  const [playedAt, setPlayedAt] = useState(today);
  const [scores, setScores] = useState<Record<string, number>>(initialScores);
  const [history, setHistory] = useState<PeerAssessmentReport[]>([]);
  const [needsAuth, setNeedsAuth] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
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
        const items = await getPeerAssessments();
        if (active) {
          setNeedsAuth(false);
          setHistory(items);
        }
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : "评估记录加载失败");
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => { active = false; };
  }, []));

  const submit = async () => {
    setError("");
    if (!subjectName.trim()) {
      setError("请先填写球友昵称");
      return;
    }
    const hasFor = scoreFor.trim() !== "";
    const hasAgainst = scoreAgainst.trim() !== "";
    if (hasFor !== hasAgainst) {
      setError("请同时填写双方比分，或都留空");
      return;
    }
    const parsedFor = hasFor ? Number(scoreFor) : null;
    const parsedAgainst = hasAgainst ? Number(scoreAgainst) : null;
    if ((parsedFor !== null && !Number.isInteger(parsedFor)) || (parsedAgainst !== null && !Number.isInteger(parsedAgainst))) {
      setError("比分需为整数");
      return;
    }

    setSaving(true);
    try {
      const report = await submitPeerAssessment({
        subjectName: subjectName.trim(),
        subjectNote: subjectNote.trim() || undefined,
        matchType,
        partnerName: matchType === "doubles" ? partnerName.trim() || undefined : undefined,
        opponentNames: opponentNames.trim() || undefined,
        scoreFor: parsedFor,
        scoreAgainst: parsedAgainst,
        playedAt: playedAt.trim() || undefined,
        scores: ASSESSMENT_SKILL_IDS.map((skillId) => ({ skillId, score: scores[skillId] })),
      });
      router.push({ pathname: "/assessment/peer/report", params: { id: report.id } });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "提交失败");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen keyboardShouldPersistTaps="handled">
      <Text style={styles.eyebrow}>PEER SCOUT</Text>
      <Text style={styles.h1}>给球友评估</Text>
      <Text style={styles.sub}>记录一场比赛的技术表现，系统会给出参考等级、技术分析与训练目标。</Text>

      {loading ? <ActivityIndicator color={colors.primary} style={styles.loading} /> : null}
      {needsAuth ? <AuthRequired /> : null}

      {!needsAuth ? (
        <>
          <SectionHeader title="比赛信息" subtitle="先记录背景，评分才有上下文" />
          <Card>
            <Text style={styles.label}>球友昵称 *</Text>
            <View style={styles.inputWrap}>
              <Ionicons name="person-outline" size={18} color={colors.textLight} />
              <TextInput
                value={subjectName}
                onChangeText={setSubjectName}
                style={styles.input}
                placeholder="例如：小王"
                placeholderTextColor={colors.textLight}
                maxLength={30}
              />
            </View>

            <Text style={styles.label}>比赛类型</Text>
            <View style={styles.segment}>
              {([["doubles", "双打"], ["singles", "单打"]] as const).map(([value, label]) => (
                <TouchableOpacity
                  key={value}
                  style={[styles.segmentItem, matchType === value && styles.segmentActive]}
                  onPress={() => setMatchType(value)}
                >
                  <Text style={[styles.segmentText, matchType === value && styles.segmentTextActive]}>{label}</Text>
                </TouchableOpacity>
              ))}
            </View>

            {matchType === "doubles" ? (
              <>
                <Text style={styles.label}>搭档（可选）</Text>
                <View style={styles.inputWrap}>
                  <Ionicons name="people-outline" size={18} color={colors.textLight} />
                  <TextInput
                    value={partnerName}
                    onChangeText={setPartnerName}
                    style={styles.input}
                    placeholder="球友的搭档"
                    placeholderTextColor={colors.textLight}
                    maxLength={30}
                  />
                </View>
              </>
            ) : null}

            <Text style={styles.label}>对手（可选）</Text>
            <View style={styles.inputWrap}>
              <Ionicons name="people-circle-outline" size={18} color={colors.textLight} />
              <TextInput
                value={opponentNames}
                onChangeText={setOpponentNames}
                style={styles.input}
                placeholder="例如：小李 / 老陈"
                placeholderTextColor={colors.textLight}
                maxLength={60}
              />
            </View>

            <Text style={styles.label}>比分（可选）</Text>
            <View style={styles.scoreRow}>
              <View style={styles.scoreBox}>
                <Text style={styles.scoreCaption}>我方</Text>
                <TextInput
                  value={scoreFor}
                  onChangeText={setScoreFor}
                  style={styles.scoreInput}
                  placeholder="11"
                  placeholderTextColor={colors.textLight}
                  keyboardType="number-pad"
                  maxLength={2}
                />
              </View>
              <Text style={styles.scoreColon}>:</Text>
              <View style={styles.scoreBox}>
                <Text style={styles.scoreCaption}>对方</Text>
                <TextInput
                  value={scoreAgainst}
                  onChangeText={setScoreAgainst}
                  style={styles.scoreInput}
                  placeholder="9"
                  placeholderTextColor={colors.textLight}
                  keyboardType="number-pad"
                  maxLength={2}
                />
              </View>
            </View>

            <Text style={styles.label}>比赛日期</Text>
            <View style={styles.inputWrap}>
              <Ionicons name="calendar-outline" size={18} color={colors.textLight} />
              <TextInput
                value={playedAt}
                onChangeText={setPlayedAt}
                style={styles.input}
                placeholder="YYYY-MM-DD"
                placeholderTextColor={colors.textLight}
                maxLength={10}
              />
            </View>
          </Card>

          <SectionHeader title="技术表现" subtitle={DIMENSION_HINT} />
          <Card style={styles.skillCard}>
            {ASSESSMENT_SKILL_IDS.map((skillId, index) => {
              const skill = SKILLS.find((item) => item.id === skillId);
              if (!skill) return null;
              return (
                <View key={skillId} style={[styles.skillRow, index > 0 && styles.skillBorder]}>
                  <View style={styles.skillCopy}>
                    <Text style={styles.skillName}>{skill.nameZh}</Text>
                    <Text style={styles.skillEn}>{skill.nameEn}</Text>
                  </View>
                  <View style={styles.scoreButtons}>
                    {[1, 2, 3, 4, 5].map((value) => {
                      const active = scores[skillId] === value;
                      return (
                        <TouchableOpacity
                          key={value}
                          accessibilityLabel={`${skill.nameZh}${value}分`}
                          style={[styles.scoreButton, active && styles.scoreButtonActive]}
                          onPress={() => setScores((current) => ({ ...current, [skillId]: value }))}
                        >
                          <Text style={[styles.scoreButtonText, active && styles.scoreButtonTextActive]}>{value}</Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              );
            })}
          </Card>

          <Card style={styles.noteCard}>
            <Text style={styles.label}>现场观察（可选）</Text>
            <TextInput
              value={subjectNote}
              onChangeText={setSubjectNote}
              style={styles.noteInput}
              placeholder="例如：反手接发容易冒高，关键分倾向打直线"
              placeholderTextColor={colors.textLight}
              multiline
              maxLength={200}
            />
            <Text style={styles.noteCount}>{subjectNote.length}/200</Text>
          </Card>

          {error ? <Text style={styles.error}>{error}</Text> : null}
          <TouchableOpacity style={[styles.submit, saving && styles.disabled]} disabled={saving} onPress={() => void submit()}>
            <Text style={styles.submitText}>{saving ? "服务端分析中…" : "生成球友评估报告"}</Text>
            {!saving ? <Ionicons name="arrow-forward" size={18} color="#fff" /> : null}
          </TouchableOpacity>

          <SectionHeader title="最近评估" subtitle={`已记录 ${history.length} 位球友的比赛表现`} />
          {loading ? null : history.length ? history.slice(0, 5).map((item) => (
            <Link key={item.id} href={{ pathname: "/assessment/peer/report", params: { id: item.id } }} asChild>
              <TouchableOpacity style={styles.historyItem}>
                <View style={styles.historyRating}>
                  <Text style={styles.historyRatingText}>{item.overallRating.toFixed(1)}</Text>
                </View>
                <View style={styles.historyCopy}>
                  <Text style={styles.historyName}>{item.subjectName}</Text>
                  <Text style={styles.historyMeta}>
                    {item.matchType === "doubles" ? "双打" : "单打"}
                    {item.scoreFor !== null ? ` · ${item.scoreFor}:${item.scoreAgainst}` : ""}
                    {" · "}{new Date(item.playedAt).toLocaleDateString("zh-CN")}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.textLight} />
              </TouchableOpacity>
            </Link>
          )) : (
            <Card><Text style={styles.muted}>还没有球友评估记录，填写上方比赛信息开始第一次评估。</Text></Card>
          )}
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  eyebrow: { color: colors.secondaryDark, fontSize: 10, fontWeight: "900", letterSpacing: 1.8 },
  h1: { fontSize: fontSize.xl, lineHeight: 36, fontWeight: "900", color: colors.navy, letterSpacing: -0.8, marginTop: 3 },
  sub: { fontSize: fontSize.sm, color: colors.textMuted, lineHeight: 21, marginTop: spacing.xs, marginBottom: spacing.md },
  loading: { marginVertical: spacing.lg },
  label: { color: colors.textMuted, fontSize: fontSize.xs, fontWeight: "700", marginBottom: 6, marginTop: spacing.md },
  inputWrap: { flexDirection: "row", alignItems: "center", gap: spacing.sm, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceAlt, borderRadius: radius.md, paddingHorizontal: spacing.md, height: 46 },
  input: { flex: 1, color: colors.text, fontSize: fontSize.sm, height: "100%" },
  segment: { flexDirection: "row", padding: 4, backgroundColor: colors.surfaceAlt, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border },
  segmentItem: { flex: 1, alignItems: "center", paddingVertical: 9, borderRadius: radius.sm },
  segmentActive: { backgroundColor: colors.navy },
  segmentText: { color: colors.textMuted, fontSize: fontSize.sm, fontWeight: "700" },
  segmentTextActive: { color: "#fff" },
  scoreRow: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  scoreBox: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceAlt, borderRadius: radius.md, paddingHorizontal: spacing.lg, height: 46 },
  scoreCaption: { color: colors.textMuted, fontSize: fontSize.xs, fontWeight: "700" },
  scoreInput: { color: colors.text, fontSize: fontSize.lg, fontWeight: "800", minWidth: 48, textAlign: "right", height: "100%" },
  scoreColon: { color: colors.textLight, fontSize: fontSize.lg, fontWeight: "800" },
  skillCard: { paddingVertical: 0 },
  skillRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: spacing.md },
  skillBorder: { borderTopWidth: 1, borderTopColor: colors.border },
  skillCopy: { flex: 1, paddingRight: spacing.sm },
  skillName: { color: colors.text, fontSize: fontSize.sm, fontWeight: "700" },
  skillEn: { color: colors.textMuted, fontSize: 10, marginTop: 2 },
  scoreButtons: { flexDirection: "row", gap: 5 },
  scoreButton: { width: 32, height: 32, borderRadius: 10, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, alignItems: "center", justifyContent: "center" },
  scoreButtonActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  scoreButtonText: { color: colors.textMuted, fontSize: fontSize.xs, fontWeight: "800" },
  scoreButtonTextActive: { color: "#fff" },
  noteCard: { paddingBottom: spacing.md },
  noteInput: { minHeight: 72, color: colors.text, fontSize: fontSize.sm, lineHeight: 21, textAlignVertical: "top", paddingTop: 4 },
  noteCount: { color: colors.textLight, fontSize: 10, textAlign: "right" },
  submit: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing.sm, backgroundColor: colors.primary, borderRadius: radius.pill, paddingVertical: spacing.md, marginTop: spacing.md },
  submitText: { color: "#fff", fontSize: fontSize.md, fontWeight: "800" },
  disabled: { opacity: 0.6 },
  error: { color: colors.danger, fontSize: fontSize.sm, lineHeight: 20, marginTop: spacing.md },
  historyItem: { flexDirection: "row", alignItems: "center", backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: spacing.md, marginBottom: spacing.md },
  historyRating: { width: 46, height: 46, borderRadius: 15, backgroundColor: colors.primarySoft, alignItems: "center", justifyContent: "center", marginRight: spacing.md },
  historyRatingText: { color: colors.primaryDark, fontSize: fontSize.md, fontWeight: "900" },
  historyCopy: { flex: 1 },
  historyName: { color: colors.text, fontSize: fontSize.sm, fontWeight: "800" },
  historyMeta: { color: colors.textMuted, fontSize: 11, marginTop: 3 },
  muted: { color: colors.textMuted, fontSize: fontSize.sm, lineHeight: 21 },
});
