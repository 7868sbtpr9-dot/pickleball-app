import { View, Text, StyleSheet } from "react-native";
import { Link } from "expo-router";
import { colors, fontSize } from "../theme";

export default function NotFound() {
  return (
    <View style={styles.center}>
      <Text style={styles.title}>页面不存在</Text>
      <Link href="/" style={styles.link}>返回首页</Link>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: colors.bg },
  title: { fontSize: fontSize.lg, fontWeight: "700", color: colors.text },
  link: { color: colors.primary, marginTop: 12, fontSize: fontSize.md, fontWeight: "600" },
});
