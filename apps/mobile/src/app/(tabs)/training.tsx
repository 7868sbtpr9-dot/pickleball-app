import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Link, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import type { TrainingDrill } from "@pickleball/core";
import { AuthRequired } from "../../components/AuthRequired";
import { Card } from "../../components/Card";
import { Screen } from "../../components/Screen";
import { SectionHeader } from "../../components/SectionHeader";
import { colors, fontSize, radius, shadow, spacing } from "../../theme";
import {
  ApiError,
  generateTrainingPlan,
  getCategories,
  getDrills,
  getSkills,
  getTrainingPlans,
  getTrainingRecommendations,
  hasAuthToken,
  type TrainingContext,
  type TrainingPlan,
  type TrainingRecommendation,
} from "../../services/api";
import type { Skill, SkillCategory } from "../../data/types";

const DEFAULT_CONTEXT: TrainingContext = { availableMinutes: 30, hasPartner: true, hasCourt: true };
type DrillFilter = "all" | "solo" | "noCourt";

export default function TrainingScreen() {
  const [mode, setMode] = useState<"coaching" | "skills">("coaching");
  const [categories, setCategories] = useState<SkillCategory[]>([]);
  const [skills, setSkills] = useState<Skill[]>([]);
  const [activeCat, setActiveCat] = useState<string | undefined>();
  const [drills, setDrills] = useState<TrainingDrill[]>([]);
  const [drillFilter, setDrillFilter] = useState<DrillFilter>("all");
  const [context, setContext] = useState<TrainingContext>(DEFAULT_CONTEXT);
  const [recommendations, setRecommendations] = useState<TrainingRecommendation[]>([]);
  const [plans, setPlans] = useState<TrainingPlan[]>([]);
  const [needsAuth, setNeedsAuth] = useState(false);
  const [assessmentRequired, setAssessmentRequired] = useState(false);
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    void Promise.all([getCategories(), getDrills()]).then(([categoryItems, drillItems]) => {
      setCategories(categoryItems);
      setDrills(drillItems);
    }).catch((cause) => setError(cause instanceof Error ? cause.message : "训练内容加载失败"));
  }, []);
  useEffect(() => {
    getSkills(activeCat).then(setSkills);
  }, [activeCat]);

  const loadRecommendations = useCallback(async (nextContext: TrainingContext) => {
    setLoading(true);
    setError("");
    try {
      const result = await getTrainingRecommendations(nextContext);
      setRecommendations(result.items);
      setAssessmentRequired(false);
    } catch (cause) {
      if (cause instanceof ApiError && cause.code === "ASSESSMENT_REQUIRED") {
        setAssessmentRequired(true);
        setRecommendations([]);
      } else {
        setError(cause instanceof Error ? cause.message : "推荐加载失败");
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => {
    let active = true;
    const load = async () => {
      if (!(await hasAuthToken())) {
        if (active) {
          setNeedsAuth(true);
          setPlans([]);
          setRecommendations([]);
        }
        return;
      }
      if (active) setNeedsAuth(false);
      try {
        const planItems = await getTrainingPlans();
        if (active) setPlans(planItems);
        await loadRecommendations(DEFAULT_CONTEXT);
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : "训练数据加载失败");
      }
    };
    void load();
    return () => { active = false; };
  }, [loadRecommendations]));

  const createPlan = async () => {
    setGenerating(true);
    setError("");
    try {
      const plan = await generateTrainingPlan(context);
      setPlans((current) => [plan, ...current.filter((item) => item.id !== plan.id)]);
    } catch (cause) {
      if (cause instanceof ApiError && cause.code === "ASSESSMENT_REQUIRED") setAssessmentRequired(true);
      setError(cause instanceof Error ? cause.message : "计划生成失败");
    } finally {
      setGenerating(false);
    }
  };

  const chooseContext = (patch: Partial<TrainingContext>) => {
    const next = { ...context, ...patch };
    setContext(next);
    if (!needsAuth && !assessmentRequired) void loadRecommendations(next);
  };

  const currentPlan = plans.find((plan) => plan.status === "active")
    ?? plans.find((plan) => plan.status === "completed")
    ?? plans[0];
  const visibleDrills = drills.filter((drill) =>
    drillFilter === "all" || drillFilter === "solo" && !drill.needsPartner || drillFilter === "noCourt" && !drill.needsCourt,
  );

  return (
    <Screen>
      <LinearGradient colors={[colors.navy, colors.navyLight, "#14676B"]} style={[styles.hero, shadow.floating]}>
        <View pointerEvents="none" style={styles.heroCircle} />
        <View style={styles.heroTop}>
          <View style={styles.heroIcon}><Ionicons name="fitness" size={25} color={colors.navy} /></View>
          <View style={styles.heroBadge}><Text style={styles.heroBadgeText}>TRAINING LAB</Text></View>
        </View>
        <Text style={styles.heroTitle}>练得精准，才能打得稳定</Text>
        <Text style={styles.heroSub}>能力短板 → 个性计划 → 执行打卡 → 进步分析</Text>
        <View style={styles.heroFlow}>
          {["发现短板", "专注训练", "看见进步"].map((label, index) => (
            <View key={label} style={styles.flowStep}>
              <Text style={styles.flowNumber}>0{index + 1}</Text>
              <Text style={styles.flowText}>{label}</Text>
            </View>
          ))}
        </View>
      </LinearGradient>

      <View style={styles.modeSwitch}>
        <TouchableOpacity style={[styles.modeButton, mode === "coaching" && styles.modeActive]} onPress={() => setMode("coaching")}>
          <Ionicons name="sparkles-outline" size={16} color={mode === "coaching" ? "#fff" : colors.textMuted} />
          <Text style={[styles.modeText, mode === "coaching" && styles.modeTextActive]}>训练中心</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.modeButton, mode === "skills" && styles.modeActive]} onPress={() => setMode("skills")}>
          <Ionicons name="library-outline" size={16} color={mode === "skills" ? "#fff" : colors.textMuted} />
          <Text style={[styles.modeText, mode === "skills" && styles.modeTextActive]}>技术动作库</Text>
        </TouchableOpacity>
      </View>

      {error ? <Text style={styles.error}>{error}</Text> : null}
      {mode === "coaching" ? (
        <>
          <SectionHeader title="本次训练条件" subtitle="推荐和计划会在服务端按条件重新生成" />
          <Card>
            <Text style={styles.fieldLabel}>可用时间</Text>
            <View style={styles.choiceRow}>
              {[15, 30, 45, 60].map((minutes) => (
                <TouchableOpacity
                  key={minutes}
                  style={[styles.timeChoice, context.availableMinutes === minutes && styles.choiceActive]}
                  onPress={() => chooseContext({ availableMinutes: minutes })}
                >
                  <Text style={[styles.choiceText, context.availableMinutes === minutes && styles.choiceTextActive]}>{minutes} 分钟</Text>
                </TouchableOpacity>
              ))}
            </View>
            <View style={styles.toggleRow}>
              <TouchableOpacity
                style={[styles.conditionToggle, context.hasPartner && styles.conditionActive]}
                onPress={() => chooseContext({ hasPartner: !context.hasPartner })}
              >
                <Ionicons name="people-outline" size={18} color={context.hasPartner ? colors.secondaryDark : colors.textMuted} />
                <Text style={[styles.conditionText, context.hasPartner && styles.conditionTextActive]}>{context.hasPartner ? "有搭档" : "无搭档"}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.conditionToggle, context.hasCourt && styles.conditionActive]}
                onPress={() => chooseContext({ hasCourt: !context.hasCourt })}
              >
                <Ionicons name="location-outline" size={18} color={context.hasCourt ? colors.secondaryDark : colors.textMuted} />
                <Text style={[styles.conditionText, context.hasCourt && styles.conditionTextActive]}>{context.hasCourt ? "有球场" : "无球场"}</Text>
              </TouchableOpacity>
            </View>
            {!needsAuth && !assessmentRequired ? (
              <View style={styles.actionRow}>
                <TouchableOpacity style={styles.refreshButton} disabled={loading || generating} onPress={() => void loadRecommendations(context)}>
                  <Ionicons name="refresh" size={17} color={colors.secondaryDark} />
                  <Text style={styles.refreshText}>更新推荐</Text>
                </TouchableOpacity>
                <TouchableOpacity accessibilityLabel="生成个性化训练计划" style={[styles.generateButton, generating && styles.disabled]} disabled={generating || loading} onPress={createPlan}>
                  <Text style={styles.generateText}>{generating ? "生成中…" : "生成计划"}</Text>
                  <Ionicons name="arrow-forward" size={17} color="#fff" />
                </TouchableOpacity>
              </View>
            ) : null}
          </Card>

          {needsAuth ? <AuthRequired /> : null}
          {assessmentRequired && !needsAuth ? (
            <Card style={styles.assessmentCard}>
              <Ionicons name="analytics-outline" size={30} color={colors.primary} />
              <Text style={styles.assessmentTitle}>先建立能力基线</Text>
              <Text style={styles.muted}>完成 V2 能力自评后，系统才能根据真实短板生成训练计划。</Text>
              <Link href="/assessment/v2" style={styles.primaryLink}>开始能力自评</Link>
            </Card>
          ) : null}

          {!needsAuth && currentPlan ? (
            <>
              <SectionHeader title={currentPlan.name} subtitle={`${currentPlan.items.filter((item) => item.status === "completed").length}/${currentPlan.items.length} 项已完成 · ${currentPlan.status === "completed" ? "计划完成" : "进行中"}`} />
              <Card style={styles.planCard}>
                {currentPlan.items.map((item, index) => (
                  <Link
                    key={item.id}
                    href={{ pathname: "/training/session", params: { planItemId: item.id, drillId: item.drillId } }}
                    asChild
                  >
                    <TouchableOpacity accessibilityLabel={`${item.status === "completed" ? "查看" : "开始"}${item.drill.nameZh}`} style={StyleSheet.flatten([styles.planItem, index > 0 && styles.planItemBorder])}>
                      <View style={[styles.planCheck, item.status === "completed" && styles.planCheckDone]}>
                        <Ionicons name={item.status === "completed" ? "checkmark" : "play"} size={16} color={item.status === "completed" ? "#fff" : colors.primary} />
                      </View>
                      <View style={styles.planCopy}>
                        <Text style={styles.planName}>{item.drill.nameZh}</Text>
                        <Text style={styles.planMeta}>{item.targetDurationMin} 分钟 · 目标 {item.targetReps} 次 · {item.scheduledDate.slice(5)}</Text>
                        <Text style={styles.planReason} numberOfLines={2}>{item.recommendationReason}</Text>
                      </View>
                      <Ionicons name="chevron-forward" size={18} color={colors.textLight} />
                    </TouchableOpacity>
                  </Link>
                ))}
              </Card>
            </>
          ) : null}

          {!needsAuth && !assessmentRequired ? (
            <>
              <SectionHeader title="为什么练这些" subtitle={loading ? "正在根据条件更新…" : "每条建议都有可解释依据"} />
              {loading ? <ActivityIndicator color={colors.primary} style={styles.loading} /> : null}
              {!loading && recommendations.slice(0, 3).map((recommendation, index) => (
                <Card key={recommendation.drillId} style={styles.recommendationCard}>
                  <View style={styles.recommendationTop}>
                    <View style={styles.rank}><Text style={styles.rankText}>{String(index + 1).padStart(2, "0")}</Text></View>
                    <View style={styles.recommendationTitleWrap}>
                      <Text style={styles.recommendationName}>{recommendation.drill.nameZh}</Text>
                      <Text style={styles.recommendationEn}>{recommendation.drill.nameEn}</Text>
                    </View>
                    <View style={styles.durationBadge}><Text style={styles.durationText}>{recommendation.drill.durationMin} min</Text></View>
                  </View>
                  <Text style={styles.reason}>{recommendation.reason}</Text>
                  <Link href={{ pathname: "/training/drill/[id]", params: { id: recommendation.drillId } }} asChild>
                    <TouchableOpacity accessibilityLabel={`查看${recommendation.drill.nameZh}训练详情`} style={styles.detailLink}>
                      <Text style={styles.detailLinkText}>查看步骤与成功标准</Text>
                      <Ionicons name="chevron-forward" size={14} color={colors.secondaryDark} />
                    </TouchableOpacity>
                  </Link>
                </Card>
              ))}
            </>
          ) : null}

          <Link href="/training/analytics" asChild>
            <TouchableOpacity style={styles.analyticsBanner}>
              <View style={styles.analyticsIcon}><Ionicons name="stats-chart" size={24} color={colors.secondaryDark} /></View>
              <View style={styles.analyticsCopy}>
                <Text style={styles.analyticsTitle}>训练进步分析</Text>
                <Text style={styles.analyticsText}>查看能力变化、成功率趋势与下一重点</Text>
              </View>
              <Ionicons name="arrow-forward" size={20} color={colors.secondaryDark} />
            </TouchableOpacity>
          </Link>

          <SectionHeader title="Drill 训练库" subtitle={`${visibleDrills.length} 个可执行训练，含步骤与成功标准`} />
          <View style={styles.filterRow}>
            {([ ["all", "全部"], ["solo", "无需搭档"], ["noCourt", "无需球场"] ] as const).map(([value, label]) => (
              <TouchableOpacity key={value} style={[styles.filterChip, drillFilter === value && styles.filterActive]} onPress={() => setDrillFilter(value)}>
                <Text style={[styles.filterText, drillFilter === value && styles.filterTextActive]}>{label}</Text>
              </TouchableOpacity>
            ))}
          </View>
          {visibleDrills.map((drill) => (
            <Card key={drill.id} style={styles.drillCard}>
              <View style={styles.drillHeader}>
                <View style={styles.drillCopy}>
                  <Text style={styles.drillEn}>{drill.nameEn}</Text>
                  <Text style={styles.drillName}>{drill.nameZh}</Text>
                </View>
                <View style={styles.levelBadge}><Text style={styles.levelText}>{drill.applicableLevels[0]}+</Text></View>
              </View>
              <Text style={styles.drillPurpose}>{drill.purpose}</Text>
              <View style={styles.drillMeta}>
                <Text style={styles.metaText}>{drill.durationMin} 分钟</Text>
                <Text style={styles.metaText}>{drill.repetitions} 次</Text>
                <Text style={styles.metaText}>{drill.needsPartner ? "需搭档" : "可单人"}</Text>
                <Text style={styles.metaText}>{drill.needsCourt ? "需球场" : "不限场地"}</Text>
              </View>
              <View style={styles.drillActions}>
                <View style={styles.linkGroup}>
                  <Link href={{ pathname: "/training/drill/[id]", params: { id: drill.id } }} style={styles.skillLink}>训练详情</Link>
                  <Link href={`/skill/${drill.skillId}`} style={styles.skillLink}>技术要领</Link>
                </View>
                <Link href={{ pathname: "/training/session", params: { drillId: drill.id } }} asChild>
                  <TouchableOpacity style={styles.startButton}><Text style={styles.startButtonText}>开始训练</Text><Ionicons name="play" size={14} color="#fff" /></TouchableOpacity>
                </Link>
              </View>
            </Card>
          ))}
        </>
      ) : (
        <>
          <SectionHeader title="按技术分类" subtitle={`当前显示 ${skills.length} 个动作`} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
            <TouchableOpacity style={[styles.filterChip, !activeCat && styles.filterActive]} onPress={() => setActiveCat(undefined)}>
              <Text style={[styles.filterText, !activeCat && styles.filterTextActive]}>全部</Text>
            </TouchableOpacity>
            {categories.map((category) => (
              <TouchableOpacity key={category.id} style={[styles.filterChip, activeCat === category.id && styles.filterActive]} onPress={() => setActiveCat(category.id)}>
                <Text style={[styles.filterText, activeCat === category.id && styles.filterTextActive]}>{category.nameZh}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
          {skills.map((skill, index) => {
            const category = categories.find((item) => item.id === skill.categoryId);
            return (
              <Link key={skill.id} href={`/skill/${skill.id}`} asChild>
                <TouchableOpacity>
                  <Card style={styles.skillCard}>
                    <View style={styles.drillHeader}>
                      <View style={styles.skillIndex}><Text style={styles.skillIndexText}>{String(index + 1).padStart(2, "0")}</Text></View>
                      <View style={styles.drillCopy}>
                        <Text style={styles.drillEn}>{skill.nameEn}</Text>
                        <Text style={styles.drillName}>{skill.nameZh}</Text>
                      </View>
                      <View style={styles.levelBadge}><Text style={styles.levelText}>{skill.applicableLevels[0]}+</Text></View>
                    </View>
                    <Text style={styles.drillPurpose} numberOfLines={2}>{skill.intro}</Text>
                    <View style={styles.skillFooter}>
                      <Text style={styles.categoryText}>{category?.nameEn}</Text>
                      <Text style={styles.metaText}>难度 {skill.difficulty}/5</Text>
                      <Ionicons name="chevron-forward" size={18} color={colors.textLight} />
                    </View>
                  </Card>
                </TouchableOpacity>
              </Link>
            );
          })}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { borderRadius: radius.xl, padding: spacing.xl, marginBottom: spacing.lg, overflow: "hidden" },
  heroCircle: { position: "absolute", width: 200, height: 200, borderRadius: 100, borderWidth: 22, borderColor: "rgba(255,255,255,0.045)", right: -75, top: -65 },
  heroTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  heroIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: colors.accent, alignItems: "center", justifyContent: "center" },
  heroBadge: { borderWidth: 1, borderColor: "rgba(255,255,255,0.18)", borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: 6 },
  heroBadgeText: { color: colors.accent, fontSize: 9, fontWeight: "900", letterSpacing: 1.5 },
  heroTitle: { color: "#fff", fontSize: fontSize.xl, lineHeight: 36, fontWeight: "900", letterSpacing: -0.7, marginTop: spacing.lg },
  heroSub: { color: "rgba(255,255,255,0.62)", fontSize: fontSize.xs, lineHeight: 19, marginTop: 3 },
  heroFlow: { flexDirection: "row", backgroundColor: "rgba(5,24,39,0.24)", borderRadius: radius.md, padding: spacing.md, marginTop: spacing.xl },
  flowStep: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5 },
  flowNumber: { color: colors.accent, fontSize: 10, fontWeight: "900" },
  flowText: { color: "#fff", fontSize: 11, fontWeight: "700" },
  modeSwitch: { flexDirection: "row", padding: 4, backgroundColor: colors.border, borderRadius: radius.md, marginBottom: spacing.xl },
  modeButton: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 11, borderRadius: radius.sm },
  modeActive: { backgroundColor: colors.navy },
  modeText: { color: colors.textMuted, fontSize: fontSize.sm, fontWeight: "700" },
  modeTextActive: { color: "#fff" },
  fieldLabel: { color: colors.textMuted, fontSize: fontSize.xs, fontWeight: "700", marginBottom: spacing.sm },
  choiceRow: { flexDirection: "row", gap: spacing.sm },
  timeChoice: { flex: 1, alignItems: "center", paddingVertical: 10, borderRadius: radius.sm, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border },
  choiceActive: { backgroundColor: colors.navy, borderColor: colors.navy },
  choiceText: { color: colors.textMuted, fontSize: 11, fontWeight: "700" },
  choiceTextActive: { color: "#fff" },
  toggleRow: { flexDirection: "row", gap: spacing.md, marginTop: spacing.lg },
  conditionToggle: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: spacing.md, borderRadius: radius.md, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border },
  conditionActive: { backgroundColor: colors.secondarySoft, borderColor: "rgba(13,159,154,0.25)" },
  conditionText: { color: colors.textMuted, fontSize: fontSize.xs, fontWeight: "700" },
  conditionTextActive: { color: colors.secondaryDark },
  actionRow: { flexDirection: "row", gap: spacing.md, marginTop: spacing.lg },
  refreshButton: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, borderWidth: 1, borderColor: colors.secondary, borderRadius: radius.pill },
  refreshText: { color: colors.secondaryDark, fontSize: fontSize.xs, fontWeight: "800" },
  generateButton: { flex: 1.2, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, backgroundColor: colors.primary, borderRadius: radius.pill, paddingVertical: spacing.md },
  generateText: { color: "#fff", fontSize: fontSize.sm, fontWeight: "800" },
  disabled: { opacity: 0.55 },
  assessmentCard: { alignItems: "center", backgroundColor: colors.primarySoft, borderColor: "#FFD8C7" },
  assessmentTitle: { color: colors.navy, fontSize: fontSize.lg, fontWeight: "900", marginTop: spacing.md },
  primaryLink: { backgroundColor: colors.primary, color: "#fff", overflow: "hidden", borderRadius: radius.pill, paddingVertical: spacing.md, paddingHorizontal: spacing.xl, fontWeight: "800", marginTop: spacing.lg },
  planCard: { paddingTop: 0, paddingBottom: 0, borderLeftWidth: 4, borderLeftColor: colors.primary },
  planItem: { flexDirection: "row", alignItems: "center", paddingVertical: spacing.lg },
  planItemBorder: { borderTopWidth: 1, borderTopColor: colors.border },
  planCheck: { width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center", backgroundColor: colors.primarySoft, marginRight: spacing.md },
  planCheckDone: { backgroundColor: colors.success },
  planCopy: { flex: 1, paddingRight: spacing.sm },
  planName: { color: colors.text, fontSize: fontSize.sm, fontWeight: "800" },
  planMeta: { color: colors.secondaryDark, fontSize: 11, fontWeight: "600", marginTop: 3 },
  planReason: { color: colors.textMuted, fontSize: 10, lineHeight: 15, marginTop: 5 },
  loading: { marginVertical: spacing.xl },
  recommendationCard: { borderLeftWidth: 3, borderLeftColor: colors.secondary },
  recommendationTop: { flexDirection: "row", alignItems: "center" },
  rank: { width: 34, height: 34, borderRadius: 11, backgroundColor: colors.secondarySoft, alignItems: "center", justifyContent: "center", marginRight: spacing.md },
  rankText: { color: colors.secondaryDark, fontSize: 11, fontWeight: "900" },
  recommendationTitleWrap: { flex: 1 },
  recommendationName: { color: colors.text, fontSize: fontSize.sm, fontWeight: "800" },
  recommendationEn: { color: colors.secondaryDark, fontSize: 10, fontWeight: "600", marginTop: 2 },
  durationBadge: { backgroundColor: colors.accentSoft, borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 5 },
  durationText: { color: colors.warning, fontSize: 10, fontWeight: "800" },
  reason: { color: colors.textMuted, fontSize: fontSize.xs, lineHeight: 19, marginTop: spacing.md },
  detailLink: { flexDirection: "row", alignItems: "center", alignSelf: "flex-start", gap: 3, marginTop: spacing.md },
  detailLinkText: { color: colors.secondaryDark, fontSize: 11, fontWeight: "800" },
  analyticsBanner: { flexDirection: "row", alignItems: "center", backgroundColor: colors.secondarySoft, borderRadius: radius.lg, borderWidth: 1, borderColor: "rgba(13,159,154,0.16)", padding: spacing.lg, marginBottom: spacing.xl },
  analyticsIcon: { width: 46, height: 46, borderRadius: 15, backgroundColor: "#fff", alignItems: "center", justifyContent: "center", marginRight: spacing.md },
  analyticsCopy: { flex: 1 },
  analyticsTitle: { color: colors.navy, fontSize: fontSize.sm, fontWeight: "900" },
  analyticsText: { color: colors.secondaryDark, fontSize: 11, lineHeight: 17, marginTop: 3 },
  filterRow: { flexDirection: "row", gap: spacing.sm, marginBottom: spacing.lg },
  filterChip: { paddingHorizontal: spacing.lg, paddingVertical: 9, borderRadius: radius.pill, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, marginRight: spacing.sm },
  filterActive: { backgroundColor: colors.navy, borderColor: colors.navy },
  filterText: { color: colors.textMuted, fontSize: fontSize.xs, fontWeight: "700" },
  filterTextActive: { color: "#fff" },
  drillCard: { marginBottom: spacing.md },
  drillHeader: { flexDirection: "row", alignItems: "center" },
  drillCopy: { flex: 1 },
  drillEn: { color: colors.secondaryDark, fontSize: 10, fontWeight: "800", letterSpacing: 0.2 },
  drillName: { color: colors.text, fontSize: fontSize.md, fontWeight: "800", marginTop: 3 },
  levelBadge: { backgroundColor: colors.primarySoft, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 5 },
  levelText: { color: colors.primaryDark, fontSize: 11, fontWeight: "800" },
  drillPurpose: { color: colors.textMuted, fontSize: fontSize.xs, lineHeight: 20, marginTop: spacing.md },
  drillMeta: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: spacing.md },
  metaText: { color: colors.textMuted, fontSize: 10, backgroundColor: colors.surfaceAlt, borderRadius: radius.sm, paddingHorizontal: spacing.sm, paddingVertical: 5, overflow: "hidden" },
  drillActions: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: spacing.lg },
  linkGroup: { flexDirection: "row", alignItems: "center", gap: spacing.lg },
  skillLink: { color: colors.secondaryDark, fontSize: fontSize.xs, fontWeight: "800", paddingVertical: spacing.sm },
  startButton: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: colors.primary, borderRadius: radius.pill, paddingHorizontal: spacing.lg, paddingVertical: 10 },
  startButtonText: { color: "#fff", fontSize: fontSize.xs, fontWeight: "800" },
  filters: { paddingBottom: spacing.lg },
  skillCard: { padding: spacing.lg },
  skillIndex: { width: 38, height: 38, borderRadius: 12, backgroundColor: colors.surfaceAlt, alignItems: "center", justifyContent: "center", marginRight: spacing.md },
  skillIndexText: { color: colors.textLight, fontSize: 11, fontWeight: "900" },
  skillFooter: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: spacing.md },
  categoryText: { color: colors.secondaryDark, fontSize: 10, fontWeight: "700" },
  muted: { color: colors.textMuted, fontSize: fontSize.sm, lineHeight: 21, textAlign: "center", marginTop: spacing.sm },
  error: { color: colors.danger, fontSize: fontSize.sm, lineHeight: 20, marginBottom: spacing.md },
});
