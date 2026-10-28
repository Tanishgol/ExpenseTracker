import { ScrollView, StyleSheet, Switch, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ThemedText } from "@/components/themed-text";
import { AppCard } from "@/components/ui/AppCard";
import { AppSpacing, BottomTabInset } from "@/constants/theme";
import { useAppColors, useThemePreference } from "@/hooks/theme-preference";

export default function SettingScreen() {
  const colors = useAppColors();
  const { scheme, setScheme } = useThemePreference();
  const isDark = scheme === "dark";

  return (
    <View style={[styles.page, { backgroundColor: colors.bgApp }]}>
      <SafeAreaView edges={["left", "right"]} style={styles.safeArea}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.content}
        >
          <ThemedText style={[styles.title, { color: colors.text }]}>
            Settings
          </ThemedText>
          <ThemedText style={[styles.subtitle, { color: colors.muted }]}>
            Manage appearance and app preferences
          </ThemedText>

          <ThemedText style={[styles.sectionLabel, { color: colors.muted }]}>
            APPEARANCE
          </ThemedText>
          <AppCard style={styles.card}>
            <View style={styles.row}>
              <View style={styles.rowCopy}>
                <ThemedText style={[styles.rowTitle, { color: colors.text }]}>
                  Dark mode
                </ThemedText>
                <ThemedText style={[styles.rowHint, { color: colors.muted }]}>
                  Use a dark theme across ExpenseTracker
                </ThemedText>
              </View>
              <Switch
                value={isDark}
                onValueChange={(value) => setScheme(value ? "dark" : "light")}
                trackColor={{ false: colors.track, true: colors.green }}
                thumbColor={colors.onAccent}
              />
            </View>
          </AppCard>

          <ThemedText style={[styles.sectionLabel, { color: colors.muted }]}>
            PREFERENCES
          </ThemedText>
          <AppCard style={styles.card}>
            <View style={styles.prefRow}>
              <ThemedText style={[styles.rowTitle, { color: colors.text }]}>
                Currency
              </ThemedText>
              <ThemedText style={[styles.rowValue, { color: colors.green }]}>
                INR (₹)
              </ThemedText>
            </View>
            <View style={[styles.divider, { backgroundColor: colors.grid }]} />
            <View style={styles.prefRow}>
              <ThemedText style={[styles.rowTitle, { color: colors.text }]}>
                Language
              </ThemedText>
              <ThemedText style={[styles.rowValue, { color: colors.muted }]}>
                English
              </ThemedText>
            </View>
            <View style={[styles.divider, { backgroundColor: colors.grid }]} />
            <View style={styles.prefRow}>
              <ThemedText style={[styles.rowTitle, { color: colors.text }]}>
                Start of week
              </ThemedText>
              <ThemedText style={[styles.rowValue, { color: colors.muted }]}>
                Monday
              </ThemedText>
            </View>
          </AppCard>

          <ThemedText style={[styles.sectionLabel, { color: colors.muted }]}>
            ABOUT
          </ThemedText>
          <AppCard style={styles.card}>
            <View style={styles.prefRow}>
              <ThemedText style={[styles.rowTitle, { color: colors.text }]}>
                App
              </ThemedText>
              <ThemedText style={[styles.rowValue, { color: colors.muted }]}>
                ExpenseTracker
              </ThemedText>
            </View>
            <View style={[styles.divider, { backgroundColor: colors.grid }]} />
            <View style={styles.prefRow}>
              <ThemedText style={[styles.rowTitle, { color: colors.text }]}>
                Version
              </ThemedText>
              <ThemedText style={[styles.rowValue, { color: colors.muted }]}>
                1.0.0
              </ThemedText>
            </View>
          </AppCard>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  safeArea: { flex: 1 },
  content: {
    paddingHorizontal: AppSpacing.s4,
    paddingTop: AppSpacing.s3,
    paddingBottom: BottomTabInset + AppSpacing.s3,
    gap: 10,
  },
  title: { fontSize: 22, fontWeight: "700" },
  subtitle: { fontSize: 13, marginBottom: 8 },
  sectionLabel: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.6,
    marginTop: 8,
  },
  card: { padding: 4 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    padding: 12,
  },
  rowCopy: { flex: 1, minWidth: 0, gap: 2 },
  rowTitle: { fontSize: 15, fontWeight: "600" },
  rowHint: { fontSize: 12 },
  rowValue: { fontSize: 14, fontWeight: "600" },
  prefRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 12,
    paddingVertical: 14,
  },
  divider: { height: StyleSheet.hairlineWidth, marginHorizontal: 12 },
});
