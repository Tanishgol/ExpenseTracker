import { ThemedText } from "@/components/common/themed-text";
import { AppCard } from "@/components/ui/AppCard";
import { CategoryIcon } from "@/components/ui/CategoryIcon";
import { ProgressBar } from "@/components/ui/ProgressBar";
import {
  AppSpacing,
  BottomTabInset,
  getBudgetColor,
  getCategoryColor,
} from "@/constants/theme";
import { useAppColors } from "@/hooks/theme-preference";
import { useTabScroll } from "@/hooks/tab-scroll";
import { useCurrency } from "@/hooks/use-currency";
import { useMonthlyBudget } from "@/store/budget";
import { useDisplayAmount } from "@/store/profile";
import { useTransactions } from "@/store/transactions";
import {
  currentMonthKey,
  daysBetweenInclusive,
  formatDisplayDate,
  shiftMonthKey,
  todayISO,
} from "@/utils/dates";
import {
  REPORT_PERIODS,
  buildInsights,
  groupByCategory,
  inRange,
  percentChange,
  periodRange,
  previousRange,
  splitIncome,
  summarize,
  type ReportPeriodId,
} from "@/utils/report";
import { memo, useCallback, useMemo, useRef, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  type ScrollViewInstance,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Circle } from "react-native-svg";

type Tab = "spending" | "income" | "trends" | "insights";

const TABS: { key: Tab; label: string }[] = [
  { key: "spending", label: "Spending" },
  { key: "income", label: "Income" },
  { key: "trends", label: "Trends" },
  { key: "insights", label: "Insights" },
];

const TOP_N = 5;
const TREND_MONTHS = 6;
const TREND_BAR_HEIGHT = 140;

type Slice = {
  id: string;
  name: string;
  amount: number;
  share: number;
  color: string;
};

const MONTH_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

function shortMonth(monthKey: string): string {
  const month = Number(monthKey.slice(5, 7));
  return MONTH_SHORT[month - 1] ?? monthKey;
}

function dayCount(
  range: { start: string; end: string } | null,
  dates: string[],
): number {
  if (range) return daysBetweenInclusive(range.start, range.end);
  if (dates.length === 0) return 1;
  const earliest = dates.reduce((min, date) => (date < min ? date : min));
  return daysBetweenInclusive(earliest, todayISO());
}

export default function ReportScreen() {
  const colors = useAppColors();
  const formatINR = useCurrency().format;
  const displayAmount = useDisplayAmount();
  const { transactions } = useTransactions();
  const thisMonth = useMonthlyBudget();
  const [period, setPeriod] = useState<ReportPeriodId>("this_month");
  const [tab, setTab] = useState<Tab>("spending");
  const [trendIndex, setTrendIndex] = useState(TREND_MONTHS - 1);

  const money = useCallback(
    (value: number) => displayAmount(value, formatINR),
    [displayAmount, formatINR],
  );

  const range = useMemo(() => periodRange(period), [period]);
  const prior = useMemo(() => (range ? previousRange(range) : null), [range]);

  const currentTx = useMemo(
    () => transactions.filter((tx) => inRange(tx.date, range)),
    [transactions, range],
  );
  const priorTx = useMemo(
    () => (prior ? transactions.filter((tx) => inRange(tx.date, prior)) : []),
    [transactions, prior],
  );

  const current = useMemo(() => summarize(currentTx), [currentTx]);
  const incomeSplit = useMemo(() => splitIncome(currentTx), [currentTx]);
  const previous = useMemo(() => summarize(priorTx), [priorTx]);
  const expenseCats = useMemo(
    () => groupByCategory(currentTx, "expense"),
    [currentTx],
  );
  const incomeCats = useMemo(
    () => groupByCategory(currentTx, "income"),
    [currentTx],
  );
  const priorExpenseCats = useMemo(
    () => groupByCategory(priorTx, "expense"),
    [priorTx],
  );

  const dailySpend = useMemo(() => {
    const days = dayCount(
      range,
      currentTx.map((tx) => tx.date),
    );
    return current.expenses / days;
  }, [current.expenses, currentTx, range]);

  const recurringSpend = useMemo(
    () =>
      currentTx
        .filter((tx) => tx.type === "expense" && tx.recurringId && !tx.transferId)
        .reduce((sum, tx) => sum + tx.amount, 0),
    [currentTx],
  );

  const recurringShare =
    current.expenses > 0 ? (recurringSpend / current.expenses) * 100 : 0;

  const topExpenses = useMemo(
    () =>
      currentTx
        .filter((tx) => tx.type === "expense" && !tx.transferId)
        .sort((a, b) => b.amount - a.amount)
        .slice(0, 5),
    [currentTx],
  );

  const budget = thisMonth.monthlyBudget;
  const showBudget = period === "this_month" && budget > 0;
  const budgetUsed = showBudget ? (thisMonth.spent / budget) * 100 : 0;
  const periodLabel =
    REPORT_PERIODS.find((item) => item.id === period)?.label ?? "This period";

  const insights = useMemo(
    () =>
      buildInsights({
        periodLabel,
        priorLabel: prior
          ? `${formatDisplayDate(prior.start)} – ${formatDisplayDate(prior.end)}`
          : null,
        current,
        previous: prior ? previous : null,
        currentCategories: expenseCats,
        previousCategories: priorExpenseCats,
        recurringExpense: recurringSpend,
        budgetLimit: showBudget ? budget : 0,
        budgetSpent: showBudget ? thisMonth.spent : null,
        format: money,
      }),
    [
      budget,
      current,
      expenseCats,
      money,
      periodLabel,
      previous,
      prior,
      priorExpenseCats,
      recurringSpend,
      showBudget,
      thisMonth.spent,
    ],
  );

  // Spending slices: top 5 categories plus "Other".
  const slices = useMemo<Slice[]>(() => {
    const spendTop = expenseCats.slice(0, TOP_N);
    const spendOther = expenseCats
      .slice(TOP_N)
      .reduce((sum, c) => sum + c.amount, 0);

    return [
      ...spendTop.map((c) => ({
        id: c.name,
        name: c.name,
        amount: c.amount,
        color: getCategoryColor(c.name, colors),
      })),
      ...(spendOther > 0
        ? [
            {
              id: "remainder",
              name: "Other",
              amount: spendOther,
              color: colors.muted,
            },
          ]
        : []),
    ].map((s) => ({
      ...s,
      share: current.expenses > 0 ? s.amount / current.expenses : 0,
    }));
  }, [colors, current.expenses, expenseCats]);

  // Trends: last 6 calendar months, independent of the selected period.
  const trendData = useMemo(() => {
    const items = Array.from({ length: TREND_MONTHS }, (_, i) => {
      const key = shiftMonthKey(currentMonthKey(), i - (TREND_MONTHS - 1));
      const month = summarize(
        transactions.filter((tx) => tx.date.startsWith(key)),
      );
      return {
        key,
        label: shortMonth(key),
        income: month.income,
        expense: month.expenses,
      };
    });
    const max = Math.max(1, ...items.flatMap((m) => [m.income, m.expense]));
    const earlier = items.slice(0, -1);
    const avg =
      earlier.reduce((sum, m) => sum + m.expense, 0) /
      Math.max(earlier.length, 1);
    return { items, max, avg };
  }, [transactions]);

  const trendPick =
    trendData.items[Math.min(trendIndex, trendData.items.length - 1)];
  const incomeChange = percentChange(current.income, previous.income);
  const expenseChange = percentChange(current.expenses, previous.expenses);

  const scrollRef = useRef<ScrollViewInstance>(null);
  const tabScroll = useTabScroll("report", () => {
    scrollRef.current?.scrollTo({ y: 0, animated: true });
  });

  return (
    <View style={[styles.page, { backgroundColor: colors.bgApp }]}>
      <SafeAreaView edges={["left", "right"]} style={styles.safeArea}>
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          onScroll={tabScroll.onScroll}
          scrollEventThrottle={tabScroll.scrollEventThrottle}
        >
          <ThemedText style={[styles.title, { color: colors.text }]}>
            Reports
          </ThemedText>

          {/* Horizontal Period Chips */}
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
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => setPeriod(item.id)}
                  style={({ pressed }) => [
                    styles.periodChip,
                    {
                      backgroundColor: selected ? colors.green : colors.bgInner,
                      borderColor: selected ? colors.green : colors.grid,
                      opacity: pressed ? 0.78 : 1,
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
          <ThemedText style={[styles.meta, { color: colors.muted }]}>
            {range
              ? `${formatDisplayDate(range.start)} – ${formatDisplayDate(range.end)}`
              : "Every stored transaction"}
          </ThemedText>

          {/* Summary Hero Card */}
          <AppCard style={styles.hero}>
            <View style={styles.heroCopy}>
              <ThemedText style={[styles.caption, { color: colors.muted }]}>
                {current.net < 0 ? "Overspent" : "Saved"}
              </ThemedText>
              <ThemedText
                style={[
                  styles.heroValue,
                  { color: current.net < 0 ? colors.red : colors.green },
                ]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.7}
              >
                {money(Math.abs(current.net))}
              </ThemedText>
              <ThemedText style={[styles.meta, { color: colors.muted }]}>
                {current.income > 0 && current.net >= 0
                  ? `${Math.round(current.savingsRate)}% of income kept · `
                  : ""}
                {money(Math.round(dailySpend))} per day · {current.count}{" "}
                {current.count === 1 ? "transaction" : "transactions"}
              </ThemedText>
            </View>

            <View style={[styles.divider, { backgroundColor: colors.grid }]} />

            <View style={styles.splitRow}>
              <View
                accessible
                accessibilityLabel={`Income ${money(current.income)}`}
                style={styles.splitCell}
              >
                <ThemedText style={[styles.caption, { color: colors.muted }]}>
                  Income
                </ThemedText>
                <ThemedText
                  style={[styles.splitValue, { color: colors.green }]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.75}
                >
                  {money(current.income)}
                </ThemedText>
                {range ? <Delta value={incomeChange} goodWhenUp /> : null}
              </View>
              <View
                accessible
                accessibilityLabel={`Expenses ${money(current.expenses)}`}
                style={styles.splitCell}
              >
                <ThemedText style={[styles.caption, { color: colors.muted }]}>
                  Expenses
                </ThemedText>
                <ThemedText
                  style={[styles.splitValue, { color: colors.orange }]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.75}
                >
                  {money(current.expenses)}
                </ThemedText>
                {range ? (
                  <Delta value={expenseChange} goodWhenUp={false} />
                ) : null}
              </View>
            </View>
            {range ? (
              <ThemedText style={[styles.meta, { color: colors.muted }]}>
                Changes compare with the previous period.
              </ThemedText>
            ) : null}

            {showBudget ? (
              <>
                <View
                  style={[styles.divider, { backgroundColor: colors.grid }]}
                />
                <View style={styles.budgetHead}>
                  <ThemedText style={[styles.caption, { color: colors.muted }]}>
                    Budget this month
                  </ThemedText>
                  <ThemedText
                    style={[
                      styles.meta,
                      {
                        color:
                          thisMonth.remaining < 0 ? colors.red : colors.muted,
                        fontWeight: "700",
                      },
                    ]}
                  >
                    {Math.round(budgetUsed)}% used ·{" "}
                    {thisMonth.remaining < 0
                      ? `${money(Math.abs(thisMonth.remaining))} over`
                      : `${money(thisMonth.remaining)} left`}
                  </ThemedText>
                </View>
                <View
                  accessible
                  accessibilityRole="progressbar"
                  accessibilityLabel="Monthly budget"
                  accessibilityValue={{
                    min: 0,
                    max: 100,
                    now: Math.min(100, Math.round(budgetUsed)),
                  }}
                >
                  <ProgressBar
                    percentage={budgetUsed}
                    color={getBudgetColor(budgetUsed)}
                    height={8}
                  />
                </View>
              </>
            ) : null}
          </AppCard>

          {/* Segmented Control */}
          <View
            style={[
              styles.segment,
              { backgroundColor: colors.bgInner, borderColor: colors.grid },
            ]}
          >
            {TABS.map(({ key, label }) => {
              const active = tab === key;
              return (
                <Pressable
                  key={key}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  onPress={() => setTab(key)}
                  style={({ pressed }) => [
                    styles.segmentItem,
                    active && { backgroundColor: colors.incomeTint },
                    !active && pressed && { opacity: 0.7 },
                  ]}
                >
                  <ThemedText
                    style={[
                      styles.segmentText,
                      { color: active ? colors.green : colors.muted },
                    ]}
                    numberOfLines={1}
                  >
                    {label}
                  </ThemedText>
                </Pressable>
              );
            })}
          </View>

          {/* ---------------- Spending ---------------- */}
          {tab === "spending" ? (
            slices.length === 0 ? (
              <Empty text="No expenses recorded in this period." />
            ) : (
              <>
                <AppCard style={styles.donutCard}>
                  <View style={styles.donutCopy}>
                    <ThemedText
                      style={[styles.caption, { color: colors.muted }]}
                    >
                      Top category
                    </ThemedText>
                    <ThemedText
                      style={[styles.donutName, { color: colors.text }]}
                      numberOfLines={1}
                    >
                      {slices[0].name}
                    </ThemedText>
                    <ThemedText style={[styles.meta, { color: colors.muted }]}>
                      {Math.round(slices[0].share * 100)}% of spending ·{" "}
                      {expenseCats.length}{" "}
                      {expenseCats.length === 1 ? "category" : "categories"}
                    </ThemedText>
                  </View>
                  <Donut
                    slices={slices}
                    centerLabel={`${Math.round(slices[0].share * 100)}%`}
                  />
                </AppCard>

                <AppCard style={styles.listCard}>
                  {slices.map((s, index) => (
                    <View
                      key={s.id}
                      accessible
                      accessibilityLabel={`${s.name}, ${money(s.amount)}, ${Math.round(s.share * 100)} percent of spending`}
                      style={[
                        styles.listRow,
                        index < slices.length - 1 && {
                          borderBottomWidth: StyleSheet.hairlineWidth,
                          borderBottomColor: colors.grid,
                        },
                      ]}
                    >
                      <View
                        style={[styles.dot, { backgroundColor: s.color }]}
                      />
                      {s.name !== "Other" ? (
                        <CategoryIcon
                          category={s.name}
                          size={12}
                          boxSize={26}
                        />
                      ) : null}
                      <ThemedText
                        style={[styles.rowName, { color: colors.text }]}
                        numberOfLines={1}
                      >
                        {s.name}
                      </ThemedText>
                      <ThemedText
                        style={[styles.rowAmount, { color: colors.text }]}
                      >
                        {money(s.amount)}
                      </ThemedText>
                      <ThemedText
                        style={[styles.rowShare, { color: colors.muted }]}
                      >
                        {Math.round(s.share * 100)}%
                      </ThemedText>
                    </View>
                  ))}
                </AppCard>

                {topExpenses.length > 0 ? (
                  <AppCard style={styles.listCard}>
                    <ThemedText
                      style={[styles.heading, { color: colors.text }]}
                    >
                      Largest expenses
                    </ThemedText>
                    {topExpenses.map((tx, index) => (
                      <View
                        key={tx.id}
                        accessible
                        accessibilityLabel={`${tx.title}, ${money(tx.amount)}, ${tx.category}`}
                        style={[
                          styles.listRow,
                          index < topExpenses.length - 1 && {
                            borderBottomWidth: StyleSheet.hairlineWidth,
                            borderBottomColor: colors.grid,
                          },
                        ]}
                      >
                        <View style={styles.topCopy}>
                          <ThemedText
                            style={{ color: colors.text, fontWeight: "700" }}
                            numberOfLines={1}
                          >
                            {tx.title}
                          </ThemedText>
                          <ThemedText
                            style={[styles.meta, { color: colors.muted }]}
                            numberOfLines={1}
                          >
                            {tx.category} · {formatDisplayDate(tx.date)}
                          </ThemedText>
                        </View>
                        <ThemedText
                          style={{ color: colors.red, fontWeight: "700" }}
                        >
                          -{money(tx.amount)}
                        </ThemedText>
                      </View>
                    ))}
                  </AppCard>
                ) : null}
              </>
            )
          ) : null}

          {/* ---------------- Income ---------------- */}
          {tab === "income" ? (
            incomeCats.length === 0 ? (
              <Empty text="No income recorded in this period." />
            ) : (
              <>
              <ThemedText style={{ color: colors.muted }}>
                Earned {money(incomeSplit.earned)} · Other incoming {money(incomeSplit.other)}
              </ThemedText>
              <AppCard style={styles.listCard}>
                {incomeCats.map((item, index) => {
                  const share =
                    current.income > 0
                      ? (item.amount / current.income) * 100
                      : 0;
                  return (
                    <View
                      key={item.name}
                      accessible
                      accessibilityLabel={`${item.name}, ${money(item.amount)}, ${Math.round(share)} percent of income`}
                      style={[
                        styles.barRow,
                        index < incomeCats.length - 1 && {
                          borderBottomWidth: StyleSheet.hairlineWidth,
                          borderBottomColor: colors.grid,
                        },
                      ]}
                    >
                      <View style={styles.barRowTop}>
                        <CategoryIcon
                          category={item.name}
                          size={12}
                          boxSize={26}
                        />
                        <ThemedText
                          style={[styles.rowName, { color: colors.text }]}
                          numberOfLines={1}
                        >
                          {item.name}
                        </ThemedText>
                        <ThemedText
                          style={[styles.rowAmount, { color: colors.green }]}
                        >
                          {money(item.amount)}
                        </ThemedText>
                        <ThemedText
                          style={[styles.rowShare, { color: colors.muted }]}
                        >
                          {Math.round(share)}%
                        </ThemedText>
                      </View>
                      <ProgressBar
                        percentage={share}
                        color={colors.green}
                        height={6}
                      />
                    </View>
                  );
                })}
              </AppCard>
              </>
            )
          ) : null}

          {/* ---------------- Trends ---------------- */}
          {tab === "trends" ? (
            <>
              <AppCard style={styles.trendCard}>
                <View style={styles.trendHeader}>
                  <ThemedText style={[styles.heading, { color: colors.text }]}>
                    Last {TREND_MONTHS} months
                  </ThemedText>
                  <View style={styles.legendInline}>
                    <View style={styles.legendItem}>
                      <View
                        style={[styles.dot, { backgroundColor: colors.green }]}
                      />
                      <ThemedText
                        style={[styles.meta, { color: colors.muted }]}
                      >
                        Income
                      </ThemedText>
                    </View>
                    <View style={styles.legendItem}>
                      <View
                        style={[styles.dot, { backgroundColor: colors.orange }]}
                      />
                      <ThemedText
                        style={[styles.meta, { color: colors.muted }]}
                      >
                        Expenses
                      </ThemedText>
                    </View>
                  </View>
                </View>

                <View style={styles.trendReadout}>
                  <ThemedText
                    style={[styles.readoutMonth, { color: colors.text }]}
                  >
                    {trendPick.label}
                  </ThemedText>
                  <ThemedText style={[styles.meta, { color: colors.green }]}>
                    Income {money(trendPick.income)}
                  </ThemedText>
                  <ThemedText style={[styles.meta, { color: colors.orange }]}>
                    Expenses {money(trendPick.expense)}
                  </ThemedText>
                </View>

                <View style={styles.trendChart}>
                  {trendData.items.map((m, i) => {
                    const picked = i === trendIndex;
                    return (
                      <Pressable
                        key={m.key}
                        accessibilityRole="button"
                        accessibilityState={{ selected: picked }}
                        accessibilityLabel={`${m.label}, income ${money(m.income)}, expenses ${money(m.expense)}`}
                        onPress={() => setTrendIndex(i)}
                        style={({ pressed }) => [
                          styles.trendCol,
                          picked && { backgroundColor: colors.bgInner },
                          !picked && pressed && { opacity: 0.72 },
                        ]}
                      >
                        <View style={styles.trendBars}>
                          <View
                            style={[
                              styles.trendBar,
                              {
                                height: Math.max(
                                  m.income > 0 ? 3 : 0,
                                  (m.income / trendData.max) * TREND_BAR_HEIGHT,
                                ),
                                backgroundColor: colors.green,
                              },
                            ]}
                          />
                          <View
                            style={[
                              styles.trendBar,
                              {
                                height: Math.max(
                                  m.expense > 0 ? 3 : 0,
                                  (m.expense / trendData.max) *
                                    TREND_BAR_HEIGHT,
                                ),
                                backgroundColor: colors.orange,
                              },
                            ]}
                          />
                        </View>
                        <ThemedText
                          style={[
                            styles.trendLabel,
                            {
                              color: picked ? colors.text : colors.muted,
                              fontWeight: picked ? "700" : "500",
                            },
                          ]}
                        >
                          {m.label}
                        </ThemedText>
                      </Pressable>
                    );
                  })}
                </View>
              </AppCard>

              <AppCard style={styles.statCard}>
                <View style={styles.splitCell}>
                  <ThemedText style={[styles.caption, { color: colors.muted }]}>
                    Avg. monthly spend
                  </ThemedText>
                  <ThemedText
                    style={[styles.splitValue, { color: colors.text }]}
                  >
                    {money(Math.round(trendData.avg))}
                  </ThemedText>
                </View>
                <View style={styles.splitCell}>
                  <ThemedText style={[styles.caption, { color: colors.muted }]}>
                    This month vs avg.
                  </ThemedText>
                  <Delta
                    value={percentChange(
                      trendData.items[trendData.items.length - 1].expense,
                      trendData.avg,
                    )}
                    goodWhenUp={false}
                  />
                </View>
              </AppCard>
            </>
          ) : null}

          {/* ---------------- Insights ---------------- */}
          {tab === "insights" ? (
            <>
              {recurringSpend > 0 ? (
                <AppCard style={styles.statCard}>
                  <View style={styles.splitCell}>
                    <ThemedText
                      style={[styles.caption, { color: colors.muted }]}
                    >
                      Recurring expenses
                    </ThemedText>
                    <ThemedText
                      style={[styles.splitValue, { color: colors.text }]}
                    >
                      {money(recurringSpend)}
                    </ThemedText>
                  </View>
                  <View style={styles.splitCell}>
                    <ThemedText
                      style={[styles.caption, { color: colors.muted }]}
                    >
                      Share of spending
                    </ThemedText>
                    <ThemedText
                      style={[styles.splitValue, { color: colors.text }]}
                    >
                      {Math.round(recurringShare)}%
                    </ThemedText>
                  </View>
                </AppCard>
              ) : null}

              {insights.length === 0 ? (
                <Empty text="No insights for this period yet." />
              ) : (
                insights.map((item) => {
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
                      accessible
                      accessibilityLabel={`${item.title}. ${item.detail}`}
                      style={[
                        styles.insight,
                        {
                          backgroundColor: tint,
                          borderColor: colors.grid,
                          borderLeftColor: tone,
                        },
                      ]}
                    >
                      <ThemedText
                        style={{ color: colors.text, fontWeight: "700" }}
                      >
                        {item.title}
                      </ThemedText>
                      <ThemedText style={{ color: colors.muted }}>
                        {item.detail}
                      </ThemedText>
                    </View>
                  );
                })
              )}
            </>
          ) : null}
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const Delta = memo(function Delta({
  value,
  goodWhenUp,
}: {
  value: number | null;
  goodWhenUp: boolean;
}) {
  const colors = useAppColors();
  if (value == null) {
    return (
      <ThemedText style={[styles.meta, { color: colors.muted }]}>
        No prior data
      </ThemedText>
    );
  }
  const rounded = Math.round(value);
  if (rounded === 0) {
    return (
      <ThemedText style={[styles.meta, { color: colors.muted }]}>
        No change
      </ThemedText>
    );
  }
  const up = value > 0;
  const good = up === goodWhenUp;
  return (
    <ThemedText
      style={[
        styles.meta,
        { color: good ? colors.green : colors.red, fontWeight: "700" },
      ]}
    >
      {up ? "▲" : "▼"} {Math.abs(rounded)}%
    </ThemedText>
  );
});

const Donut = memo(function Donut({
  slices,
  size = 108,
  stroke = 16,
  centerLabel,
}: {
  slices: Slice[];
  size?: number;
  stroke?: number;
  centerLabel?: string;
}) {
  const colors = useAppColors();
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const gap = slices.length > 1 ? 2 : 0;
  const offsets = slices.map(
    (_, i) => slices.slice(0, i).reduce((sum, s) => sum + s.share, 0) * c,
  );
  return (
    <View
      accessible
      accessibilityLabel="Spending by category chart"
      style={[styles.donutWrap, { width: size, height: size }]}
    >
      <Svg width={size} height={size}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={colors.grid}
          strokeWidth={stroke}
          fill="none"
        />
        {slices.map((s, i) => {
          const dash = Math.max(0, s.share * c - gap);
          return (
            <Circle
              key={s.id}
              cx={size / 2}
              cy={size / 2}
              r={r}
              stroke={s.color}
              strokeWidth={stroke}
              fill="none"
              strokeDasharray={`${dash} ${c - dash}`}
              strokeDashoffset={-offsets[i]}
              rotation={-90}
              origin={`${size / 2}, ${size / 2}`}
            />
          );
        })}
      </Svg>
      {centerLabel ? (
        <View style={styles.donutCenter} pointerEvents="none">
          <ThemedText style={[styles.donutCenterText, { color: colors.text }]}>
            {centerLabel}
          </ThemedText>
        </View>
      ) : null}
    </View>
  );
});

const Empty = memo(function Empty({ text }: { text: string }) {
  const colors = useAppColors();
  return (
    <AppCard style={styles.emptyCard}>
      <ThemedText style={{ color: colors.muted, textAlign: "center" }}>
        {text}
      </ThemedText>
    </AppCard>
  );
});

const styles = StyleSheet.create({
  page: { flex: 1 },
  safeArea: { flex: 1 },
  content: {
    paddingHorizontal: AppSpacing.s4,
    paddingTop: AppSpacing.s3,
    paddingBottom: BottomTabInset + AppSpacing.s3,
    gap: 12,
    maxWidth: 720,
    width: "100%",
    alignSelf: "center",
  },
  title: { fontSize: 24, fontWeight: "700" },

  periodRow: { gap: 8, paddingVertical: 2 },
  periodChip: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
    minHeight: 38,
    justifyContent: "center",
  },

  hero: { padding: 16, gap: 10, borderRadius: 16 },
  heroCopy: { gap: 2 },
  heroValue: { fontSize: 30, lineHeight: 36, fontWeight: "800" },
  caption: { fontSize: 12, fontWeight: "600" },
  meta: { fontSize: 12, lineHeight: 16 },
  divider: { height: StyleSheet.hairlineWidth },
  splitRow: { flexDirection: "row", gap: 12 },
  splitCell: { flex: 1, minWidth: 0, gap: 2 },
  splitValue: { fontSize: 16, fontWeight: "700" },
  budgetHead: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },

  segment: {
    flexDirection: "row",
    borderWidth: 1,
    borderRadius: 12,
    padding: 3,
    gap: 2,
  },
  segmentItem: {
    flex: 1,
    minHeight: 38,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
  },
  segmentText: { fontSize: 13, fontWeight: "700" },

  donutCard: {
    padding: 16,
    borderRadius: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  donutWrap: {
    position: "relative",
    alignItems: "center",
    justifyContent: "center",
  },
  donutCenter: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
    justifyContent: "center",
  },
  donutCenterText: {
    fontSize: 16,
    fontWeight: "800",
  },
  donutCopy: { flex: 1, minWidth: 0, gap: 3 },
  donutName: { fontSize: 20, lineHeight: 26, fontWeight: "800" },

  heading: { fontSize: 16, fontWeight: "700", paddingTop: 10 },
  listCard: { paddingVertical: 4, paddingHorizontal: 14, borderRadius: 16 },
  listRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 48,
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
  rowName: { flex: 1, minWidth: 0, fontSize: 14, fontWeight: "600" },
  rowAmount: { fontSize: 14, fontWeight: "700" },
  rowShare: { width: 38, textAlign: "right", fontSize: 12 },
  topCopy: { flex: 1, minWidth: 0 },

  barRow: { paddingVertical: 12, gap: 8 },
  barRowTop: { flexDirection: "row", alignItems: "center", gap: 8 },

  trendCard: { padding: 14, borderRadius: 16, gap: 12 },
  trendHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  legendInline: { flexDirection: "row", gap: 12 },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 5 },
  trendReadout: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    columnGap: 12,
    rowGap: 2,
  },
  readoutMonth: { fontSize: 13, fontWeight: "700" },
  trendChart: { flexDirection: "row", gap: 4 },
  trendCol: {
    flex: 1,
    alignItems: "center",
    justifyContent: "flex-end",
    borderRadius: 10,
    paddingTop: 8,
    paddingBottom: 6,
    gap: 6,
  },
  trendBars: {
    height: TREND_BAR_HEIGHT,
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 3,
  },
  trendBar: { width: 10, borderRadius: 4 },
  trendLabel: { fontSize: 12 },

  statCard: { padding: 14, borderRadius: 16, flexDirection: "row", gap: 12 },

  insight: {
    borderWidth: 1,
    borderLeftWidth: 4,
    borderRadius: 12,
    padding: 12,
    gap: 4,
  },

  emptyCard: { padding: 24, borderRadius: 16 },
});
