import { useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import { Link } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { Card } from "../components/Card";
import { Screen } from "../components/Screen";
import { SectionHeader } from "../components/SectionHeader";
import { colors, fontSize, spacing, radius, shadow } from "../theme";
import { FAQ, GLOSSARY, GUIDE_SECTIONS, QUICK_START, type GuideBlock } from "../data/guide";

const DEFAULT_OPEN = ["court", "scoring"];

export default function GuideScreen() {
  const [openIds, setOpenIds] = useState<string[]>(DEFAULT_OPEN);
  const allOpen = openIds.length === GUIDE_SECTIONS.length;

  const toggle = (id: string) => {
    setOpenIds((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
  };

  return (
    <Screen>
      <LinearGradient colors={[colors.navy, colors.navyLight, "#14676B"]} style={[styles.hero, shadow.floating]}>
        <View pointerEvents="none" style={styles.heroCircle} />
        <View style={styles.heroTop}>
          <View style={styles.heroIcon}><Ionicons name="school" size={24} color={colors.navy} /></View>
          <View style={styles.heroBadge}><Text style={styles.heroBadgeText}>ROOKIE GUIDE</Text></View>
        </View>
        <Text style={styles.heroTitle}>第一次上场，也能打得明白</Text>
        <Text style={styles.heroSub}>从场地、计分到发球，5 分钟看懂匹克球的基本规则</Text>
        <View style={styles.heroChips}>
          {["11 / 21 分制", "直接得分", "厨房区", "下手发球"].map((label) => (
            <View key={label} style={styles.heroChip}><Text style={styles.heroChipText}>{label}</Text></View>
          ))}
        </View>
      </LinearGradient>

      <SectionHeader title="10 秒看懂" subtitle="先记住这三条，就能开始第一场球" />
      <Card style={styles.quickCard}>
        {QUICK_START.map((item, index) => (
          <View key={item.title} style={[styles.quickRow, index > 0 && styles.quickRowBorder]}>
            <Text style={styles.quickNumber}>{String(index + 1).padStart(2, "0")}</Text>
            <View style={styles.quickCopy}>
              <Text style={styles.quickTitle}>{item.title}</Text>
              <Text style={styles.quickText}>{item.text}</Text>
            </View>
          </View>
        ))}
      </Card>

      <Link href="/rules/doubles" asChild>
        <TouchableOpacity accessibilityLabel="打开双打发球规则交互演示" style={styles.demoBanner}>
          <View style={styles.demoIcon}><Ionicons name="play" size={22} color="#fff" /></View>
          <View style={styles.demoCopy}>
            <Text style={styles.demoTag}>交互演示 · INTERACTIVE</Text>
            <Text style={styles.demoTitle}>双打发球站位怎么转？</Text>
            <Text style={styles.demoText}>切换两种计分制，点「发球」看球员跑位、换位与叠位</Text>
          </View>
          <Ionicons name="arrow-forward" size={20} color={colors.primaryDark} />
        </TouchableOpacity>
      </Link>

      <SectionHeader
        title="规则速查"
        subtitle="点击标题展开细节，随时回来查"
        action={(
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={allOpen ? "收起全部规则" : "展开全部规则"}
            onPress={() => setOpenIds(allOpen ? [] : GUIDE_SECTIONS.map((section) => section.id))}
            style={styles.toggleAll}
          >
            <Text style={styles.toggleAllText}>{allOpen ? "全部收起" : "全部展开"}</Text>
          </TouchableOpacity>
        )}
      />

      {GUIDE_SECTIONS.map((section) => {
        const open = openIds.includes(section.id);
        return (
          <Card key={section.id} style={styles.sectionCard}>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityState={{ expanded: open }}
              accessibilityLabel={`${open ? "收起" : "展开"}${section.title}`}
              onPress={() => toggle(section.id)}
              style={styles.sectionHeader}
            >
              <View style={[styles.sectionIcon, open && styles.sectionIconActive]}>
                <Ionicons
                  name={section.icon as keyof typeof Ionicons.glyphMap}
                  size={21}
                  color={open ? "#fff" : colors.secondaryDark}
                />
              </View>
              <View style={styles.sectionCopy}>
                <Text style={styles.sectionEn}>{section.en}</Text>
                <Text style={styles.sectionTitle}>{section.title}</Text>
                <Text style={styles.sectionSummary}>{section.summary}</Text>
              </View>
              <Ionicons name={open ? "chevron-up" : "chevron-down"} size={19} color={colors.textLight} />
            </TouchableOpacity>
            {open ? (
              <View style={styles.sectionBody}>
                {section.blocks.map((block, index) => <Block key={`${section.id}-${index}`} block={block} />)}
              </View>
            ) : null}
          </Card>
        );
      })}

      <SectionHeader title="术语速查" subtitle="听懂球友在场边说什么" />
      <View style={styles.glossaryGrid}>
        {GLOSSARY.map((term) => (
          <View key={term.en} style={styles.glossaryCard}>
            <Text style={styles.glossaryEn}>{term.en}</Text>
            <Text style={styles.glossaryZh}>{term.zh}</Text>
            <Text style={styles.glossaryText}>{term.text}</Text>
          </View>
        ))}
      </View>

      <SectionHeader title="新手常问" subtitle="开打前最容易被问到的四个问题" />
      {FAQ.map((item) => (
        <Card key={item.q} style={styles.faqCard}>
          <View style={styles.faqHeader}>
            <View style={styles.faqMark}><Text style={styles.faqMarkText}>Q</Text></View>
            <Text style={styles.faqQuestion}>{item.q}</Text>
          </View>
          <Text style={styles.faqAnswer}>{item.a}</Text>
        </Card>
      ))}

      <Card style={styles.nextCard}>
        <View style={styles.nextTop}>
          <Ionicons name="rocket-outline" size={26} color={colors.primary} />
          <Text style={styles.nextTitle}>规则看懂了，去练两拍</Text>
        </View>
        <Text style={styles.nextText}>先从发球和丁克开始，训练页有无需搭档、无需球场的入门 drill。</Text>
        <View style={styles.nextActions}>
          <Link href="/training" asChild>
            <TouchableOpacity accessibilityLabel="前往训练页" style={styles.primaryButton}>
              <Text style={styles.primaryButtonText}>进入训练</Text>
              <Ionicons name="arrow-forward" size={16} color="#fff" />
            </TouchableOpacity>
          </Link>
          <Link href="/assessment" asChild>
            <TouchableOpacity accessibilityLabel="前往能力评估页" style={styles.ghostButton}>
              <Text style={styles.ghostButtonText}>做能力评估</Text>
            </TouchableOpacity>
          </Link>
        </View>
      </Card>

      <Text style={styles.footer}>规则依据常见业余匹克球赛制整理，正式比赛以赛事规程为准。</Text>
    </Screen>
  );
}

function Block({ block }: { block: GuideBlock }) {
  if (block.kind === "facts") {
    return (
      <View style={styles.factBox}>
        {block.items.map((item, index) => (
          <View key={item.label} style={[styles.factRow, index > 0 && styles.factBorder]}>
            <Text style={styles.factLabel}>{item.label}</Text>
            <View style={styles.factValueWrap}>
              <Text style={styles.factValue}>{item.value}</Text>
              {item.hint ? <Text style={styles.factHint}>{item.hint}</Text> : null}
            </View>
          </View>
        ))}
      </View>
    );
  }

  if (block.kind === "list") {
    return (
      <View style={styles.listWrap}>
        {block.items.map((item) => (
          <View key={item.title} style={styles.listRow}>
            <View style={styles.bullet} />
            <View style={styles.listCopy}>
              <Text style={styles.listTitle}>{item.title}</Text>
              <Text style={styles.listText}>{item.text}</Text>
            </View>
          </View>
        ))}
      </View>
    );
  }

  if (block.kind === "steps") {
    return (
      <View style={styles.listWrap}>
        {block.items.map((item, index) => (
          <View key={item} style={styles.listRow}>
            <View style={styles.stepIndex}><Text style={styles.stepIndexText}>{index + 1}</Text></View>
            <Text style={styles.stepText}>{item}</Text>
          </View>
        ))}
      </View>
    );
  }

  return (
    <View style={styles.tipBox}>
      <Ionicons name="bulb-outline" size={19} color={colors.warning} />
      <Text style={styles.tipText}>{block.text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { borderRadius: radius.xl, padding: spacing.xl, marginBottom: spacing.xl, overflow: "hidden" },
  heroCircle: { position: "absolute", width: 200, height: 200, borderRadius: 100, borderWidth: 22, borderColor: "rgba(255,255,255,0.045)", right: -75, top: -60 },
  heroTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  heroIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: colors.accent, alignItems: "center", justifyContent: "center" },
  heroBadge: { borderWidth: 1, borderColor: "rgba(255,255,255,0.18)", borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: 6 },
  heroBadgeText: { color: colors.accent, fontSize: 9, fontWeight: "900", letterSpacing: 1.5 },
  heroTitle: { color: "#fff", fontSize: fontSize.xl, lineHeight: 36, fontWeight: "900", letterSpacing: -0.7, marginTop: spacing.lg },
  heroSub: { color: "rgba(255,255,255,0.62)", fontSize: fontSize.xs, lineHeight: 19, marginTop: 3 },
  heroChips: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: spacing.xl },
  heroChip: { backgroundColor: "rgba(255,255,255,0.12)", borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: 6 },
  heroChipText: { color: "#fff", fontSize: 11, fontWeight: "700" },
  quickCard: { paddingVertical: 0, borderLeftWidth: 4, borderLeftColor: colors.primary },
  quickRow: { flexDirection: "row", alignItems: "flex-start", paddingVertical: spacing.lg },
  quickRowBorder: { borderTopWidth: 1, borderTopColor: colors.border },
  quickNumber: { color: colors.primary, fontSize: 13, fontWeight: "900", letterSpacing: 0.5, marginRight: spacing.lg, marginTop: 2 },
  quickCopy: { flex: 1 },
  quickTitle: { color: colors.text, fontSize: fontSize.sm, fontWeight: "800" },
  quickText: { color: colors.textMuted, fontSize: fontSize.xs, lineHeight: 20, marginTop: 4 },
  demoBanner: { flexDirection: "row", alignItems: "center", backgroundColor: colors.primarySoft, borderRadius: radius.lg, borderWidth: 1, borderColor: "#FFD8C7", padding: spacing.lg, marginBottom: spacing.xl },
  demoIcon: { width: 46, height: 46, borderRadius: 15, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center", marginRight: spacing.md, paddingLeft: 2 },
  demoCopy: { flex: 1, paddingRight: spacing.sm },
  demoTag: { color: colors.primaryDark, fontSize: 9, fontWeight: "900", letterSpacing: 1 },
  demoTitle: { color: colors.navy, fontSize: fontSize.sm, fontWeight: "900", marginTop: 3 },
  demoText: { color: colors.textMuted, fontSize: 11, lineHeight: 17, marginTop: 3 },
  toggleAll: { paddingHorizontal: spacing.md, paddingVertical: 6, borderRadius: radius.pill, backgroundColor: colors.secondarySoft },
  toggleAllText: { color: colors.secondaryDark, fontSize: 11, fontWeight: "800" },
  sectionCard: { padding: 0, overflow: "hidden" },
  sectionHeader: { flexDirection: "row", alignItems: "center", padding: spacing.lg },
  sectionIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: colors.secondarySoft, alignItems: "center", justifyContent: "center", marginRight: spacing.md },
  sectionIconActive: { backgroundColor: colors.secondary },
  sectionCopy: { flex: 1, paddingRight: spacing.sm },
  sectionEn: { color: colors.secondaryDark, fontSize: 9, fontWeight: "900", letterSpacing: 1.2 },
  sectionTitle: { color: colors.text, fontSize: fontSize.md, fontWeight: "800", marginTop: 2 },
  sectionSummary: { color: colors.textMuted, fontSize: 11, lineHeight: 17, marginTop: 3 },
  sectionBody: { paddingHorizontal: spacing.lg, paddingBottom: spacing.lg, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.lg },
  factBox: { backgroundColor: colors.surfaceAlt, borderRadius: radius.md, paddingHorizontal: spacing.lg },
  factRow: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", paddingVertical: spacing.md },
  factBorder: { borderTopWidth: 1, borderTopColor: colors.border },
  factLabel: { color: colors.textMuted, fontSize: fontSize.xs, fontWeight: "700", width: 82 },
  factValueWrap: { flex: 1, alignItems: "flex-end" },
  factValue: { color: colors.text, fontSize: fontSize.sm, fontWeight: "800" },
  factHint: { color: colors.textMuted, fontSize: 10, lineHeight: 15, marginTop: 2, textAlign: "right" },
  listWrap: { gap: spacing.md },
  listRow: { flexDirection: "row", alignItems: "flex-start" },
  bullet: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.secondary, marginTop: 7, marginRight: spacing.md },
  listCopy: { flex: 1 },
  listTitle: { color: colors.text, fontSize: fontSize.xs, fontWeight: "800" },
  listText: { color: colors.textMuted, fontSize: fontSize.xs, lineHeight: 20, marginTop: 2 },
  stepIndex: { width: 22, height: 22, borderRadius: 11, backgroundColor: colors.primarySoft, alignItems: "center", justifyContent: "center", marginRight: spacing.md },
  stepIndexText: { color: colors.primaryDark, fontSize: 10, fontWeight: "900" },
  stepText: { flex: 1, color: colors.textMuted, fontSize: fontSize.xs, lineHeight: 20, paddingTop: 1 },
  tipBox: { flexDirection: "row", gap: spacing.md, backgroundColor: colors.accentSoft, borderRadius: radius.md, padding: spacing.md, marginTop: spacing.md },
  tipText: { flex: 1, color: colors.warning, fontSize: 11, lineHeight: 18, fontWeight: "600" },
  glossaryGrid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.md, marginBottom: spacing.lg },
  glossaryCard: { width: "48%", flexGrow: 1, minWidth: 145, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.lg },
  glossaryEn: { color: colors.secondaryDark, fontSize: 10, fontWeight: "900", letterSpacing: 0.4 },
  glossaryZh: { color: colors.text, fontSize: fontSize.sm, fontWeight: "800", marginTop: 3 },
  glossaryText: { color: colors.textMuted, fontSize: 11, lineHeight: 17, marginTop: 5 },
  faqCard: { paddingVertical: spacing.lg },
  faqHeader: { flexDirection: "row", alignItems: "center" },
  faqMark: { width: 24, height: 24, borderRadius: 8, backgroundColor: colors.primarySoft, alignItems: "center", justifyContent: "center", marginRight: spacing.md },
  faqMarkText: { color: colors.primaryDark, fontSize: 11, fontWeight: "900" },
  faqQuestion: { flex: 1, color: colors.text, fontSize: fontSize.sm, fontWeight: "800" },
  faqAnswer: { color: colors.textMuted, fontSize: fontSize.xs, lineHeight: 20, marginTop: spacing.sm, paddingLeft: 36 },
  nextCard: { backgroundColor: colors.primarySoft, borderColor: "#FFD8C7", marginTop: spacing.lg },
  nextTop: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  nextTitle: { color: colors.navy, fontSize: fontSize.md, fontWeight: "900" },
  nextText: { color: colors.textMuted, fontSize: fontSize.xs, lineHeight: 20, marginTop: spacing.sm },
  nextActions: { flexDirection: "row", gap: spacing.md, marginTop: spacing.lg },
  primaryButton: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: colors.primary, borderRadius: radius.pill, paddingHorizontal: spacing.xl, paddingVertical: 11 },
  primaryButtonText: { color: "#fff", fontSize: fontSize.xs, fontWeight: "800" },
  ghostButton: { alignItems: "center", justifyContent: "center", borderRadius: radius.pill, borderWidth: 1, borderColor: colors.primary, paddingHorizontal: spacing.xl, paddingVertical: 11 },
  ghostButtonText: { color: colors.primaryDark, fontSize: fontSize.xs, fontWeight: "800" },
  footer: { color: colors.textMuted, fontSize: 10, lineHeight: 17, textAlign: "center", marginTop: spacing.xl },
});
