import { ThemedText } from "@/components/common/themed-text";
import {
  Choice,
  SettingsScreen,
  settingsStyles as styles,
} from "@/components/settings/ui";
import { useToast } from "@/components/ui/Toast";
import { useAppColors } from "@/hooks/theme-preference";
import { useProfile } from "@/store/profile";
import { useSettings } from "@/store/settings";
import { Pressable, View } from "react-native";

export default function DisplaySettingsScreen() {
  const colors = useAppColors();
  const toast = useToast();
  const profile = useProfile();
  const settings = useSettings();

  return (
    <SettingsScreen
      back
      title="Display preferences"
      subtitle="Amounts, decimals, and number formatting"
    >
      <ThemedText style={[styles.helper, { color: colors.muted }]}>
        Hidden amounts use the same mask on the dashboard, reports, and wallets.
      </ThemedText>
      <Pressable
        accessibilityRole="button"
        onPress={() => {
          profile.updateProfile({ hideBalances: !profile.hideBalances });
          toast.success("Display preferences saved.");
        }}
        style={({ pressed }) => [
          styles.save,
          {
            backgroundColor: colors.bgInner,
            borderColor: colors.grid,
            borderWidth: 1,
          },
          pressed && styles.pressed,
        ]}
      >
        <ThemedText style={[styles.saveText, { color: colors.text }]}>
          {profile.hideBalances ? "Show balances" : "Hide balances"}
        </ThemedText>
      </Pressable>

      <ThemedText style={[styles.blockLabel, { color: colors.text }]}>
        Decimals
      </ThemedText>
      <View style={styles.choiceWrap}>
        {(
          [
            ["auto", "Automatic"],
            ["always", "Always 2"],
            ["never", "Whole numbers"],
          ] as const
        ).map(([id, label]) => (
          <Choice
            key={id}
            label={label}
            selected={settings.decimals === id}
            onPress={() => {
              if (settings.decimals === id) toast.info("No changes detected.");
              else {
                settings.updateSettings({ decimals: id });
                toast.success("Display preferences saved.");
              }
            }}
          />
        ))}
      </View>
      <Choice
        label={
          settings.groupDigits
            ? "Grouped numbers (1,234)"
            : "Plain numbers (1234)"
        }
        selected={settings.groupDigits}
        onPress={() => {
          settings.updateSettings({ groupDigits: !settings.groupDigits });
          toast.success("Display preferences saved.");
        }}
      />
    </SettingsScreen>
  );
}
