import type { ComponentType } from "react";
import { StyleSheet, View } from "react-native";

// 网页端直接内嵌 public 下的静态演示页，保留完整交互与全屏按钮。
const IFrame = "iframe" as unknown as ComponentType<{
  src: string;
  title: string;
  style: Record<string, string | number>;
}>;

const FRAME_STYLE = { width: "100%", height: "100%", border: "none", display: "block" };

export function DoublesDemo() {
  return (
    <View style={styles.wrap}>
      <IFrame
        src="/pickleball-doubles-rules.html"
        title="匹克球双打发球规则演示"
        style={FRAME_STYLE}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: "#070D18" },
});
