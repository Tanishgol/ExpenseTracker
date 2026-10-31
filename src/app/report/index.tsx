import { ThemedText } from "@/components/themed-text";
import { AppCard } from "@/components/ui/AppCard";
import { CategoryIcon } from "@/components/ui/CategoryIcon";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { StatCard } from "@/components/ui/StatCard";
import {
  AppSpacing,
  BottomTabInset,
  formatINR,
  getBudgetColor,
  getCategoryColor,
} from "@/constants/theme";
import { useAppColors } from "@/hooks/theme-preference";
import { daysBetweenInclusive, formatMonthLabel, todayISO } from "@/lib/dates";
import {
  REPORT_PERIODS,
  buildInsights,
  groupByCategory,
  inRange,
  monthlySeries,
  percentChange,
  periodRange,
  previousRange,
  summarize,
  type ReportPeriodId,
} from "@/lib/reports";
import { useBudget, useMonthlyBudget } from "@/store/budget";
import { useTransactions } from "@/store/transactions";
import { useMemo, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

function trendLabel(change: number | null) {
  if (change == null) return "No prior period";
  const rounded = Math.abs(change).toFixed(0);
  if (change === 0) return "Same as last period";
  return `${change >= 0 ? "+" : "-"}${rounded}% vs last period`;
}

export default function ReportScreen() {
  const colors = useAppColors();
  const { width } = useWindowDimensions();
  const isWide = width >= 720;
  const { transactions } = useTransactions();
  const { monthlyBudget } = useBudget();
  const thisMonth = useMonthlyBudget();
  const [period, setPeriod] = useState<ReportPeriodId>("this_month");

  const range = useMemo(() => periodRange(period), [period]);
  const prior = range ? previousRange(range) : null;

  const currentTx = useMemo(
    () => transactions.filter((tx) => inRange(tx.date, range)),
    [range, transactions],
  );
  const priorTx = useMemo(
    () => (prior ? transactions.filter((tx) => inRange(tx.date, prior)) : []),
    [prior, transactions],
  );

  const current = useMemo(() => summarize(currentTx), [currentTx]);
  const previous = useMemo(() => summarize(priorTx), [priorTx]);
  const expenseCats = useMemo(
    () => groupByCategory(currentTx, "expense"),
    [currentTx],
  );
  const incomeCats = useMemo(
    () => groupByCategory(currentTx, "income"),
    [currentTx],
  );
  const months = useMemo(
    () => monthlySeries(currentTx, range),
    [currentTx, range],
  );
  const maxMonth = Math.max(
    1,
    ...months.flatMap((item) => [item.income, item.expenses]),
  );
  const days = range
    ? daysBetweenInclusive(range.start, range.end)
    : Math.max(current.count, 1);
  const dailySpend = current.expenses / days;
  const recurringSpend = currentTx
    .filter((tx) => tx.type === "expense" && tx.recurringId)
    .reduce((sum, tx) => sum + tx.amount, 0);
  const recurringShare =
    current.expenses > 0 ? (recurringSpend / current.expenses) * 100 : 0;
  const topExpenses = [...currentTx]
    .filter((tx) => tx.type === "expense")
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 5);
  const insights = buildInsights(
    current,
    expenseCats,
    formatINR(dailySpend),
    recurringShare,
  );
  const budgetUsed =
    period === "this_month"
      ? thisMonth.monthlyBudget > 0
        ? (thisMonth.spent / thisMonth.monthlyBudget) * 100
        : 0
      : 0;

  return (
    <View style={[styles.page, { backgroundColor: colors.bgApp }]}>
      <SafeAreaView edges={["left", "right"]} style={styles.safeArea}>
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.heading}>
            <ThemedText style={[styles.title, { color: colors.text }]}>
              Reports
            </ThemedText>
            <ThemedText style={[styles.subtitle, { color: colors.muted }]}>
              See where money went, what you earned, and whether you stayed on
              budget.
            </ThemedText>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.periodRow}
          >
            {REPORT_PERIODS.map((item) => {
              const selected = period === item.id;
              return (
                <Pressable
                  key={item.id}
                  onPress={() => setPeriod(item.id)}
                  style={[
                    styles.periodChip,
                    {
                      backgroundColor: selected ? colors.green : colors.bgInner,
                      borderColor: selected ? colors.green : colors.grid,
                    },
                  ]}
                >
                  <ThemedText
                    style={{
                      color: selected ? colors.onAccent : colors.text,
                      fontWeight: "700",
                      fontSize: 13,
                    }}
                  >
                    {item.label}
                  </ThemedText>
                </Pressable>
              );
            })}
          </ScrollView>

          <View style={[styles.statsGrid, isWide && styles.statsGridWide]}>
            <StatCard
              label="Income"
              value={formatINR(current.income)}
              trend={trendLabel(percentChange(current.income, previous.income))}
              positive={
                (percentChange(current.income, previous.income) ?? 0) >= 0
              }
              iconColor={colors.green}
              style={styles.stat}
            />
            <StatCard
              label="Expenses"
              value={formatINR(current.expenses)}
              trend={trendLabel(
                percentChange(current.expenses, previous.expenses),
              )}
              positive={
                (percentChange(current.expenses, previous.expenses) ?? 0) <= 0
              }
              iconColor={colors.red}
              style={styles.stat}
            />
            <StatCard
              label="Net"
              value={`${current.net >= 0 ? "+" : "-"}${formatINR(current.net)}`}
              trend={
                current.income > 0
                  ? `${Math.round(current.savingsRate)}% of income kept`
                  : "Add income to see savings rate"
              }
              positive={current.net >= 0}
              iconColor={colors.blue}
              style={styles.stat}
            />
            <StatCard
              label="Daily spend"
              value={formatINR(dailySpend)}
              trend={`${current.count} transactions`}
              positive
              iconColor={colors.purple}
              style={styles.stat}
            />
          </View>

          {period === "this_month" ? (
            <AppCard style={styles.card}>
              <ThemedText style={[styles.cardTitle, { color: colors.text }]}>
                Budget vs actual
              </ThemedText>
              <ThemedText style={{ color: colors.muted }}>
                {formatINR(thisMonth.spent)} of {formatINR(monthlyBudget)} used
                this month
              </ThemedText>
              <ProgressBar
                percentage={budgetUsed}
                color={getBudgetColor(budgetUsed)}
                height={8}
              />
              <ThemedText style={{ color: colors.muted, fontSize: 12 }}>
                Remaining {formatINR(thisMonth.remaining)}
              </ThemedText>
            </AppCard>
          ) : null}

          <AppCard style={styles.card}>
            <ThemedText style={[styles.cardTitle, { color: colors.text }]}>
              Income vs expenses
            </ThemedText>
            {months.length === 0 ? (
              <ThemedText style={{ color: colors.muted }}>
                No monthly data in this range.
              </ThemedText>
            ) : (
              months.map((item) => (
                <View key={item.month} style={styles.monthRow}>
                  <ThemedText
                    style={[styles.monthLabel, { color: colors.text }]}
                  >
                    {formatMonthLabel(item.month).slice(0, 3)}
                  </ThemedText>
                  <View style={styles.monthBars}>
                    <View
                      style={[
                        styles.bar,
                        {
                          width: `${(item.income / maxMonth) * 100}%`,
                          backgroundColor: colors.green,
                        },
                      ]}
                    />
                    <View
                      style={[
                        styles.bar,
                        {
                          width: `${(item.expenses / maxMonth) * 100}%`,
                          backgroundColor: colors.orange,
                        },
                      ]}
                    />
                  </View>
                  <View style={styles.monthValues}>
                    <ThemedText style={{ color: colors.green, fontSize: 11 }}>
                      {formatINR(item.income)}
                    </ThemedText>
                    <ThemedText style={{ color: colors.orange, fontSize: 11 }}>
                      {formatINR(item.expenses)}
                    </ThemedText>
                  </View>
                </View>
              ))
            )}
            <View style={styles.legend}>
              <ThemedText style={{ color: colors.green, fontSize: 12 }}>
                ● Income
              </ThemedText>
              <ThemedText style={{ color: colors.orange, fontSize: 12 }}>
                ● Expenses
              </ThemedText>
            </View>
          </AppCard>

          <AppCard style={styles.card}>
            <ThemedText style={[styles.cardTitle, { color: colors.text }]}>
              Spending by category
            </ThemedText>
            {expenseCats.length === 0 ? (
              <ThemedText style={{ color: colors.muted }}>
                No expenses recorded in this period.
              </ThemedText>
            ) : (
              expenseCats.map((item) => {
                const share =
                  current.expenses > 0
                    ? (item.amount / current.expenses) * 100
                    : 0;
                const color = getCategoryColor(item.name, colors);
                return (
                  <View key={item.name} style={styles.catRow}>
                    <CategoryIcon category={item.name} size={16} boxSize={32} />
                    <View style={styles.catCopy}>
                      <View style={styles.catHead}>
                        <ThemedText
                          style={{ color: colors.text, fontWeight: "700" }}
                        >
                          {item.name}
                        </ThemedText>
                        <ThemedText
                          style={{ color: colors.text, fontWeight: "700" }}
                        >
                          {formatINR(item.amount)}
                        </ThemedText>
                      </View>
                      <ProgressBar
                        percentage={share}
                        color={color}
                        height={6}
                      />
                      <ThemedText style={{ color: colors.muted, fontSize: 12 }}>
                        {Math.round(share)}% of expenses
                      </ThemedText>
                    </View>
                  </View>
                );
              })
            )}
          </AppCard>

          <AppCard style={styles.card}>
            <ThemedText style={[styles.cardTitle, { color: colors.text }]}>
              Income sources
            </ThemedText>
            {incomeCats.length === 0 ? (
              <ThemedText style={{ color: colors.muted }}>
                No income recorded in this period.
              </ThemedText>
            ) : (
              incomeCats.map((item) => {
                const share =
                  current.income > 0 ? (item.amount / current.income) * 100 : 0;
                return (
                  <View key={item.name} style={styles.catRow}>
                    <CategoryIcon category={item.name} size={16} boxSize={32} />
                    <View style={styles.catCopy}>
                      <View style={styles.catHead}>
                        <ThemedText
                          style={{ color: colors.text, fontWeight: "700" }}
                        >
                          {item.name}
                        </ThemedText>
                        <ThemedText
                          style={{ color: colors.green, fontWeight: "700" }}
                        >
                          {formatINR(item.amount)}
                        </ThemedText>
                      </View>
                      <ProgressBar
                        percentage={share}
                        color={colors.green}
                        height={6}
                      />
                    </View>
                  </View>
                );
              })
            )}
          </AppCard>

          <AppCard style={styles.card}>
            <ThemedText style={[styles.cardTitle, { color: colors.text }]}>
              Insights
            </ThemedText>
            {insights.map((item) => {
              const tone =
                item.tone === "ok"
                  ? colors.green
                  : item.tone === "warn"
                    ? colors.red
                    : colors.blue;
              const tint =
                item.tone === "ok"
                  ? colors.incomeTint
                  : item.tone === "warn"
                    ? colors.redTint
                    : colors.bgInner;
              return (
                <View
                  key={item.title}
                  style={[
                    styles.insight,
                    {
                      backgroundColor: tint,
                      borderColor: colors.grid,
                      borderLeftColor: tone,
                    },
                  ]}
                >
                  <ThemedText style={{ color: colors.text, fontWeight: "700" }}>
                    {item.title}
                  </ThemedText>
                  <ThemedText style={{ color: colors.muted }}>
                    {item.detail}
                  </ThemedText>
                </View>
              );
            })}
          </AppCard>

          <AppCard style={styles.card}>
            <ThemedText style={[styles.cardTitle, { color: colors.text }]}>
              Largest expenses
            </ThemedText>
            {topExpenses.length === 0 ? (
              <ThemedText style={{ color: colors.muted }}>
                No expenses to rank in this period.
              </ThemedText>
            ) : (
              topExpenses.map((tx) => (
                <View key={tx.id} style={styles.topRow}>
                  <View style={{ flex: 1 }}>
                    <ThemedText
                      style={{ color: colors.text, fontWeight: "700" }}
                    >
                      {tx.title}
                    </ThemedText>
                    <ThemedText style={{ color: colors.muted, fontSize: 12 }}>
                      {tx.category} · {tx.date}
                    </ThemedText>
                  </View>
                  <ThemedText style={{ color: colors.red, fontWeight: "700" }}>
                    -{formatINR(tx.amount)}
                  </ThemedText>
                </View>
              ))
            )}
          </AppCard>

          <ThemedText style={{ color: colors.muted, fontSize: 12 }}>
            {range
              ? `Showing ${range.start} to ${range.end}. Today is ${todayISO()}.`
              : "Showing every stored transaction."}
          </ThemedText>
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
    gap: 14,
  },
  heading: { gap: 4 },
  title: { fontSize: 24, fontWeight: "700" },
  subtitle: { fontSize: 13, lineHeight: 18 },
  periodRow: { gap: 8, paddingRight: 8 },
  periodChip: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  statsGrid: { gap: 12 },
  statsGridWide: { flexDirection: "row", flexWrap: "wrap" },
  stat: { flexGrow: 1, minWidth: 150, flexBasis: "47%" },
  card: { padding: 16, gap: 12, borderRadius: 16 },
  cardTitle: { fontSize: 16, fontWeight: "700" },
  monthRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  monthLabel: { width: 36, fontSize: 12, fontWeight: "700" },
  monthBars: { flex: 1, gap: 4 },
  bar: { height: 8, borderRadius: 99, minWidth: 4 },
  monthValues: { width: 78, alignItems: "flex-end" },
  legend: { flexDirection: "row", gap: 16 },
  catRow: { flexDirection: "row", gap: 10, alignItems: "flex-start" },
  catCopy: { flex: 1, gap: 4 },
  catHead: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 8,
  },
  insight: {
    borderWidth: 1,
    borderLeftWidth: 4,
    borderRadius: 12,
    padding: 12,
    gap: 4,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 4,
  },
});
