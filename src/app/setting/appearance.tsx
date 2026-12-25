import { TextField } from "@/components/budget/shared";
import { ThemedText } from "@/components/common/themed-text";
import {
  Choice,
  SettingsScreen,
  settingsStyles as styles,
} from "@/components/settings/ui";
import { useToast } from "@/components/ui/Toast";
import { useAppColors, useThemePreference } from "@/hooks/theme-preference";
import { useSettings } from "@/store/settings";
import { useState } from "react";
import { Pressable, View } from "react-native";

const ACCENT_CHOICES = [
  "#16a34a",
  "#2563eb",
  "#7c3aed",
  "#d97706",
  "#ea580c",
  "#0f766e",
  "#be185d",
] as const;

export default function AppearanceSettingsScreen() {
  const colors = useAppColors();
  const toast = useToast();
  const { scheme, setScheme } = useThemePreference();
  const settings = useSettings();
  const [accentDraft, setAccentDraft] = useState(settings.accent);
  const [accentSeen, setAccentSeen] = useState(settings.accent);
  if (settings.ready && settings.accent !== accentSeen) {
    setAccentSeen(settings.accent);
    setAccentDraft(settings.accent);
  }

  return (
    <SettingsScreen
      back
      title="Appearance"
      subtitle="Theme and accent colour"
    >
      <ThemedText style={[styles.blockLabel, { color: colors.text }]}>
        Theme
      </ThemedText>
      <View style={styles.choiceWrap}>
        <Choice
          label="Light"
          selected={scheme === "light"}
          onPress={() => {
            if (scheme === "light") toast.info("No changes detected.");
            else {
              setScheme("light");
              toast.success("Theme updated.");
            }
          }}
        />
        <Choice
          label="Dark"
          selected={scheme === "dark"}
          onPress={() => {
            if (scheme === "dark") toast.info("No changes detected.");
            else {
              setScheme("dark");
              toast.success("Theme updated.");
            }
          }}
        />
      </View>
      <ThemedText style={[styles.helper, { color: colors.muted }]}>
        The sun and moon button in the header still switches the same theme.
      </ThemedText>

      <ThemedText style={[styles.blockLabel, { color: colors.text }]}>
        Accent colour
      </ThemedText>
      <View style={styles.colors}>
        {ACCENT_CHOICES.map((color) => {
          const selected = (settings.accent || colors.green) === color;
          return (
            <Pressable
              key={color}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              accessibilityLabel={`Accent ${color}`}
              onPress={() => {
                if (selected) {
                  toast.info("No changes detected.");
                  return;
                }
                setAccentDraft(color);
                settings.updateSettings({ accent: color });
                toast.success("Accent colour saved.");
              }}
              style={({ pressed }) => [
                styles.swatchRing,
                { borderColor: selected ? colors.text : "transparent" },
                pressed && styles.pressed,
              ]}
            >
              <View style={[styles.swatch, { backgroundColor: color }]} />
            </Pressable>
          );
        })}
      </View>
      <TextField
        value={accentDraft}
        onChange={setAccentDraft}
        placeholder="#16a34a"
        autoCapitalize="none"
        maxLength={7}
        accessibilityLabel="Custom accent colour"
      />
      <Pressable
        accessibilityRole="button"
        onPress={() => {
          if (!/^#[0-9a-fA-F]{6}$/.test(accentDraft)) {
            toast.error("Enter a colour like #16a34a.");
            return;
          }
          if ((settings.accent || colors.green) === accentDraft) {
            toast.info("No changes detected.");
            return;
          }
          settings.updateSettings({ accent: accentDraft });
          toast.success("Accent colour saved.");
        }}
        style={({ pressed }) => [
          styles.save,
          { backgroundColor: colors.accent },
          pressed && styles.pressedStrong,
        ]}
      >
        <ThemedText style={[styles.saveText, { color: colors.accentText }]}>
          Use this colour
        </ThemedText>
      </Pressable>
    </SettingsScreen>
  );
}
