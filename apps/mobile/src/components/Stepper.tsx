import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors, fontSize, radius } from "../theme";

interface StepperProps {
  label: string;
  value: number;
  min?: number;
  max?: number;
  onChange: (value: number) => void;
  suffix?: string;
}

export function Stepper({ label, value, min = 0, max = 5, onChange, suffix }: StepperProps) {
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.controls}>
        <TouchableOpacity
          accessibilityLabel={`${label}减少`}
          disabled={value <= min}
          onPress={() => onChange(Math.max(min, value - 1))}
          style={[styles.button, value <= min && styles.disabled]}
        >
          <Ionicons name="remove" size={20} color={colors.primary} />
        </TouchableOpacity>
        <Text style={styles.value}>{value}{suffix}</Text>
        <TouchableOpacity
          accessibilityLabel={`${label}增加`}
          disabled={value >= max}
          onPress={() => onChange(Math.min(max, value + 1))}
          style={[styles.button, value >= max && styles.disabled]}
        >
          <Ionicons name="add" size={20} color={colors.primary} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 44 },
  label: { color: colors.text, fontSize: fontSize.sm, flex: 1 },
  controls: { flexDirection: "row", alignItems: "center" },
  button: {
    width: 38,
    height: 38,
    borderRadius: radius.sm,
    backgroundColor: "#FFF0E9",
    alignItems: "center",
    justifyContent: "center",
  },
  disabled: { opacity: 0.35 },
  value: { minWidth: 52, textAlign: "center", color: colors.text, fontWeight: "700", fontSize: fontSize.md },
});
