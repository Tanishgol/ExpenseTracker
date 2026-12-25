import { ThemedText } from "@/components/common/themed-text";
import { SettingsScreen, settingsStyles as styles } from "@/components/settings/ui";
import { useAppColors } from "@/hooks/theme-preference";
import Constants from "expo-constants";

export default function AboutSettingsScreen() {
  const colors = useAppColors();
  const version =
    Constants.expoConfig?.version ?? Constants.nativeAppVersion ?? "1.0.0";

  return (
    <SettingsScreen back title="About" subtitle="App version and information">
      <ThemedText style={[styles.blockLabel, { color: colors.text }]}>
        ExpenseTracker
      </ThemedText>
      <ThemedText style={[styles.helper, { color: colors.muted }]}>
        Version {version}
      </ThemedText>
    </SettingsScreen>
  );
}
