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
import { useTabScroll } from "@/hooks/tab-scroll";
import { useMonthlyBudget } from "@/store/budget";
import { useDisplayAmount, useProfile } from "@/store/profile";
import { useTransactions } from "@/store/transactions";
import { useWallets } from "@/store/wallets";
import { currentMonthKey, shiftMonthKey } from "@/utils/dates";
import { summarizeWallets } from "@/utils/wallets";
import { router, type Href } from "expo-router";
import { memo, useCallback, useMemo, useRef, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
  type LayoutChangeEvent,
  type ScrollViewInstance,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Circle, Path } from "react-native-svg";

const WIDE_BREAKPOINT = 960;

// --- Icons (memoized to prevent unnecessary SVG re-renders) ---

function useOnAccent() {
  return useAppColors().onAccent;
}

const CurrencyIcon = memo(function CurrencyIcon() {
  const color = useOnAccent();
  const { symbol } = useCurrency();
  return (
    <ThemedText style={[styles.currencyIcon, { color }]}>{symbol}</ThemedText>
  );
});

const ArrowUpIcon = memo(function ArrowUpIcon() {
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
});

const ArrowDownIcon = memo(function ArrowDownIcon() {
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
});

const TrendIcon = memo(function TrendIcon() {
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
});

const ChevronRightIcon = memo(function ChevronRightIcon({
  color,
}: {
  color: string;
}) {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
      <Path
        d="M9 18l6-6-6-6"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
});

// --- Helpers ---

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

// --- Screen ---

export default function HomeScreen() {
  const { width } = useWindowDimensions();
  const [layoutWidth, setLayoutWidth] = useState(width);
  const pageWidth = layoutWidth || width;
  const isWide = pageWidth >= WIDE_BREAKPOINT;

  const colors = useAppColors();
  const formatCurrency = useCurrency().format;
  const displayAmount = useDisplayAmount();

  const { recent, transactions } = useTransactions();
  const { wallets, transfers } = useWallets();
  const { name, displayName, hideBalances } = useProfile();

  const monthKey = currentMonthKey();
  const previousMonthKey = useMemo(
    () => shiftMonthKey(monthKey, -1),
    [monthKey],
  );
  const budgetMonth = useMonthlyBudget(monthKey);
  const lastMonth = useMonthlyBudget(previousMonthKey);

  const handleLayout = useCallback((event: LayoutChangeEvent) => {
    const nextWidth = event.nativeEvent.layout.width;
    setLayoutWidth((prev) => (Math.abs(prev - nextWidth) > 1 ? nextWidth : prev));
  }, []);

  const money = useCallback(
    (value: number) => displayAmount(value, formatCurrency),
    [displayAmount, formatCurrency],
  );

  const greetingName = useMemo(
    () => displayName.trim() || name.trim().split(/\s+/)[0] || name,
    [displayName, name],
  );

  const budgetRows = useMemo(
    () =>
      budgetMonth.categories
        .filter((c) => c.limit > 0 || c.spent > 0)
        .map((c) => ({
          ...c,
          percent: c.limit > 0 ? (c.spent / c.limit) * 100 : 0,
        }))
        .sort((a, b) => b.percent - a.percent || b.spent - a.spent)
        .slice(0, 3),
    [budgetMonth.categories],
  );

  const walletSummary = useMemo(
    () => summarizeWallets(wallets, transactions, transfers),
    [wallets, transactions, transfers],
  );

  const metrics = useMemo(() => {
    const monthBalance = budgetMonth.income - budgetMonth.spent;
    const lastBalance = lastMonth.income - lastMonth.spent;
    const savingsRate = budgetMonth.savingsRate;
    const lastSavingsRate = lastMonth.savingsRate;

    return {
      monthBalance,
      savingsRate,
      balanceTrend: monthTrend(monthBalance, lastBalance),
      incomeTrend: monthTrend(budgetMonth.income, lastMonth.income),
      expenseTrend: monthTrend(budgetMonth.spent, lastMonth.spent, true),
      savingsTrend: monthTrend(savingsRate, lastSavingsRate),
    };
  }, [budgetMonth, lastMonth]);

  const navigateTo = useCallback((path: Href) => {
    router.push(path);
  }, []);

  const scrollRef = useRef<ScrollViewInstance>(null);
  const tabScroll = useTabScroll("dashboard", () => {
    scrollRef.current?.scrollTo({ y: 0, animated: true });
  });

  return (
    <View
      style={[styles.page, { backgroundColor: colors.bgApp }]}
      onLayout={handleLayout}
    >
      <SafeAreaView edges={["left", "right"]} style={styles.safeArea}>
        <ScrollView
          ref={scrollRef}
          style={styles.scroll}
          contentContainerStyle={[
            styles.scrollContent,
            isWide && styles.scrollContentWide,
          ]}
          showsVerticalScrollIndicator={false}
          onScroll={tabScroll.onScroll}
          scrollEventThrottle={tabScroll.scrollEventThrottle}
        >
          {/* Header */}
          <View style={styles.welcomeBlock}>
            <ThemedText style={[styles.welcomeTitle, { color: colors.text }]}>
              Welcome back,{" "}
              <ThemedText style={{ color: colors.green }}>
                {greetingName}
              </ThemedText>
            </ThemedText>
            <ThemedText
              style={[styles.welcomeSubtitle, { color: colors.muted }]}
            >
              Your personal dashboard for quick access to all features
            </ThemedText>
          </View>

          {/* KPI Stats Grid */}
          <View style={styles.statsGrid}>
            <View style={styles.statsRow}>
              <StatCard
                label="Total Balance"
                value={money(metrics.monthBalance)}
                trend={metrics.balanceTrend.text}
                positive={metrics.balanceTrend.positive}
                icon={<CurrencyIcon />}
                iconColor={colors.purple}
                style={styles.statInRow}
              />
              <StatCard
                label="Income"
                value={money(budgetMonth.income)}
                trend={metrics.incomeTrend.text}
                positive={metrics.incomeTrend.positive}
                icon={<ArrowUpIcon />}
                iconColor={colors.green}
                style={styles.statInRow}
              />
            </View>
            <View style={styles.statsRow}>
              <StatCard
                label="Expenses"
                value={money(budgetMonth.spent)}
                trend={metrics.expenseTrend.text}
                positive={metrics.expenseTrend.positive}
                icon={<ArrowDownIcon />}
                iconColor={colors.red}
                style={styles.statInRow}
              />
              <StatCard
                label="Savings Rate"
                value={`${Math.round(metrics.savingsRate)}%`}
                trend={metrics.savingsTrend.text}
                positive={metrics.savingsTrend.positive}
                icon={<TrendIcon />}
                iconColor={colors.blue}
                style={styles.statInRow}
              />
            </View>
          </View>

          {/* Wallets Banner */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              walletSummary.activeCount === 0
                ? "Wallets: Add cash, bank accounts, or cards"
                : `Wallets: ${walletSummary.activeCount} active, total ${money(walletSummary.total)}`
            }
            onPress={() => navigateTo("/wallet" as Href)}
            style={({ pressed }) => [
              styles.walletBanner,
              {
                backgroundColor: colors.bgCard,
                borderColor: colors.grid,
                opacity: pressed ? 0.85 : 1,
                transform: [{ scale: pressed ? 0.99 : 1 }],
              },
            ]}
          >
            <View style={styles.walletCopy}>
              <ThemedText style={[styles.cardTitle, { color: colors.text }]}>
                Wallets
              </ThemedText>
              <ThemedText style={[styles.walletSub, { color: colors.muted }]}>
                {walletSummary.activeCount === 0
                  ? "Track cash, bank accounts, and cards"
                  : `${walletSummary.activeCount} active ${
                      walletSummary.activeCount === 1 ? "wallet" : "wallets"
                    }`}
              </ThemedText>
            </View>
            <View style={styles.walletRight}>
              <ThemedText
                style={[
                  styles.walletValue,
                  {
                    color:
                      walletSummary.activeCount === 0
                        ? colors.green
                        : colors.text,
                  },
                ]}
              >
                {walletSummary.activeCount === 0
                  ? "Add"
                  : money(walletSummary.total)}
              </ThemedText>
              <ChevronRightIcon color={colors.muted} />
            </View>
          </Pressable>

          {/* Chart & Budget Summary */}
          <View style={[styles.middleRow, isWide && styles.middleRowWide]}>
            <AppCard style={[styles.sectionCard, isWide && styles.chartCard]}>
              <MonthlyBalanceChart title="Monthly Balance" />
            </AppCard>

            <AppCard style={[styles.sectionCard, isWide && styles.budgetCard]}>
              <View style={styles.sectionHeader}>
                <ThemedText style={[styles.cardTitle, { color: colors.text }]}>
                  Budget Summary
                </ThemedText>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="View all budgets"
                  hitSlop={8}
                  onPress={() => navigateTo("/budget" as Href)}
                  style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
                >
                  <ThemedText style={[styles.linkText, { color: colors.green }]}>
                    View All
                  </ThemedText>
                </Pressable>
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
                <View style={styles.emptyState}>
                  <ThemedText
                    style={[styles.emptyText, { color: colors.muted }]}
                  >
                    No budget activity this month.
                  </ThemedText>
                </View>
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
                      onPress={() => navigateTo("/budget" as Href)}
                    />
                  ))}
                </View>
              )}
            </AppCard>
          </View>

          {/* Recent Transactions */}
          <AppCard style={styles.sectionCard}>
            <View style={styles.sectionHeader}>
              <ThemedText style={[styles.cardTitle, { color: colors.text }]}>
                Recent Transactions
              </ThemedText>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="View all transactions"
                hitSlop={8}
                onPress={() => navigateTo("/transaction" as Href)}
                style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
              >
                <ThemedText style={[styles.linkText, { color: colors.green }]}>
                  View All
                </ThemedText>
              </Pressable>
            </View>

            {recent.length === 0 ? (
              <View style={styles.emptyState}>
                <ThemedText style={[styles.emptyText, { color: colors.muted }]}>
                  No transactions yet.
                </ThemedText>
              </View>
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
                  const isTransfer = tx.category === "Transfer";
                  const amountPrefix = isTransfer ? "" : isIncome ? "+" : "-";
                  const amountColor = isTransfer
                    ? colors.blue
                    : isIncome
                      ? colors.green
                      : colors.red;

                  return (
                    <View
                      key={tx.id ?? `${tx.date}-${tx.name}-${tx.amount}-${index}`}
                      style={[
                        styles.tableRow,
                        { borderBottomColor: colors.grid },
                        isIncome &&
                          !isTransfer && { backgroundColor: colors.incomeTint },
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
                            color: isIncome && !isTransfer
                              ? colors.green
                              : colors.muted,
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
                          { color: amountColor },
                        ]}
                      >
                        {hideBalances
                          ? "••••••"
                          : `${amountPrefix}${formatCurrency(Math.abs(tx.amount))}`}
                      </ThemedText>
                    </View>
                  );
                })}
              </View>
            ) : (
              <View style={styles.transactionList}>
                {recent.map((tx, index) => (
                  <TransactionRow
                    key={tx.id ?? `${tx.date}-${tx.name}-${tx.amount}-${index}`}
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
  currencyIcon: {
    fontWeight: "800",
    fontSize: 16,
  },
  welcomeBlock: {
    gap: 4,
    paddingVertical: 4,
  },
  welcomeTitle: {
    fontSize: 22,
    fontWeight: "700",
    letterSpacing: -0.3,
  },
  welcomeSubtitle: {
    fontSize: 13,
  },
  statsGrid: { gap: 12 },
  statsRow: { flexDirection: "row", alignItems: "stretch", gap: 12 },
  statInRow: { flex: 1, minWidth: 0 },
  walletBanner: {
    borderWidth: 1,
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  walletCopy: { flex: 1, minWidth: 0, gap: 2 },
  walletSub: { fontSize: 13 },
  walletRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  walletValue: {
    fontSize: 15,
    fontWeight: "800",
  },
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
  emptyState: {
    paddingVertical: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyText: {
    fontSize: 13,
  },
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
