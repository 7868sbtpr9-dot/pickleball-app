import { View, StyleSheet } from "react-native";
import { Tabs } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { colors, shadow } from "../../theme";

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: styles.tabBar,
        tabBarLabelStyle: styles.tabLabel,
        tabBarItemStyle: styles.tabItem,
        headerStyle: { backgroundColor: colors.navy },
        headerTintColor: "#fff",
        headerTitleStyle: { fontWeight: "800", fontSize: 18, letterSpacing: 0.3 },
        headerShadowVisible: false,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "首页",
          headerTitle: "PICKLEBALL",
          tabBarIcon: ({ color, focused }) => <TabIcon name={focused ? "home" : "home-outline"} color={color as string} focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="training"
        options={{
          title: "训练",
          tabBarIcon: ({ color, focused }) => <TabIcon name={focused ? "fitness" : "fitness-outline"} color={color as string} focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="assessment"
        options={{
          title: "评估",
          tabBarIcon: ({ color, focused }) => <TabIcon name={focused ? "stats-chart" : "stats-chart-outline"} color={color as string} focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="tournament"
        options={{
          title: "比赛",
          tabBarIcon: ({ color, focused }) => <TabIcon name={focused ? "trophy" : "trophy-outline"} color={color as string} focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: "我的",
          tabBarIcon: ({ color, focused }) => <TabIcon name={focused ? "person" : "person-outline"} color={color as string} focused={focused} />,
        }}
      />
    </Tabs>
  );
}

function TabIcon({ name, color, focused }: { name: keyof typeof Ionicons.glyphMap; color: string; focused: boolean }) {
  return (
    <View style={[styles.iconWrap, focused && styles.iconWrapActive]}>
      <Ionicons name={name} size={21} color={color} />
    </View>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    height: 70,
    paddingBottom: 8,
    paddingTop: 6,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    ...shadow.card,
  },
  tabLabel: { fontSize: 11, fontWeight: "700", marginTop: 1 },
  tabItem: { paddingHorizontal: 2 },
  iconWrap: { width: 42, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center" },
  iconWrapActive: { backgroundColor: colors.primarySoft },
});
