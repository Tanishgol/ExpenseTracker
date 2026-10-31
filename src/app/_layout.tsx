import { DarkTheme, DefaultTheme, ThemeProvider } from "expo-router";
import { StatusBar } from "expo-status-bar";
import * as SplashScreen from "expo-splash-screen";
import { View } from "react-native";

import { AnimatedSplashOverlay } from "@/components/animated-icon";
import AppTabs from "@/components/app-tabs";
import {
  ThemePreferenceProvider,
  useAppColors,
  useThemePreference,
} from "@/hooks/theme-preference";
import { BudgetProvider } from "@/store/budget";
import { ProfileProvider } from "@/store/profile";
import { SettingsProvider } from "@/store/settings";
import { TransactionsProvider } from "@/store/transactions";

SplashScreen.preventAutoHideAsync();

export const unstable_settings = {
  initialRouteName: "dashboard",
};

function AppShell() {
  const { scheme } = useThemePreference();
  const colors = useAppColors();

  const navTheme = scheme === "dark" ? DarkTheme : DefaultTheme;

  return (
    <ThemeProvider
      value={{
        ...navTheme,
        colors: {
          ...navTheme.colors,
          background: colors.bgApp,
          card: colors.bgCard,
          text: colors.text,
          border: colors.grid,
          primary: colors.green,
        },
      }}
    >
      <StatusBar style={scheme === "dark" ? "light" : "dark"} />
      <View style={{ flex: 1, backgroundColor: colors.bgApp }}>
        <AnimatedSplashOverlay />
        <AppTabs />
      </View>
    </ThemeProvider>
  );
}

export default function TabLayout() {
  return (
    <SettingsProvider>
      <ThemePreferenceProvider>
        <ProfileProvider>
          <TransactionsProvider>
            <BudgetProvider>
              <AppShell />
            </BudgetProvider>
          </TransactionsProvider>
        </ProfileProvider>
      </ThemePreferenceProvider>
    </SettingsProvider>
  );
}
