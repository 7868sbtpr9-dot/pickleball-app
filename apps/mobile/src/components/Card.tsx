import React from "react";
import { View, StyleSheet, type ViewStyle, type StyleProp } from "react-native";
import { colors, radius, shadow, spacing } from "../theme";

export function Card({
  children,
  style,
  onPress,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
}) {
  return (
    <View style={[styles.card, shadow.card, style]}>{children}</View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg + 2,
    marginBottom: spacing.md + 2,
  },
});
