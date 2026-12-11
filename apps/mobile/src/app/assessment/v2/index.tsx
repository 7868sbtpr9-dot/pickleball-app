import { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { Link, router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { AuthRequired } from "../../../components/AuthRequired";
import { Card } from "../../../components/Card";
import { Screen } from "../../../components/Screen";
import { SectionHeader } from "../../../components/SectionHeader";
import {
  createAssessmentV2Session,
  getAssessmentV2Catalog,
  getAssessmentV2Drafts,
  getAssessmentV2History,
  hasAuthToken,
  updateAssessmentV2Session,
  type AssessmentV2Catalog,
  type AssessmentV2Input,
  type AssessmentV2Session,
} from "../../../services/api";
import { colors, fontSize, radius, spacing } from "../../../theme";

const STEPS = ["基础资料", "技术自评", "专项实测", "实战表现", "生成报告"];

const TEST_TARGET_SKILL: Record<string, string> = {
  v2_t01: "v2_a03",
  v2_t02: "v2_b04",
  v2_t03: "v2_c03",
  v2_t04: "v2_d08",
  v2_t05: "v2_d05",
  v2_t06: "v2_e03",
  v2_t07: "v2_f06",
  v2_t08: "v2_g07",
  v2_t09: "v2_h07",
  v2_t10: "v2_i04",
  v2_t11: "v2_i08",
  v2_t12: "v2_k12",
  v2_t13: "v2_l11",
  v2_t14: "v2_l06",
};

interface DimensionState {
  mastery: number | null;
  consistency: number | null;
  application: number | null;
}

interface TestInput {
  attempts: string;
  successes: string;
  invalid: string;
}

function emptyDimensions(): DimensionState {
  return { mastery: null, consistency: null, application: null };
}

export default function AssessmentV2Screen() {
  const [catalog, setCatalog] = useState<AssessmentV2Catalog | null>(null);
  const [history, setHistory] = useState<AssessmentV2Session[]>([]);
  const [draftSession, setDraftSession] = useState<AssessmentV2Session | null>(null);
  const [step, setStep] = useState(0);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [needsAuth, setNeedsAuth] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [goalLevel, setGoalLevel] = useState<number | null>(3.5);
  const [years, setYears] = useState("");
  const [weekly, setWeekly] = useState("");
  const [experience, setExperience] = useState("");
  const [goal, setGoal] = useState("");
  const [hasPartner, setHasPartner] = useState<boolean | null>(null);

  const [selfScores, setSelfScores] = useState<Record<string, DimensionState>>({});
  const [expanded, setExpanded] = useState<string | null>("cat_serve");
  const [testInputs, setTestInputs] = useState<Record<string, TestInput>>({});
  const [matchScores, setMatchScores] = useState<Record<string, number | null>>({});

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const data = await getAssessmentV2Catalog();
        if (!active) return;
        setCatalog(data);
        setTestInputs(Object.fromEntries(
          data.tests.map((test) => [test.id, { attempts: String(test.defaultAttempts), successes: "", invalid: "0" }]),
        ));
        if (await hasAuthToken()) {
          const [items, drafts] = await Promise.all([getAssessmentV2History(), getAssessmentV2Drafts()]);
          if (active) {
            setHistory(items);
            setDraftSession(drafts[0] ?? null);
          }
        } else if (active) {
          setNeedsAuth(true);
        }
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : "评估目录加载失败");
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => { active = false; };
  }, []);

  const itemsByCategory = useMemo(() => {
    const map: Record<string, AssessmentV2Catalog["items"]> = {};
    for (const category of catalog?.categories ?? []) {
      map[category.id] = (catalog?.items ?? []).filter((item) => item.categoryId === category.id);
    }
    return map;
  }, [catalog]);

  const selfCount = Object.values(selfScores).filter((item) =>
    item.mastery !== null || item.consistency !== null || item.application !== null).length;
  const testCount = catalog
    ? catalog.tests.filter((test) => (testInputs[test.id]?.successes ?? "").trim() !== "").length
    : 0;
  const matchCount = Object.values(matchScores).filter((score) => score !== null).length;

  const resumeDraft = () => {
    const draft = draftSession;
    if (!draft || !catalog) return;
    setSessionId(draft.id);
    setGoalLevel(draft.goalLevel);
    setYears(draft.profile.yearsPlaying !== null && draft.profile.yearsPlaying !== undefined ? String(draft.profile.yearsPlaying) : "");
    setWeekly(draft.profile.weeklySessions !== null && draft.profile.weeklySessions !== undefined ? String(draft.profile.weeklySessions) : "");
    setExperience(draft.profile.experience ?? "");
    setGoal(draft.profile.goal ?? "");
    setHasPartner(draft.profile.hasPartner ?? null);
    setSelfScores(Object.fromEntries(draft.selfScores.map((item) => [item.skillId, {
      mastery: item.mastery ?? null,
      consistency: item.consistency ?? null,
      application: item.application ?? null,
    }])));
    setTestInputs((current) => {
      const next = { ...current };
      for (const test of catalog.tests) {
        const target = TEST_TARGET_SKILL[test.id];
        const saved = draft.testResults.find((item) => item.skillId === target);
        if (saved) {
          next[test.id] = {
            attempts: String(saved.attempts),
            successes: String(saved.successes),
            invalid: String(saved.invalidAttempts ?? 0),
          };
        }
      }
      return next;
    });
    const restoredMatch: Record<string, number | null> = {};
    for (const category of catalog.categories) {
      const items = itemsByCategory[category.id] ?? [];
      const target = items.find((item) => item.isCore) ?? items[0];
      restoredMatch[category.id] = target
        ? draft.matchScores.find((item) => item.skillId === target.id)?.score ?? null
        : null;
    }
    setMatchScores(restoredMatch);
    setError("");
    setStep(1);
  };

  const setDimension = (skillId: string, dimension: keyof DimensionState, value: number) => {
    setSelfScores((current) => {
      const existing = current[skillId] ?? emptyDimensions();
      const next = { ...existing, [dimension]: existing[dimension] === value ? null : value };
      return { ...current, [skillId]: next };
    });
  };

  const buildPayload = useCallback((complete: boolean): AssessmentV2Input => {
    if (!catalog) throw new Error("评估目录尚未加载");
    const self = Object.entries(selfScores)
      .filter(([, item]) => item.mastery !== null || item.consistency !== null || item.application !== null)
      .map(([skillId, item]) => ({ skillId, ...item }));

    const tests = catalog.tests.flatMap((test) => {
      const raw = testInputs[test.id];
      if (!raw || raw.successes.trim() === "") return [];
      const skillId = TEST_TARGET_SKILL[test.id];
      if (!skillId) return [];
      const attempts = Number(raw.attempts);
      const successes = Number(raw.successes);
      const invalidAttempts = Number(raw.invalid || "0");
      if (!Number.isInteger(attempts) || attempts < 1) throw new Error(`${test.nameZh}：尝试次数需为大于 0 的整数`);
      if (!Number.isInteger(successes) || successes < 0 || successes > attempts) throw new Error(`${test.nameZh}：成功次数不合法`);
      if (!Number.isInteger(invalidAttempts) || invalidAttempts < 0 || successes + invalidAttempts > attempts) {
        throw new Error(`${test.nameZh}：成功 + 无效不能超过总尝试次数`);
      }
      return [{ skillId, attempts, successes, invalidAttempts }];
    });

    const matches = catalog.categories.flatMap((category) => {
      const score = matchScores[category.id];
      if (!score) return [];
      const items = itemsByCategory[category.id] ?? [];
      const target = items.find((item) => item.isCore) ?? items[0];
      return target ? [{ skillId: target.id, score }] : [];
    });

    if (complete && self.length === 0 && tests.length === 0 && matches.length === 0) {
      throw new Error("请至少完成一项自评、实测或实战评分");
    }

    return {
      profile: {
        yearsPlaying: years.trim() === "" ? null : Number(years),
        weeklySessions: weekly.trim() === "" ? null : Number(weekly),
        experience: experience.trim(),
        goal: goal.trim(),
        hasPartner,
      },
      goalLevel,
      selfScores: self,
      testResults: tests,
      matchScores: matches,
      complete,
    };
  }, [catalog, selfScores, testInputs, matchScores, itemsByCategory, years, weekly, experience, goal, hasPartner, goalLevel]);

  const persist = async (complete: boolean): Promise<boolean> => {
    setError("");
    setSaving(true);
    try {
      const payload = buildPayload(complete);
      const session = sessionId
        ? await updateAssessmentV2Session(sessionId, payload)
        : await createAssessmentV2Session(payload);
      if (!sessionId) setSessionId(session.id);
      if (complete) {
        router.push({ pathname: "/assessment/v2/report", params: { id: session.id } });
      }
      return true;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "保存失败");
      return false;
    } finally {
      setSaving(false);
    }
  };

  const next = async () => {
    if (await persist(false)) setStep((current) => Math.min(4, current + 1));
  };

  if (loading) {
    return <View style={styles.center}><ActivityIndicator color={colors.primary} /></View>;
  }
  if (needsAuth) {
    return <Screen><AuthRequired /></Screen>;
  }
  if (!catalog) {
    return <Screen><Card><Text style={styles.muted}>{error || "评估目录不可用"}</Text></Card></Screen>;
  }

  return (
    <Screen keyboardShouldPersistTaps="handled">
      <Text style={styles.eyebrow}>ASSESSMENT V2.0</Text>
      <Text style={styles.h1}>匹克球能力评估</Text>
      <Text style={styles.sub}>12 个一级分类 · {catalog.items.length} 项技术 · 自评 / 实测 / 实战分开记录，系统动态归一化。</Text>

      {draftSession ? (
        <TouchableOpacity style={styles.draftBanner} onPress={resumeDraft}>
          <View style={styles.draftIcon}><Ionicons name="time-outline" size={18} color={colors.primaryDark} /></View>
          <View style={styles.draftCopy}>
            <Text style={styles.draftTitle}>上次评估未完成</Text>
            <Text style={styles.draftMeta}>已保存 {draftSession.selfScores.length} 项自评 · {new Date(draftSession.updatedAt).toLocaleDateString("zh-CN")}</Text>
          </View>
          <Text style={styles.draftAction}>继续</Text>
        </TouchableOpacity>
      ) : null}

      <View style={styles.stepBar}>
        {STEPS.map((label, index) => (
          <View key={label} style={styles.stepItem}>
            <View style={[styles.stepDot, index <= step && styles.stepDotActive]}>
              <Text style={[styles.stepDotText, index <= step && styles.stepDotTextActive]}>{index + 1}</Text>
            </View>
            <Text style={[styles.stepLabel, index === step && styles.stepLabelActive]}>{label}</Text>
          </View>
        ))}
      </View>

      {error ? <Text style={styles.error}>{error}</Text> : null}

      {step === 0 ? (
        <>
          <SectionHeader title="基础资料" subtitle="用于解释评估结果，不会影响技术得分" />
          <Card>
            <Text style={styles.label}>评估目标等级</Text>
            <View style={styles.wrapChips}>
              {catalog.levels.map((level) => (
                <TouchableOpacity
                  key={level}
                  style={[styles.levelChip, goalLevel === level && styles.levelChipActive]}
                  onPress={() => setGoalLevel(level)}
                >
                  <Text style={[styles.levelText, goalLevel === level && styles.levelTextActive]}>{level.toFixed(1)}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <Text style={styles.label}>球龄（年）</Text>
            <View style={styles.inputWrap}>
              <TextInput value={years} onChangeText={setYears} keyboardType="decimal-pad" placeholder="例如 1.5" placeholderTextColor={colors.textLight} style={styles.input} />
            </View>
            <Text style={styles.label}>每周打球次数</Text>
            <View style={styles.inputWrap}>
              <TextInput value={weekly} onChangeText={setWeekly} keyboardType="number-pad" placeholder="例如 3" placeholderTextColor={colors.textLight} style={styles.input} />
            </View>
            <Text style={styles.label}>单打 / 双打经验</Text>
            <View style={styles.inputWrap}>
              <TextInput value={experience} onChangeText={setExperience} placeholder="例如 双打为主，偶尔单打" placeholderTextColor={colors.textLight} style={styles.input} />
            </View>
            <Text style={styles.label}>主要训练目标</Text>
            <View style={styles.inputWrap}>
              <TextInput value={goal} onChangeText={setGoal} placeholder="例如 稳定到 3.5，提升第三拍 Drop" placeholderTextColor={colors.textLight} style={styles.input} />
            </View>
            <Text style={styles.label}>固定搭档</Text>
            <View style={styles.segment}>
              {[["有", true], ["没有", false], ["暂不确定", null]].map(([label, value]) => (
                <TouchableOpacity
                  key={String(label)}
                  style={[styles.segmentItem, hasPartner === value && styles.segmentActive]}
                  onPress={() => setHasPartner(value as boolean | null)}
                >
                  <Text style={[styles.segmentText, hasPartner === value && styles.segmentTextActive]}>{label}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </Card>
        </>
      ) : null}

      {step === 1 ? (
        <>
          <SectionHeader title="技术自评" subtitle={`已评 ${selfCount}/${catalog.items.length} 项；不选即跳过，不会按 0 分计算`} />
          <Card style={styles.progressCard}>
            <Text style={styles.progressText}>每项按「动作掌握 / 训练稳定性 / 实战应用」分别打 1~5 分，可只填其中一项。</Text>
          </Card>
          {catalog.categories.map((category) => {
            const items = itemsByCategory[category.id] ?? [];
            const done = items.filter((item) => {
              const value = selfScores[item.id];
              return value && (value.mastery !== null || value.consistency !== null || value.application !== null);
            }).length;
            const open = expanded === category.id;
            return (
              <Card key={category.id} style={styles.categoryCard}>
                <TouchableOpacity style={styles.categoryHead} onPress={() => setExpanded(open ? null : category.id)}>
                  <View style={styles.categoryCopy}>
                    <Text style={styles.categoryName}>{category.nameZh}</Text>
                    <Text style={styles.categoryEn}>{category.nameEn} · {items.length} 项</Text>
                  </View>
                  <View style={styles.categoryMeta}>
                    <Text style={[styles.categoryProgress, done > 0 && styles.categoryProgressDone]}>{done}/{items.length}</Text>
                    <Ionicons name={open ? "chevron-up" : "chevron-down"} size={18} color={colors.textMuted} />
                  </View>
                </TouchableOpacity>
                {open ? items.map((item) => {
                  const value = selfScores[item.id] ?? emptyDimensions();
                  return (
                    <View key={item.id} style={styles.item}>
                      <View style={styles.itemHead}>
                        <Text style={styles.itemCode}>{item.code}</Text>
                        <Text style={styles.itemName}>{item.nameZh}</Text>
                        {item.isAdvanced ? <View style={styles.advancedTag}><Text style={styles.advancedText}>进阶</Text></View> : null}
                      </View>
                      <DimensionRow label="掌握" value={value.mastery} onChange={(score) => setDimension(item.id, "mastery", score)} />
                      <DimensionRow label="稳定" value={value.consistency} onChange={(score) => setDimension(item.id, "consistency", score)} />
                      <DimensionRow label="实战" value={value.application} onChange={(score) => setDimension(item.id, "application", score)} />
                    </View>
                  );
                }) : null}
              </Card>
            );
          })}
        </>
      ) : null}

      {step === 2 ? (
        <>
          <SectionHeader title="专项实测" subtitle={`已填写 ${testCount} 项；只填实际做过的测试，可跳过`} />
          {catalog.tests.map((test) => {
            const input = testInputs[test.id] ?? { attempts: String(test.defaultAttempts), successes: "", invalid: "0" };
            const rate = Number(input.attempts) > 0 && input.successes !== ""
              ? Math.round((Number(input.successes) / Math.max(1, Number(input.attempts) - Number(input.invalid || 0))) * 100)
              : null;
            return (
              <Card key={test.id}>
                <View style={styles.testHead}>
                  <Text style={styles.testCode}>{test.code}</Text>
                  <Text style={styles.testName}>{test.nameZh}</Text>
                  {rate !== null && Number.isFinite(rate) ? <Text style={styles.testRate}>{rate}%</Text> : null}
                </View>
                <Text style={styles.testDesc}>{test.instructions}</Text>
                <View style={styles.testInputs}>
                  <TestField label="尝试" value={input.attempts} onChange={(value) => setTestInputs((current) => ({ ...current, [test.id]: { ...input, attempts: value } }))} />
                  <TestField label="成功" value={input.successes} onChange={(value) => setTestInputs((current) => ({ ...current, [test.id]: { ...input, successes: value } }))} />
                  <TestField label="无效" value={input.invalid} onChange={(value) => setTestInputs((current) => ({ ...current, [test.id]: { ...input, invalid: value } }))} />
                </View>
              </Card>
            );
          })}
        </>
      ) : null}

      {step === 3 ? (
        <>
          <SectionHeader title="实战表现" subtitle={`已评 ${matchCount}/12 类；没有观察到的类别留空`} />
          <Card style={styles.progressCard}>
            <Text style={styles.progressText}>按比赛中的实际表现，为每个技术类别打 1~5 分；未观察的类别不会按 0 分处理。</Text>
          </Card>
          {catalog.categories.map((category) => (
            <Card key={category.id}>
              <Text style={styles.categoryName}>{category.nameZh}</Text>
              <View style={styles.matchChips}>
                {[1, 2, 3, 4, 5].map((score) => (
                  <TouchableOpacity
                    key={score}
                    style={[styles.matchChip, matchScores[category.id] === score && styles.matchChipActive]}
                    onPress={() => setMatchScores((current) => ({ ...current, [category.id]: current[category.id] === score ? null : score }))}
                  >
                    <Text style={[styles.matchChipText, matchScores[category.id] === score && styles.matchChipTextActive]}>{score}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </Card>
          ))}
        </>
      ) : null}

      {step === 4 ? (
        <>
          <SectionHeader title="评估摘要" subtitle="确认数据后生成参考等级与训练建议" />
          <Card>
            <SummaryRow label="自评" value={`${selfCount} 项`} />
            <SummaryRow label="专项实测" value={`${testCount} 项`} />
            <SummaryRow label="实战评分" value={`${matchCount} 类`} />
            <SummaryRow label="目标等级" value={goalLevel ? goalLevel.toFixed(1) : "未设置"} />
            <Text style={styles.weights}>计算权重：自评 20% · 实测 50% · 实战 30%，无数据的来源会自动剔除并重新归一化。</Text>
          </Card>

          <SectionHeader title="历史报告" subtitle={`共 ${history.length} 份`} />
          {history.length ? history.slice(0, 5).map((item) => (
            <Link key={item.id} href={{ pathname: "/assessment/v2/report", params: { id: item.id } }} asChild>
              <TouchableOpacity style={styles.historyItem}>
                <View style={styles.historyRating}><Text style={styles.historyRatingText}>{(item.overallLevel ?? 2).toFixed(1)}</Text></View>
                <View style={styles.historyCopy}>
                  <Text style={styles.historyName}>{new Date(item.createdAt).toLocaleDateString("zh-CN")} 的能力评估</Text>
                  <Text style={styles.historyMeta}>可信度 {Math.round((item.confidence ?? 0) * 100)}% · 自评 {item.selfScores.length} 项</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.textLight} />
              </TouchableOpacity>
            </Link>
          )) : <Card><Text style={styles.muted}>还没有已完成的评估。</Text></Card>}
        </>
      ) : null}

      <View style={styles.actions}>
        {step > 0 ? (
          <TouchableOpacity style={styles.ghostButton} onPress={() => setStep((current) => current - 1)}>
            <Text style={styles.ghostButtonText}>上一步</Text>
          </TouchableOpacity>
        ) : null}
        {step < 4 ? (
          <TouchableOpacity style={[styles.primaryButton, saving && styles.disabled]} disabled={saving} onPress={() => void next()}>
            <Text style={styles.primaryButtonText}>{saving ? "保存中…" : "保存并继续"}</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity style={[styles.primaryButton, saving && styles.disabled]} disabled={saving} onPress={() => void persist(true)}>
            <Text style={styles.primaryButtonText}>{saving ? "生成中…" : "生成评估报告"}</Text>
          </TouchableOpacity>
        )}
      </View>
      <Text style={styles.footer}>参考等级为系统推算，不代表 USA Pickleball 官方认证或 DUPR 评级。</Text>
    </Screen>
  );
}

function DimensionRow({ label, value, onChange }: { label: string; value: number | null; onChange: (value: number) => void }) {
  return (
    <View style={styles.dimensionRow}>
      <Text style={styles.dimensionLabel}>{label}</Text>
      {[1, 2, 3, 4, 5].map((score) => (
        <TouchableOpacity
          key={score}
          accessibilityLabel={`${label}${score}分`}
          style={[styles.dimensionChip, value === score && styles.dimensionChipActive]}
          onPress={() => onChange(score)}
        >
          <Text style={[styles.dimensionText, value === score && styles.dimensionTextActive]}>{score}</Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

function TestField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <View style={styles.testField}>
      <Text style={styles.testFieldLabel}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChange}
        keyboardType="number-pad"
        placeholder="—"
        placeholderTextColor={colors.textLight}
        style={styles.testFieldInput}
      />
    </View>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.summaryRow}>
      <Text style={styles.summaryLabel}>{label}</Text>
      <Text style={styles.summaryValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.bg },
  eyebrow: { color: colors.secondaryDark, fontSize: 10, fontWeight: "900", letterSpacing: 1.8 },
  h1: { fontSize: fontSize.xl, lineHeight: 36, fontWeight: "900", color: colors.navy, letterSpacing: -0.8, marginTop: 3 },
  sub: { fontSize: fontSize.sm, color: colors.textMuted, lineHeight: 21, marginTop: spacing.xs, marginBottom: spacing.md },
  stepBar: { flexDirection: "row", justifyContent: "space-between", marginBottom: spacing.md },
  draftBanner: { flexDirection: "row", alignItems: "center", backgroundColor: colors.primarySoft, borderRadius: radius.lg, borderWidth: 1, borderColor: "#FFD8C7", padding: spacing.md, marginBottom: spacing.md },
  draftIcon: { width: 34, height: 34, borderRadius: 11, backgroundColor: "#fff", alignItems: "center", justifyContent: "center", marginRight: spacing.md },
  draftCopy: { flex: 1 },
  draftTitle: { color: colors.navy, fontSize: fontSize.xs, fontWeight: "800" },
  draftMeta: { color: colors.textMuted, fontSize: 10, marginTop: 2 },
  draftAction: { color: colors.primaryDark, fontSize: fontSize.xs, fontWeight: "900" },
  stepItem: { alignItems: "center", flex: 1 },
  stepDot: { width: 24, height: 24, borderRadius: 12, backgroundColor: colors.surfaceAlt, alignItems: "center", justifyContent: "center" },
  stepDotActive: { backgroundColor: colors.primary },
  stepDotText: { color: colors.textMuted, fontSize: 10, fontWeight: "800" },
  stepDotTextActive: { color: "#fff" },
  stepLabel: { color: colors.textLight, fontSize: 9, marginTop: 4 },
  stepLabelActive: { color: colors.primaryDark, fontWeight: "800" },
  error: { color: colors.danger, fontSize: fontSize.sm, lineHeight: 20, marginBottom: spacing.md },
  label: { color: colors.textMuted, fontSize: fontSize.xs, fontWeight: "700", marginBottom: 6, marginTop: spacing.md },
  inputWrap: { borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceAlt, borderRadius: radius.md, paddingHorizontal: spacing.md, height: 46, justifyContent: "center" },
  input: { color: colors.text, fontSize: fontSize.sm, height: "100%" },
  wrapChips: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  levelChip: { paddingHorizontal: spacing.md, paddingVertical: 8, borderRadius: radius.pill, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border },
  levelChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  levelText: { color: colors.textMuted, fontSize: fontSize.xs, fontWeight: "800" },
  levelTextActive: { color: "#fff" },
  segment: { flexDirection: "row", padding: 4, backgroundColor: colors.surfaceAlt, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border },
  segmentItem: { flex: 1, alignItems: "center", paddingVertical: 9, borderRadius: radius.sm },
  segmentActive: { backgroundColor: colors.navy },
  segmentText: { color: colors.textMuted, fontSize: fontSize.xs, fontWeight: "700" },
  segmentTextActive: { color: "#fff" },
  progressCard: { backgroundColor: colors.secondarySoft, borderColor: "rgba(13,159,154,0.16)" },
  progressText: { color: colors.secondaryDark, fontSize: 11, lineHeight: 18 },
  categoryCard: { paddingVertical: 0 },
  categoryHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: spacing.md },
  categoryCopy: { flex: 1 },
  categoryName: { color: colors.text, fontSize: fontSize.sm, fontWeight: "800" },
  categoryEn: { color: colors.textMuted, fontSize: 10, marginTop: 2 },
  categoryMeta: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  categoryProgress: { color: colors.textLight, fontSize: 10, fontWeight: "800" },
  categoryProgressDone: { color: colors.secondaryDark },
  item: { borderTopWidth: 1, borderTopColor: colors.border, paddingVertical: spacing.md },
  itemHead: { flexDirection: "row", alignItems: "center", marginBottom: 4 },
  itemCode: { color: colors.secondaryDark, fontSize: 9, fontWeight: "900", width: 32 },
  itemName: { color: colors.text, fontSize: fontSize.xs, fontWeight: "700", flex: 1 },
  advancedTag: { backgroundColor: colors.primarySoft, borderRadius: radius.pill, paddingHorizontal: 6, paddingVertical: 2 },
  advancedText: { color: colors.primaryDark, fontSize: 8, fontWeight: "800" },
  dimensionRow: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 5, marginLeft: 32 },
  dimensionLabel: { color: colors.textMuted, fontSize: 10, width: 28 },
  dimensionChip: { width: 28, height: 26, borderRadius: 8, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, alignItems: "center", justifyContent: "center" },
  dimensionChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  dimensionText: { color: colors.textMuted, fontSize: 10, fontWeight: "800" },
  dimensionTextActive: { color: "#fff" },
  testHead: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  testCode: { color: colors.secondaryDark, fontSize: 10, fontWeight: "900" },
  testName: { color: colors.text, fontSize: fontSize.sm, fontWeight: "800", flex: 1 },
  testRate: { color: colors.success, fontSize: fontSize.xs, fontWeight: "900" },
  testDesc: { color: colors.textMuted, fontSize: 11, lineHeight: 18, marginTop: 6 },
  testInputs: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.md },
  testField: { flex: 1, backgroundColor: colors.surfaceAlt, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, paddingHorizontal: spacing.sm, paddingVertical: 6 },
  testFieldLabel: { color: colors.textLight, fontSize: 9, fontWeight: "700" },
  testFieldInput: { color: colors.text, fontSize: fontSize.sm, fontWeight: "800", height: 26, padding: 0 },
  matchChips: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.sm },
  matchChip: { flex: 1, height: 36, borderRadius: radius.md, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, alignItems: "center", justifyContent: "center" },
  matchChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  matchChipText: { color: colors.textMuted, fontSize: fontSize.sm, fontWeight: "800" },
  matchChipTextActive: { color: "#fff" },
  summaryRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 5 },
  summaryLabel: { color: colors.textMuted, fontSize: fontSize.xs },
  summaryValue: { color: colors.text, fontSize: fontSize.xs, fontWeight: "800" },
  weights: { color: colors.textMuted, fontSize: 11, lineHeight: 18, marginTop: spacing.md },
  historyItem: { flexDirection: "row", alignItems: "center", backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: spacing.md, marginBottom: spacing.md },
  historyRating: { width: 44, height: 44, borderRadius: 14, backgroundColor: colors.primarySoft, alignItems: "center", justifyContent: "center", marginRight: spacing.md },
  historyRatingText: { color: colors.primaryDark, fontSize: fontSize.sm, fontWeight: "900" },
  historyCopy: { flex: 1 },
  historyName: { color: colors.text, fontSize: fontSize.sm, fontWeight: "800" },
  historyMeta: { color: colors.textMuted, fontSize: 10, marginTop: 3 },
  actions: { flexDirection: "row", gap: spacing.md, marginTop: spacing.lg },
  primaryButton: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.primary, borderRadius: radius.pill, paddingVertical: spacing.md },
  primaryButtonText: { color: "#fff", fontSize: fontSize.sm, fontWeight: "800" },
  ghostButton: { flex: 1, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: colors.primary, borderRadius: radius.pill, paddingVertical: spacing.md },
  ghostButtonText: { color: colors.primaryDark, fontSize: fontSize.sm, fontWeight: "800" },
  disabled: { opacity: 0.6 },
  muted: { color: colors.textMuted, fontSize: fontSize.sm, lineHeight: 21 },
  footer: { color: colors.textMuted, fontSize: 10, lineHeight: 17, textAlign: "center", marginTop: spacing.xl },
});
