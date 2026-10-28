import { ThemedText } from "@/components/themed-text";
import { AppCard } from "@/components/ui/AppCard";
import { CategoryIcon } from "@/components/ui/CategoryIcon";
import { MonthlyBalanceChart } from "@/components/ui/MonthlyBalanceChart";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { StatCard } from "@/components/ui/StatCard";
import {
  TransactionRow,
  type TransactionItem,
} from "@/components/ui/TransactionRow";
import {
  AppSpacing,
  BottomTabInset,
  formatINR,
  getBudgetColor,
} from "@/constants/theme";
import { useAppColors } from "@/hooks/theme-preference";
import { router, type Href } from "expo-router";
import { useState } from "react";
import {
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Circle, Path } from "react-native-svg";

const USER_NAME = "Tanish Shailendrabhai Gol";

const BUDGET_CATEGORIES = [
  { name: "Food", spent: 1000, limit: 6000 },
  { name: "Housing", spent: 16000, limit: 18000 },
  { name: "Transportation", spent: 2200, limit: 5000 },
];

const RECENT_TRANSACTIONS: TransactionItem[] = [
  {
    name: "Lunch at Spice Garden",
    category: "Food",
    amount: -850,
    date: "Feb 11, 2026",
    description: "Team lunch with colleagues",
  },
  {
    name: "Groceries - BigBasket",
    category: "Food",
    amount: -2450,
    date: "Feb 05, 2026",
    description: "Weekly household grocery shopping",
  },
  {
    name: "Monthly Salary - TechCorp Pvt Ltd",
    category: "Income",
    amount: 150000,
    date: "Feb 01, 2026",
    description: "February 2026 salary credit",
  },
  {
    name: "Electricity Bill - BESCOM",
    category: "Utilities",
    amount: -3200,
    date: "Feb 08, 2026",
    description: "January electricity bill payment",
  },
  {
    name: "Freelance Project Payment",
    category: "Income",
    amount: 25000,
    date: "Feb 10, 2026",
    description: "Website design project milestone payment",
  },
];

function useOnAccent() {
  return useAppColors().onAccent;
}

function RupeeIcon() {
  const color = useOnAccent();
  return (
    <ThemedText style={{ color, fontWeight: "800", fontSize: 16 }}>
      ₹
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
  const isTablet = pageWidth >= 640;
  const isWide = pageWidth >= 960;
  const colors = useAppColors();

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
              {USER_NAME}
            </ThemedText>
            <ThemedText
              style={[styles.welcomeSubtitle, { color: colors.muted }]}
            >
              Your personal dashboard for quick access to all features
            </ThemedText>
          </View>

          <View style={styles.statsGrid}>
            <View style={isTablet ? styles.statsRow : styles.statsStack}>
              <StatCard
                label="Total Balance"
                value={formatINR(120000)}
                trend="+12% from last month"
                positive
                icon={<RupeeIcon />}
                iconColor={colors.purple}
                style={isTablet ? styles.statInRow : undefined}
              />
              <StatCard
                label="Income"
                value={formatINR(150000)}
                trend="+8% from last month"
                positive
                icon={<ArrowUpIcon />}
                iconColor={colors.green}
                style={isTablet ? styles.statInRow : undefined}
              />
              {isWide ? (
                <>
                  <StatCard
                    label="Expenses"
                    value={formatINR(45000)}
                    trend="-5% from last month"
                    icon={<ArrowDownIcon />}
                    iconColor={colors.red}
                    style={styles.statInRow}
                  />
                  <StatCard
                    label="Savings Rate"
                    value="80%"
                    trend="+10% from last month"
                    positive
                    icon={<TrendIcon />}
                    iconColor={colors.blue}
                    style={styles.statInRow}
                  />
                </>
              ) : null}
            </View>
            {isWide ? null : (
              <View style={isTablet ? styles.statsRow : styles.statsStack}>
                <StatCard
                  label="Expenses"
                  value={formatINR(45000)}
                  trend="-5% from last month"
                  icon={<ArrowDownIcon />}
                  iconColor={colors.red}
                  style={isTablet ? styles.statInRow : undefined}
                />
                <StatCard
                  label="Savings Rate"
                  value="80%"
                  trend="+10% from last month"
                  positive
                  icon={<TrendIcon />}
                  iconColor={colors.blue}
                  style={isTablet ? styles.statInRow : undefined}
                />
              </View>
            )}
          </View>

          <View style={[styles.middleRow, isWide && styles.middleRowWide]}>
            <AppCard style={[styles.sectionCard, isWide && styles.chartCard]}>
              <ThemedText style={[styles.cardTitle, { color: colors.text }]}>
                Monthly Balance
              </ThemedText>
              <MonthlyBalanceChart />
            </AppCard>

            <AppCard style={[styles.sectionCard, isWide && styles.budgetCard]}>
              <ThemedText style={[styles.cardTitle, { color: colors.text }]}>
                Budget Summary
              </ThemedText>
              <View style={styles.categoriesList}>
                {BUDGET_CATEGORIES.map((cat) => {
                  const percentage =
                    cat.limit > 0 ? (cat.spent / cat.limit) * 100 : 0;
                  const color = getBudgetColor(percentage);
                  return (
                    <View
                      key={cat.name}
                      style={[
                        styles.categoryItem,
                        {
                          backgroundColor: colors.bgInner,
                          borderColor: colors.grid,
                        },
                      ]}
                    >
                      <View style={styles.categoryRow}>
                        <View style={styles.categoryLabel}>
                          <CategoryIcon
                            category={cat.name}
                            size={16}
                            boxSize={32}
                          />
                          <ThemedText
                            style={[styles.categoryName, { color: colors.text }]}
                          >
                            {cat.name}
                          </ThemedText>
                        </View>
                        <ThemedText style={[styles.categoryAmount, { color }]}>
                          {formatINR(cat.spent)} / {formatINR(cat.limit)}
                        </ThemedText>
                      </View>
                      <ProgressBar
                        percentage={percentage}
                        color={color}
                        height={7}
                      />
                    </View>
                  );
                })}
              </View>
              <TouchableOpacity
                style={styles.linkButton}
                onPress={() => router.push("/budget" as Href)}
              >
                <ThemedText style={[styles.linkText, { color: colors.green }]}>
                  View All Categories
                </ThemedText>
              </TouchableOpacity>
            </AppCard>
          </View>

          <AppCard style={styles.sectionCard}>
            <View style={styles.sectionHeader}>
              <ThemedText style={[styles.cardTitle, { color: colors.text }]}>
                Recent Transactions
              </ThemedText>
              <TouchableOpacity onPress={() => router.push("/transaction" as Href)}>
                <ThemedText style={[styles.linkText, { color: colors.green }]}>
                  View All
                </ThemedText>
              </TouchableOpacity>
            </View>

            {isWide ? (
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
                {RECENT_TRANSACTIONS.map((tx) => {
                  const isIncome = tx.amount > 0;
                  return (
                    <View
                      key={`${tx.name}-${tx.date}`}
                      style={[
                        styles.tableRow,
                        { borderBottomColor: colors.grid },
                        isIncome && { backgroundColor: colors.incomeTint },
                      ]}
                    >
                      <View style={[styles.colTitle, styles.tableTitleCell]}>
                        <CategoryIcon
                          category={tx.category}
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
                            color: isIncome ? colors.green : colors.red,
                          },
                        ]}
                      >
                        {isIncome ? "+" : "-"}
                        {formatINR(tx.amount)}
                      </ThemedText>
                    </View>
                  );
                })}
              </View>
            ) : (
              <View style={styles.transactionList}>
                {RECENT_TRANSACTIONS.map((tx) => (
                  <TransactionRow
                    key={`${tx.name}-${tx.date}`}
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
  statsStack: { gap: 12 },
  statsRow: { flexDirection: "row", alignItems: "stretch", gap: 12 },
  statInRow: { flex: 1 },
  middleRow: { gap: 16 },
  middleRowWide: { flexDirection: "row", alignItems: "stretch" },
  sectionCard: { padding: 18, gap: 14, borderRadius: 16 },
  chartCard: { flex: 1.7, minWidth: 0 },
  budgetCard: { flex: 1, minWidth: 0 },
  cardTitle: { fontSize: 16, fontWeight: "700" },
  categoriesList: { gap: 10 },
  categoryItem: {
    borderRadius: 14,
    padding: 14,
    gap: 10,
    borderWidth: StyleSheet.hairlineWidth,
  },
  categoryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  categoryLabel: { flexDirection: "row", alignItems: "center", gap: 10, flex: 1 },
  categoryName: { fontSize: 14, fontWeight: "600" },
  categoryAmount: { fontSize: 13, fontWeight: "700" },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  linkButton: { alignSelf: "center", paddingTop: 4 },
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
