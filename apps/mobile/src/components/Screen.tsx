import React from "react";
import { ScrollView, StyleSheet, View, type ScrollViewProps } from "react-native";
import { colors, spacing } from "../theme";

export function Screen({ children, contentContainerStyle, ...props }: ScrollViewProps) {
  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[styles.content, contentContainerStyle]}
      {...props}
    >
      <View style={styles.inner}>{children}</View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.lg + 2, paddingBottom: 104 },
  inner: { width: "100%", maxWidth: 680, alignSelf: "center" },
});
