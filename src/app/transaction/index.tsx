import { View, ScrollView, StyleSheet, TouchableOpacity } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, type Href } from "expo-router";
import { ThemedText } from "@/components/themed-text";
import { AppCard } from "@/components/ui/AppCard";
import {
  TransactionRow,
  type TransactionItem,
} from "@/components/ui/TransactionRow";
import { AppSpacing, BottomTabInset } from "@/constants/theme";
import { useAppColors } from "@/hooks/theme-preference";

const TRANSACTIONS: TransactionItem[] = [
  { name: "Groceries", category: "Food", amount: -42, date: "Jun 12" },
  { name: "Salary", category: "Income", amount: 3200, date: "Jun 10" },
  { name: "Netflix", category: "Entertainment", amount: -15, date: "Jun 9" },
  { name: "Bus Pass", category: "Transportation", amount: -30, date: "Jun 8" },
  { name: "Electricity", category: "Utilities", amount: -60, date: "Jun 7" },
  { name: "Freelance Work", category: "Income", amount: 500, date: "Jun 5" },
  { name: "Haircut", category: "Personal Care", amount: -25, date: "Jun 3" },
  { name: "Rent", category: "Housing", amount: -900, date: "Jun 1" },
];

export default function TransactionScreen() {
  const colors = useAppColors();

  return (
    <View style={[styles.page, { backgroundColor: colors.bgApp }]}>
      <SafeAreaView edges={["left", "right"]} style={styles.safeArea}>
        <View style={styles.header}>
          <ThemedText style={[styles.title, { color: colors.text }]}>
            Transactions
          </ThemedText>
          <TouchableOpacity
            style={[styles.addButton, { backgroundColor: colors.green }]}
            onPress={() => router.push("/add-transaction" as Href)}
          >
            <ThemedText style={[styles.addButtonText, { color: colors.onAccent }]}>
              +
            </ThemedText>
          </TouchableOpacity>
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <AppCard>
            {TRANSACTIONS.map((tx, i) => (
              <TransactionRow key={i} tx={tx} />
            ))}
          </AppCard>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  safeArea: { flex: 1 },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: AppSpacing.s4,
    paddingTop: AppSpacing.s3,
    paddingBottom: AppSpacing.s2,
  },
  title: { fontSize: 18, fontWeight: "600" },
  addButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  addButtonText: { fontSize: 20, fontWeight: "700" },
  scrollContent: {
    paddingHorizontal: AppSpacing.s4,
    paddingBottom: BottomTabInset + AppSpacing.s3,
  },
});
