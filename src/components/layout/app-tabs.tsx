import { View } from "react-native";
import { Tabs } from "expo-router";

import { AppHeader } from "@/components/layout/AppHeader";
import { BottomTabBar } from "@/components/layout/BottomTabBar";
import { useAppColors } from "@/hooks/theme-preference";

export default function AppTabs() {
  const colors = useAppColors();

  return (
    <View style={{ flex: 1, backgroundColor: colors.bgApp }}>
      <AppHeader />
      <Tabs
        backBehavior="initialRoute"
        tabBar={(props) => <BottomTabBar {...props} />}
        screenOptions={{
          headerShown: false,
        }}
      >
        <Tabs.Screen name="dashboard" />
        <Tabs.Screen name="transaction" />
        <Tabs.Screen name="add-transaction" />
        <Tabs.Screen name="budget" />
        <Tabs.Screen name="report" />
        <Tabs.Screen name="setting" />
        <Tabs.Screen name="wallet" />
        <Tabs.Screen name="index" options={{ href: null }} />
      </Tabs>
    </View>
  );
}
