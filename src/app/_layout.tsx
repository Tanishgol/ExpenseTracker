import { DarkTheme, DefaultTheme, ThemeProvider } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { View } from "react-native";

import { DailyBackup } from "@/components/backup/daily-backup";
import { PreviewData } from "@/components/backup/preview-data";
import { AnimatedSplashOverlay } from "@/components/layout/animated-icon";
import AppTabs from "@/components/layout/app-tabs";
import { ToastProvider } from "@/components/ui/Toast";
import {
    ThemePreferenceProvider,
    useAppColors,
    useThemePreference,
} from "@/hooks/theme-preference";
import { BudgetProvider, useBudget } from "@/store/budget";
import { ProfileProvider, useProfile } from "@/store/profile";
import { SettingsProvider, useSettings } from "@/store/settings";
import { TransactionsProvider, useTransactions } from "@/store/transactions";
import { WalletProvider, useWallets } from "@/store/wallets";

SplashScreen.preventAutoHideAsync();

export const unstable_settings = {
  anchor: "dashboard",
};

function AppShell() {
  const { scheme } = useThemePreference();
  const colors = useAppColors();
  const { ready: settingsReady } = useSettings();
  const { ready: profileReady } = useProfile();
  const { ready: transactionsReady } = useTransactions();
  const { ready: walletsReady } = useWallets();
  const { ready: budgetReady } = useBudget();
  const dataReady =
    settingsReady &&
    profileReady &&
    transactionsReady &&
    walletsReady &&
    budgetReady;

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
          primary: colors.accent,
        },
      }}
    >
      <StatusBar style={scheme === "dark" ? "light" : "dark"} />
      <View style={{ flex: 1, backgroundColor: colors.bgApp }}>
        <ToastProvider>
          <AnimatedSplashOverlay />
          {dataReady ? <PreviewData /> : null}
          {dataReady ? <DailyBackup /> : null}
          {dataReady ? <AppTabs /> : null}
        </ToastProvider>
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
            <WalletProvider>
              <BudgetProvider>
                <AppShell />
              </BudgetProvider>
            </WalletProvider>
          </TransactionsProvider>
        </ProfileProvider>
      </ThemePreferenceProvider>
    </SettingsProvider>
  );
}
