import { useEffect } from "react";
import { Stack } from "expo-router";

// 仅在 web 生效：注册 Service Worker 缓存 App Shell 与静态资源，让重复打开接近秒开。
function registerServiceWorker() {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
  navigator.serviceWorker.register("/sw.js").catch(() => {
    // 不支持或被禁用时静默降级
  });
}

export default function RootLayout() {
  useEffect(() => {
    if (typeof document === "undefined") return;
    if (document.readyState === "complete") {
      registerServiceWorker();
      return;
    }
    window.addEventListener("load", registerServiceWorker);
    return () => window.removeEventListener("load", registerServiceWorker);
  }, []);

  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: "#102A43" },
        headerTintColor: "#fff",
        headerTitleStyle: { fontWeight: "700" },
        contentStyle: { backgroundColor: "#F7F8FA" },
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="auth" options={{ title: "注册 / 登录", headerBackTitle: "返回" }} />
      <Stack.Screen name="assessment/self" options={{ title: "用户自评", headerBackTitle: "返回" }} />
      <Stack.Screen name="assessment/tests" options={{ title: "专项实测", headerBackTitle: "返回" }} />
      <Stack.Screen name="assessment/report" options={{ title: "能力报告", headerBackTitle: "返回" }} />
      <Stack.Screen name="assessment/history" options={{ title: "历史对比", headerBackTitle: "返回" }} />
      <Stack.Screen name="assessment/peer/index" options={{ title: "给球友评估", headerBackTitle: "返回" }} />
      <Stack.Screen name="assessment/peer/report" options={{ title: "球友评估报告", headerBackTitle: "返回" }} />
      <Stack.Screen name="assessment/v2/index" options={{ title: "能力评估 V2.0", headerBackTitle: "返回" }} />
      <Stack.Screen name="assessment/v2/report" options={{ title: "能力评估报告", headerBackTitle: "返回" }} />
      <Stack.Screen name="training/session" options={{ title: "执行训练", headerBackTitle: "返回" }} />
      <Stack.Screen name="training/analytics" options={{ title: "训练分析", headerBackTitle: "返回" }} />
      <Stack.Screen name="training/drill/[id]" options={{ title: "训练详情", headerBackTitle: "返回" }} />
      <Stack.Screen name="skill/[id]" options={{ title: "技术动作详情", headerBackTitle: "返回" }} />
      <Stack.Screen name="guide" options={{ title: "新手入门", headerBackTitle: "返回" }} />
      <Stack.Screen name="rules/doubles" options={{ title: "双打发球演示", headerBackTitle: "返回" }} />
    </Stack>
  );
}
