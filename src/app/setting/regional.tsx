import { TextField } from "@/components/budget/shared";
import { ThemedText } from "@/components/common/themed-text";
import { FormSheet } from "@/components/forms/FormSheet";
import {
  Choice,
  SettingsScreen,
  settingsStyles as styles,
} from "@/components/settings/ui";
import { useToast } from "@/components/ui/Toast";
import { useAppColors } from "@/hooks/theme-preference";
import { useSettings } from "@/store/settings";
import { CURRENCIES } from "@/utils/currency";
import { useMemo, useState } from "react";
import { Pressable, View } from "react-native";

export default function RegionalSettingsScreen() {
  const colors = useAppColors();
  const toast = useToast();
  const settings = useSettings();
  const [currencyOpen, setCurrencyOpen] = useState(false);
  const [currencyQuery, setCurrencyQuery] = useState("");

  const currencyLabel = useMemo(
    () =>
      CURRENCIES.find((item) => item.code === settings.currency)?.label ??
      "AUD ($)",
    [settings.currency],
  );

  const filteredCurrencies = useMemo(() => {
    const needle = currencyQuery.trim().toLowerCase();
    if (!needle) return CURRENCIES;
    return CURRENCIES.filter((item) =>
      `${item.code} ${item.symbol} ${item.label}`.toLowerCase().includes(needle),
    );
  }, [currencyQuery]);

  return (
    <SettingsScreen
      back
      title="Regional preferences"
      subtitle="Default currency and date format"
    >
      <ThemedText style={[styles.helper, { color: colors.muted }]}>
        Currency changes how amounts are labelled. Existing amounts are not
        converted.
      </ThemedText>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Currency, ${currencyLabel}`}
        onPress={() => {
          setCurrencyQuery("");
          setCurrencyOpen(true);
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
          {currencyLabel}
        </ThemedText>
      </Pressable>

      <ThemedText style={[styles.blockLabel, { color: colors.text }]}>
        Date format
      </ThemedText>
      <View style={styles.choiceWrap}>
        {(
          [
            ["DMY", "DD/MM/YYYY"],
            ["MDY", "MM/DD/YYYY"],
            ["ISO", "YYYY-MM-DD"],
          ] as const
        ).map(([id, label]) => (
          <Choice
            key={id}
            label={label}
            selected={settings.dateFormat === id}
            onPress={() => {
              if (settings.dateFormat === id) toast.info("No changes detected.");
              else {
                settings.updateSettings({ dateFormat: id });
                toast.success("Date format saved.");
              }
            }}
          />
        ))}
      </View>

      <FormSheet
        visible={currencyOpen}
        title="Primary currency"
        onClose={() => setCurrencyOpen(false)}
      >
        <TextField
          value={currencyQuery}
          onChange={setCurrencyQuery}
          placeholder="Search code or symbol"
          autoCapitalize="none"
          accessibilityLabel="Search currencies"
        />
        {filteredCurrencies.map((item) => (
          <Choice
            key={item.code}
            label={item.label}
            selected={settings.currency === item.code}
            onPress={() => {
              if (settings.currency === item.code) toast.info("No changes detected.");
              else {
                settings.updateSettings({ currency: item.code });
                toast.success("Currency saved.");
              }
              setCurrencyOpen(false);
            }}
          />
        ))}
      </FormSheet>
    </SettingsScreen>
  );
}
