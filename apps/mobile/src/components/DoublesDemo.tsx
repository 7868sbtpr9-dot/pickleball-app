import { StyleSheet, View } from "react-native";
import { WebView } from "react-native-webview";
import { Asset } from "expo-asset";

const DEMO_HTML = require("../../assets/pickleball-doubles-rules.html");

// 原生端通过 WebView 加载随包分发的 HTML，保证离线也能演示。
export function DoublesDemo() {
  const source = Asset.fromModule(DEMO_HTML);

  return (
    <View style={styles.wrap}>
      <WebView
        source={{ uri: source.uri }}
        originWhitelist={["*"]}
        javaScriptEnabled
        domStorageEnabled
        allowFileAccess
        allowFileAccessFromFileURLs
        allowUniversalAccessFromFileURLs
        setSupportMultipleWindows={false}
        style={styles.webview}
        containerStyle={styles.wrap}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: "#070D18" },
  webview: { flex: 1, backgroundColor: "#070D18" },
});
