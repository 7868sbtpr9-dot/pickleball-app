import { View, Text, StyleSheet } from "react-native";
import { colors, fontSize, spacing } from "../theme";

export function SectionHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: React.ReactNode }) {
  return (
    <View style={styles.row}>
      <View style={styles.textWrap}>
        <Text style={styles.title}>{title}</Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>
      {action}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: spacing.sm, marginBottom: spacing.md },
  textWrap: { flex: 1 },
  title: { color: colors.text, fontSize: fontSize.lg, lineHeight: 26, fontWeight: "800", letterSpacing: -0.3 },
  subtitle: { color: colors.textMuted, fontSize: fontSize.xs, lineHeight: 18, marginTop: 2 },
});
