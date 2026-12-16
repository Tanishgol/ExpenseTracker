import { CategoryRow } from "@/components/budget/CategoryRow";
import { ThemedText } from "@/components/common/themed-text";
import { AppCard } from "@/components/ui/AppCard";
import { CategoryIcon } from "@/components/ui/CategoryIcon";
import { MonthlyBalanceChart } from "@/components/ui/MonthlyBalanceChart";
import { StatCard } from "@/components/ui/StatCard";
import { TransactionRow } from "@/components/ui/TransactionRow";
import { AppSpacing, BottomTabInset } from "@/constants/theme";
import { useAppColors } from "@/hooks/theme-preference";
import { useCurrency } from "@/hooks/use-currency";
import { useMonthlyBudget } from "@/store/budget";
import { useDisplayAmount, useProfile } from "@/store/profile";
import { useTransactions } from "@/store/transactions";
import { useWallets } from "@/store/wallets";
import { currentMonthKey, shiftMonthKey } from "@/utils/dates";
import { summarizeWallets } from "@/utils/wallets";
import { router, type Href } from "expo-router";
import { useState } from "react";
import {
    Pressable,
    ScrollView,
    StyleSheet,
    TouchableOpacity,
    useWindowDimensions,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Circle, Path } from "react-native-svg";

function useOnAccent() {
  return useAppColors().onAccent;
}

function RupeeIcon() {
  const color = useOnAccent();
  const { symbol } = useCurrency();
  return (
    <ThemedText style={{ color, fontWeight: "800", fontSize: 16 }}>
      {symbol}
    </ThemedText>
  );
}

function ArrowUpIcon() {
  const color = useOnAccent();
  return (
    <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 19V5M12 5l-6 6M12 5l6 6"
        stroke={color}
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function ArrowDownIcon() {
  const color = useOnAccent();
  return (
    <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 5v14M12 19l-6-6M12 19l6-6"
        stroke={color}
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function monthTrend(
  current: number,
  previous: number,
  invert = false,
): { text: string; positive: boolean } {
  if (previous === 0) {
    if (current === 0) {
      return { text: "Same as last month", positive: true };
    }
    return { text: "New this month", positive: !invert };
  }
  const delta = ((current - previous) / Math.abs(previous)) * 100;
  const rounded = Math.round(delta);
  const sign = rounded > 0 ? "+" : "";
  return {
    text: `${sign}${rounded}% from last month`,
    positive: invert ? rounded <= 0 : rounded >= 0,
  };
}

function TrendIcon() {
  const color = useOnAccent();
  return (
    <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
      <Path
        d="M4 16l5-5 4 3 7-8"
        stroke={color}
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Circle cx="20" cy="6" r="1.5" fill={color} />
    </Svg>
  );
}

export default function HomeScreen() {
  const { width } = useWindowDimensions();
  const [layoutWidth, setLayoutWidth] = useState(width);
  const pageWidth = layoutWidth || width;
  const isWide = pageWidth >= 960;
  const colors = useAppColors();
  const formatINR = useCurrency().format;
  const { recent, transactions } = useTransactions();
  const { wallets, transfers } = useWallets();
  const monthKey = currentMonthKey();
  const budgetMonth = useMonthlyBudget(monthKey);
  const lastMonth = useMonthlyBudget(shiftMonthKey(monthKey, -1));
  const budgetRows = budgetMonth.categories
    .filter((c) => c.limit > 0 || c.spent > 0)
    .map((c) => ({
      ...c,
      percent: c.limit > 0 ? (c.spent / c.limit) * 100 : 0,
    }))
    .sort((a, b) => b.percent - a.percent || b.spent - a.spent)
    .slice(0, 3);
  const { name, displayName, hideBalances } = useProfile();
  const displayAmount = useDisplayAmount();
  const greetingName = displayName.trim() || name.trim().split(/\s+/)[0] || name;
  const money = (value: number) => displayAmount(value, formatINR);
  const walletSummary = summarizeWallets(wallets, transactions, transfers);
  const monthBalance = budgetMonth.income - budgetMonth.spent;
  const lastBalance = lastMonth.income - lastMonth.spent;
  const savingsRate = budgetMonth.savingsRate;
  const lastSavingsRate = lastMonth.savingsRate;
  const balanceTrend = monthTrend(monthBalance, lastBalance);
  const incomeTrend = monthTrend(budgetMonth.income, lastMonth.income);
  const expenseTrend = monthTrend(budgetMonth.spent, lastMonth.spent, true);
  const savingsTrend = monthTrend(savingsRate, lastSavingsRate);

  return (
    <View
      style={[styles.page, { backgroundColor: colors.bgApp }]}
      onLayout={(event) => setLayoutWidth(event.nativeEvent.layout.width)}
    >
      <SafeAreaView edges={["left", "right"]} style={styles.safeArea}>
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[
            styles.scrollContent,
            isWide && styles.scrollContentWide,
          ]}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.welcomeBlock}>
            <ThemedText style={[styles.welcomeTitle, { color: colors.text }]}>
              Dashboard, Welcome back
            </ThemedText>
            <ThemedText style={[styles.welcomeName, { color: colors.green }]}>
              {greetingName}
            </ThemedText>
            <ThemedText
              style={[styles.welcomeSubtitle, { color: colors.muted }]}
            >
              Your personal dashboard for quick access to all features
            </ThemedText>
          </View>

          <View style={styles.statsGrid}>
            <View style={styles.statsRow}>
              <StatCard
                label="Total Balance"
                value={money(monthBalance)}
                trend={balanceTrend.text}
                positive={balanceTrend.positive}
                icon={<RupeeIcon />}
                iconColor={colors.purple}
                style={styles.statInRow}
              />
              <StatCard
                label="Income"
                value={money(budgetMonth.income)}
                trend={incomeTrend.text}
                positive={incomeTrend.positive}
                icon={<ArrowUpIcon />}
                iconColor={colors.green}
                style={styles.statInRow}
              />
            </View>
            <View style={styles.statsRow}>
              <StatCard
                label="Expenses"
                value={money(budgetMonth.spent)}
                trend={expenseTrend.text}
                positive={expenseTrend.positive}
                icon={<ArrowDownIcon />}
                iconColor={colors.red}
                style={styles.statInRow}
              />
              <StatCard
                label="Savings Rate"
                value={`${Math.round(savingsRate)}%`}
                trend={savingsTrend.text}
                positive={savingsTrend.positive}
                icon={<TrendIcon />}
                iconColor={colors.blue}
                style={styles.statInRow}
              />
            </View>
          </View>

          <Pressable
            accessibilityRole="button"
            onPress={() => router.push("/wallet" as Href)}
            style={[
              styles.walletBanner,
              { backgroundColor: colors.bgCard, borderColor: colors.grid },
            ]}
          >
            <View style={styles.walletCopy}>
              <ThemedText style={[styles.cardTitle, { color: colors.text }]}>
                Wallets
              </ThemedText>
              <ThemedText style={{ color: colors.muted }}>
                {walletSummary.activeCount === 0
                  ? "Track cash, bank accounts, and cards"
                  : `${walletSummary.activeCount} active ${walletSummary.activeCount === 1 ? "wallet" : "wallets"}`}
              </ThemedText>
            </View>
            <ThemedText style={{ color: colors.text, fontWeight: "800" }}>
              {walletSummary.activeCount === 0 ? "Add" : money(walletSummary.total)}
            </ThemedText>
          </Pressable>

          <View style={[styles.middleRow, isWide && styles.middleRowWide]}>
            <AppCard style={[styles.sectionCard, isWide && styles.chartCard]}>
              <MonthlyBalanceChart title="Monthly Balance" />
            </AppCard>

            <AppCard style={[styles.sectionCard, isWide && styles.budgetCard]}>
              <View style={styles.sectionHeader}>
                <ThemedText style={[styles.cardTitle, { color: colors.text }]}>
                  Budget Summary
                </ThemedText>
                <TouchableOpacity onPress={() => router.push("/budget" as Href)}>
                  <ThemedText style={[styles.linkText, { color: colors.green }]}>
                    View All
                  </ThemedText>
                </TouchableOpacity>
              </View>

              {budgetMonth.monthlyBudget > 0 ? (
                <ThemedText style={[styles.budgetMeta, { color: colors.muted }]}>
                  {budgetMonth.remaining < 0
                    ? `${money(Math.abs(budgetMonth.remaining))} over`
                    : `${money(budgetMonth.remaining)} left`}{" "}
                  of {money(budgetMonth.monthlyBudget)} this month
                </ThemedText>
              ) : null}

              {budgetRows.length === 0 ? (
                <ThemedText style={{ color: colors.muted }}>
                  No budget activity this month.
                </ThemedText>
              ) : (
                <View>
                  {budgetRows.map((row, index) => (
                    <CategoryRow
                      key={row.name}
                      name={row.name}
                      spent={row.spent}
                      limit={row.limit}
                      mask={hideBalances}
                      last={index === budgetRows.length - 1}
                      onPress={() => router.push("/budget" as Href)}
                    />
                  ))}
                </View>
              )}
            </AppCard>
          </View>

          <AppCard style={styles.sectionCard}>
            <View style={styles.sectionHeader}>
              <ThemedText style={[styles.cardTitle, { color: colors.text }]}>
                Recent Transactions
              </ThemedText>
              <TouchableOpacity
                onPress={() => router.push("/transaction" as Href)}
              >
                <ThemedText style={[styles.linkText, { color: colors.green }]}>
                  View All
                </ThemedText>
              </TouchableOpacity>
            </View>

            {recent.length === 0 ? (
              <ThemedText style={{ color: colors.muted }}>
                No transactions yet.
              </ThemedText>
            ) : isWide ? (
              <View style={styles.table}>
                <View
                  style={[styles.tableHead, { borderBottomColor: colors.grid }]}
                >
                  <ThemedText
                    style={[
                      styles.tableHeadText,
                      styles.colTitle,
                      { color: colors.muted },
                    ]}
                  >
                    TITLE
                  </ThemedText>
                  <ThemedText
                    style={[
                      styles.tableHeadText,
                      styles.colDesc,
                      { color: colors.muted },
                    ]}
                  >
                    DESCRIPTION
                  </ThemedText>
                  <ThemedText
                    style={[
                      styles.tableHeadText,
                      styles.colCat,
                      { color: colors.muted },
                    ]}
                  >
                    CATEGORY
                  </ThemedText>
                  <ThemedText
                    style={[
                      styles.tableHeadText,
                      styles.colDate,
                      { color: colors.muted },
                    ]}
                  >
                    DATE
                  </ThemedText>
                  <ThemedText
                    style={[
                      styles.tableHeadText,
                      styles.colAmount,
                      { color: colors.muted },
                    ]}
                  >
                    AMOUNT
                  </ThemedText>
                </View>
                {recent.map((tx, index) => {
                  const isIncome = tx.amount > 0;
                  const transfer = tx.category === "Transfer";
                  return (
                    <View
                      key={tx.id ?? `recent-${tx.name}-${tx.amount}-${index}`}
                      style={[
                        styles.tableRow,
                        { borderBottomColor: colors.grid },
                        isIncome && { backgroundColor: colors.incomeTint },
                      ]}
                    >
                      <View style={[styles.colTitle, styles.tableTitleCell]}>
                        <CategoryIcon
                          category={tx.category}
                          incoming={isIncome}
                          size={14}
                          boxSize={28}
                        />
                        <ThemedText
                          style={[styles.tableCell, { color: colors.text }]}
                          numberOfLines={1}
                        >
                          {tx.name}
                        </ThemedText>
                      </View>
                      <ThemedText
                        style={[
                          styles.tableCellMuted,
                          styles.colDesc,
                          { color: colors.muted },
                        ]}
                        numberOfLines={1}
                      >
                        {tx.description}
                      </ThemedText>
                      <ThemedText
                        style={[
                          styles.tableCellMuted,
                          styles.colCat,
                          {
                            color: isIncome ? colors.green : colors.muted,
                          },
                        ]}
                        numberOfLines={1}
                      >
                        {tx.category.toUpperCase()}
                      </ThemedText>
                      <ThemedText
                        style={[
                          styles.tableCellMuted,
                          styles.colDate,
                          { color: colors.muted },
                        ]}
                      >
                        {tx.date}
                      </ThemedText>
                      <ThemedText
                        style={[
                          styles.tableCell,
                          styles.colAmount,
                          {
                            color: transfer ? colors.blue : isIncome ? colors.green : colors.red,
                          },
                        ]}
                      >
                        {hideBalances
                          ? "••••••"
                          : `${isIncome ? "+" : "-"}${formatINR(Math.abs(tx.amount))}`}
                      </ThemedText>
                    </View>
                  );
                })}
              </View>
            ) : (
              <View style={styles.transactionList}>
                {recent.map((tx, index) => (
                  <TransactionRow
                    key={tx.id ?? `recent-card-${tx.name}-${tx.amount}-${index}`}
                    tx={tx}
                    variant="card"
                  />
                ))}
              </View>
            )}
          </AppCard>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  safeArea: { flex: 1 },
  scroll: { flex: 1 },
  scrollContent: {
    paddingHorizontal: AppSpacing.s4,
    paddingTop: AppSpacing.s3,
    paddingBottom: BottomTabInset + AppSpacing.s3,
    gap: 16,
  },
  scrollContentWide: {
    maxWidth: 1120,
    width: "100%",
    alignSelf: "center",
    paddingHorizontal: 24,
  },
  welcomeBlock: { gap: 2, alignItems: "center", paddingVertical: 4 },
  welcomeTitle: {
    fontSize: 22,
    fontWeight: "700",
    textAlign: "center",
  },
  welcomeName: {
    fontSize: 22,
    fontWeight: "700",
    textAlign: "center",
  },
  welcomeSubtitle: {
    fontSize: 13,
    textAlign: "center",
    marginTop: 2,
  },
  statsGrid: { gap: 12 },
  walletBanner: {
    borderWidth: 1,
    borderRadius: 22,
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  walletCopy: { flex: 1, minWidth: 0, gap: 2 },
  statsStack: { gap: 12 },
  statsRow: { flexDirection: "row", alignItems: "stretch", gap: 12 },
  statInRow: { flex: 1, minWidth: 0 },
  middleRow: { gap: 16 },
  middleRowWide: { flexDirection: "row", alignItems: "stretch" },
  sectionCard: { padding: 18, gap: 14, borderRadius: 16 },
  chartCard: { flex: 1.7, minWidth: 0 },
  budgetCard: { flex: 1, minWidth: 0 },
  cardTitle: { fontSize: 16, fontWeight: "700" },
  budgetMeta: { fontSize: 12 },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  linkText: { fontSize: 13, fontWeight: "600" },
  transactionList: { gap: 10 },
  table: { gap: 0 },
  tableHead: {
    flexDirection: "row",
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  tableHeadText: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.4,
  },
  tableRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  tableTitleCell: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  colTitle: { flex: 1.4, minWidth: 0, paddingHorizontal: 6 },
  colDesc: { flex: 1.3, minWidth: 0, paddingHorizontal: 6 },
  colCat: { flex: 0.7, minWidth: 0, paddingHorizontal: 6 },
  colDate: { flex: 0.8, minWidth: 0, paddingHorizontal: 6 },
  colAmount: {
    flex: 0.8,
    minWidth: 0,
    paddingHorizontal: 6,
    textAlign: "right",
  },
  tableCell: { fontSize: 13, fontWeight: "700" },
  tableCellMuted: { fontSize: 12 },
});
