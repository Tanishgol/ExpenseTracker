import { StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ThemedText } from "@/components/themed-text";
import { AppCard } from "@/components/ui/AppCard";
import { AppSpacing } from "@/constants/theme";
import { useAppColors } from "@/hooks/theme-preference";

export default function AddTransactionScreen() {
  const colors = useAppColors();

  return (
    <View style={[styles.page, { backgroundColor: colors.bgApp }]}>
      <SafeAreaView edges={["left", "right"]} style={styles.safeArea}>
        <ThemedText style={[styles.title, { color: colors.text }]}>
          Add Transaction
        </ThemedText>
        <ThemedText style={[styles.subtitle, { color: colors.muted }]}>
          Record a new expense or income. The form will be connected in a later
          phase.
        </ThemedText>
        <AppCard style={styles.card}>
          <ThemedText style={[styles.hint, { color: colors.muted }]}>
            Use this screen to add amount, category, and notes.
          </ThemedText>
        </AppCard>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  safeArea: {
    flex: 1,
    paddingHorizontal: AppSpacing.s4,
    paddingTop: AppSpacing.s3,
    gap: 8,
  },
  title: { fontSize: 22, fontWeight: "700" },
  subtitle: { fontSize: 13, lineHeight: 18 },
  card: { marginTop: 12, padding: 16 },
  hint: { fontSize: 14 },
});
