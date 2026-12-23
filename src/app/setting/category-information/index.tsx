import { ThemedText } from "@/components/common/themed-text";
import {
  KeyboardField,
  KeyboardScrollView,
} from "@/components/forms/keyboard-scroll";
import { AppCard } from "@/components/ui/AppCard";
import { CategoryIcon } from "@/components/ui/CategoryIcon";
import { ProgressBar } from "@/components/ui/ProgressBar";
import {
  EXPENSE_CATEGORY_GUIDE,
  type ExpenseCategoryGuide,
} from "@/constants/categories";
import {
  AppSpacing,
  BottomTabInset,
  colorWithAlpha,
  getCategoryColor,
} from "@/constants/theme";
import { useAppColors } from "@/hooks/theme-preference";
import { useCurrency } from "@/hooks/use-currency";
import { useDisplayAmount } from "@/store/profile";
import { useTransactions } from "@/store/transactions";
import { currentMonthKey } from "@/utils/dates";
import { router, type Href } from "expo-router";
import { memo, useCallback, useMemo, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Circle, Path } from "react-native-svg";

type Sort = "guide" | "used" | "spend";

const SORTS: { key: Sort; label: string }[] = [
  { key: "guide", label: "Guide order" },
  { key: "used", label: "Most used" },
  { key: "spend", label: "This month" },
];

const plural = (n: number, one: string, many = `${one}s`) =>
  `${n} ${n === 1 ? one : many}`;

function hitsFor(typical: readonly string[], q: string) {
  if (!q) return [];
  return typical.filter((item) => item.toLowerCase().includes(q));
}

export default function CategoryInformationScreen() {
  const colors = useAppColors();
  const formatINR = useCurrency().format;
  const displayAmount = useDisplayAmount();
  const { transactions } = useTransactions();
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<Sort>("guide");
  const [openName, setOpenName] = useState<string | null>(null);

  const money = useCallback(
    (value: number) => displayAmount(value, formatINR),
    [displayAmount, formatINR],
  );

  // Transaction counts are all-time; amounts are for the current month.
  const { counts, monthSpent, monthTotal, top, usedThisMonth } = useMemo(() => {
    const monthKey = currentMonthKey();
    const nextCounts: Record<string, number> = {};
    const nextMonthSpent: Record<string, number> = {};
    let total = 0;

    for (const tx of transactions) {
      if (tx.type !== "expense" || tx.transferId) continue;
      nextCounts[tx.category] = (nextCounts[tx.category] ?? 0) + 1;
      if (tx.date.startsWith(monthKey)) {
        nextMonthSpent[tx.category] =
          (nextMonthSpent[tx.category] ?? 0) + tx.amount;
        total += tx.amount;
      }
    }

    let leading: { name: string; spent: number } | null = null;
    let activeCount = 0;
    for (const guide of EXPENSE_CATEGORY_GUIDE) {
      const spent = nextMonthSpent[guide.name] ?? 0;
      if (spent > 0) activeCount += 1;
      if (spent > (leading?.spent ?? 0)) leading = { name: guide.name, spent };
    }

    return {
      counts: nextCounts,
      monthSpent: nextMonthSpent,
      monthTotal: total,
      top: leading,
      usedThisMonth: activeCount,
    };
  }, [transactions]);

  const q = query.trim().toLowerCase();

  const rows = useMemo(() => {
    const list = EXPENSE_CATEGORY_GUIDE.map((guide) => ({
      guide,
      count: counts[guide.name] ?? 0,
      spent: monthSpent[guide.name] ?? 0,
      hits: hitsFor(guide.typical, q),
    })).filter(
      (r) =>
        !q ||
        r.guide.name.toLowerCase().includes(q) ||
        r.guide.description.toLowerCase().includes(q) ||
        r.hits.length > 0,
    );

    if (sort === "used") list.sort((a, b) => b.count - a.count);
    if (sort === "spend") list.sort((a, b) => b.spent - a.spent);
    return list;
  }, [counts, monthSpent, q, sort]);

  const onSearch = useCallback((value: string) => {
    setQuery(value);
    const next = value.trim().toLowerCase();
    if (!next) return;
    // Open the first category that lists the searched expense.
    const first = EXPENSE_CATEGORY_GUIDE.find(
      (g) => hitsFor(g.typical, next).length > 0,
    );
    if (first) setOpenName(first.name);
  }, []);

  const clearSearch = useCallback(() => {
    setQuery("");
  }, []);

  const cycleSort = useCallback(() => {
    setSort((current) => {
      const index = SORTS.findIndex((s) => s.key === current);
      return SORTS[(index + 1) % SORTS.length].key;
    });
  }, []);

  const handleToggle = useCallback((name: string) => {
    setOpenName((current) => (current === name ? null : name));
  }, []);

  const openCategory = useCallback((category: string) => {
    router.push(
      `/transaction?category=${encodeURIComponent(category)}` as Href,
    );
  }, []);

  const sortLabel = SORTS.find((s) => s.key === sort)?.label;

  return (
    <View style={[styles.page, { backgroundColor: colors.bgApp }]}>
      <SafeAreaView edges={["left", "right"]} style={styles.safeArea}>
        <KeyboardScrollView
          style={styles.flex}
          padForKeyboard
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.heading}>
            <ThemedText style={[styles.title, { color: colors.text }]}>
              Expense Categories
            </ThemedText>
            <ThemedText style={[styles.subtitle, { color: colors.muted }]}>
              Find where each expense belongs
            </ThemedText>
          </View>

          {/* Summary */}
          <AppCard style={styles.hero}>
            <ThemedText style={[styles.caption, { color: colors.muted }]}>
              Spent this month
            </ThemedText>
            <ThemedText
              style={[styles.heroValue, { color: colors.text }]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.7}
            >
              {money(monthTotal)}
            </ThemedText>
            <ThemedText style={[styles.meta, { color: colors.muted }]}>
              {top && monthTotal > 0
                ? `${top.name} leads at ${Math.round((top.spent / monthTotal) * 100)}% · ${usedThisMonth} of ${EXPENSE_CATEGORY_GUIDE.length} categories used`
                : "No expenses recorded this month"}
            </ThemedText>
          </AppCard>

          {/* Search */}
          <View
            style={[
              styles.search,
              { backgroundColor: colors.bgInner, borderColor: colors.grid },
            ]}
          >
            <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
              <Circle
                cx={11}
                cy={11}
                r={7}
                stroke={colors.muted}
                strokeWidth={2}
              />
              <Path
                d="M20 20l-3.5-3.5"
                stroke={colors.muted}
                strokeWidth={2}
                strokeLinecap="round"
              />
            </Svg>
            <KeyboardField
              value={query}
              onChangeText={onSearch}
              placeholder="Search, e.g. coffee or rent"
              placeholderTextColor={colors.muted}
              autoCorrect={false}
              autoCapitalize="none"
              returnKeyType="search"
              accessibilityLabel="Search categories and expenses"
              style={[styles.searchInput, { color: colors.text }]}
            />
            {query ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Clear search"
                onPress={clearSearch}
                hitSlop={10}
                style={({ pressed }) => pressed && styles.pressed}
              >
                <ThemedText style={{ color: colors.muted, fontSize: 16 }}>
                  ✕
                </ThemedText>
              </Pressable>
            ) : null}
          </View>

          {/* Count and sort */}
          <View style={styles.controls}>
            <ThemedText style={[styles.meta, { color: colors.muted }]}>
              {q
                ? plural(rows.length, "result")
                : plural(rows.length, "category", "categories")}
            </ThemedText>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Sort: ${sortLabel}. Tap to change.`}
              onPress={cycleSort}
              style={({ pressed }) => [
                styles.sortPill,
                { backgroundColor: colors.bgInner, borderColor: colors.grid },
                pressed && styles.pressed,
              ]}
            >
              <ThemedText style={[styles.sortText, { color: colors.muted }]}>
                Sort: {sortLabel}
              </ThemedText>
            </Pressable>
          </View>

          {/* Category list */}
          <AppCard style={styles.listCard}>
            {rows.length === 0 ? (
              <View style={styles.emptyBox}>
                <ThemedText
                  style={{ color: colors.muted, textAlign: "center" }}
                >
                  Nothing matches “{query.trim()}”.
                </ThemedText>
                <Pressable
                  accessibilityRole="button"
                  onPress={clearSearch}
                  hitSlop={8}
                  style={({ pressed }) => pressed && styles.pressed}
                >
                  <ThemedText
                    style={{ color: colors.green, fontWeight: "700" }}
                  >
                    Clear search
                  </ThemedText>
                </Pressable>
              </View>
            ) : (
              rows.map(({ guide, count, spent, hits }, index) => (
                <CategoryItem
                  key={guide.name}
                  guide={guide}
                  count={count}
                  spent={spent}
                  share={monthTotal > 0 ? (spent / monthTotal) * 100 : 0}
                  hits={hits}
                  expanded={openName === guide.name}
                  last={index === rows.length - 1}
                  money={money}
                  onToggle={handleToggle}
                  onView={openCategory}
                />
              ))
            )}
          </AppCard>
        </KeyboardScrollView>
      </SafeAreaView>
    </View>
  );
}

const CategoryItem = memo(function CategoryItem({
  guide,
  count,
  spent,
  share,
  hits,
  expanded,
  last,
  money,
  onToggle,
  onView,
}: {
  guide: ExpenseCategoryGuide;
  count: number;
  spent: number;
  share: number;
  hits: string[];
  expanded: boolean;
  last: boolean;
  money: (value: number) => string;
  onToggle: (name: string) => void;
  onView: (name: string) => void;
}) {
  const colors = useAppColors();
  const accent = getCategoryColor(guide.name, colors);
  const sub =
    hits.length > 0
      ? `Matches: ${hits.slice(0, 2).join(", ")}${hits.length > 2 ? "…" : ""}`
      : plural(count, "transaction");
  const label = `${guide.name}, ${plural(count, "transaction")}, ${
    spent > 0 ? `${money(spent)} this month` : "nothing spent this month"
  }`;

  return (
    <View
      style={[
        styles.item,
        !last && {
          borderBottomWidth: StyleSheet.hairlineWidth,
          borderBottomColor: colors.grid,
        },
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ expanded }}
        onPress={() => onToggle(guide.name)}
        style={({ pressed }) => [styles.itemHead, pressed && styles.pressed]}
      >
        <CategoryIcon category={guide.name} size={16} boxSize={36} />
        <View style={styles.itemCopy}>
          <ThemedText
            style={[styles.itemName, { color: colors.text }]}
            numberOfLines={1}
          >
            {guide.name}
          </ThemedText>
          <ThemedText
            style={[
              styles.sub,
              { color: hits.length > 0 ? accent : colors.muted },
            ]}
            numberOfLines={1}
          >
            {sub}
          </ThemedText>
        </View>
        <View style={styles.itemRight}>
          <ThemedText
            style={[
              styles.amount,
              { color: spent > 0 ? colors.text : colors.muted },
            ]}
          >
            {spent > 0 ? money(spent) : "–"}
          </ThemedText>
          <ThemedText style={[styles.sub, { color: colors.muted }]}>
            this month
          </ThemedText>
        </View>
        <ThemedText
          style={[
            styles.chevron,
            {
              color: colors.muted,
              transform: [{ rotate: expanded ? "90deg" : "0deg" }],
            },
          ]}
        >
          ›
        </ThemedText>
      </Pressable>

      {spent > 0 ? (
        <ProgressBar percentage={share} color={accent} height={4} />
      ) : null}

      {expanded ? (
        <View style={styles.panel}>
          <ThemedText style={[styles.desc, { color: colors.muted }]}>
            {guide.description}
          </ThemedText>
          <ThemedText style={[styles.panelLabel, { color: colors.text }]}>
            Typical expenses
          </ThemedText>
          <View style={styles.chips}>
            {guide.typical.map((item) => {
              const hit = hits.includes(item);
              return (
                <View
                  key={item}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: hit
                        ? colorWithAlpha(accent, 0.18)
                        : colors.bgInner,
                      borderColor: hit ? accent : colors.grid,
                    },
                  ]}
                >
                  <ThemedText
                    style={[
                      styles.chipText,
                      {
                        color: hit ? colors.text : colors.muted,
                        fontWeight: hit ? "700" : "500",
                      },
                    ]}
                  >
                    {item}
                  </ThemedText>
                </View>
              );
            })}
          </View>
          {count > 0 ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`View ${guide.name} transactions`}
              onPress={() => onView(guide.name)}
              style={({ pressed }) => [
                styles.viewButton,
                { backgroundColor: colors.green },
                pressed && styles.pressedStrong,
              ]}
            >
              <ThemedText
                style={[styles.viewButtonText, { color: colors.onAccent }]}
              >
                View {plural(count, "transaction")}
              </ThemedText>
            </Pressable>
          ) : (
            <ThemedText style={[styles.desc, { color: colors.muted }]}>
              No transactions in this category yet.
            </ThemedText>
          )}
        </View>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  page: { flex: 1 },
  safeArea: { flex: 1 },
  flex: { flex: 1 },
  content: {
    paddingHorizontal: AppSpacing.s4,
    paddingTop: AppSpacing.s3,
    paddingBottom: BottomTabInset + AppSpacing.s3,
    gap: 12,
    maxWidth: 720,
    width: "100%",
    alignSelf: "center",
  },
  pressed: { opacity: 0.7 },
  pressedStrong: { opacity: 0.85 },
  heading: { gap: 4 },
  title: { fontSize: 24, fontWeight: "700" },
  subtitle: { fontSize: 13, lineHeight: 18 },

  hero: { padding: 16, gap: 4, borderRadius: 16 },
  caption: { fontSize: 12, fontWeight: "600" },
  heroValue: { fontSize: 30, lineHeight: 36, fontWeight: "800" },
  meta: { fontSize: 12, lineHeight: 16 },

  search: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    minHeight: 46,
  },
  searchInput: { flex: 1, fontSize: 15, paddingVertical: 10 },

  controls: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  sortPill: {
    borderWidth: 1,
    borderRadius: 999,
    paddingVertical: 6,
    paddingHorizontal: 12,
    minHeight: 34,
    justifyContent: "center",
  },
  sortText: { fontSize: 12, fontWeight: "700" },

  listCard: { paddingVertical: 4, paddingHorizontal: 14, borderRadius: 16 },
  emptyBox: { paddingVertical: 24, alignItems: "center", gap: 8 },

  item: { paddingVertical: 12, gap: 8 },
  itemHead: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minHeight: 44,
  },
  itemCopy: { flex: 1, minWidth: 0, gap: 1 },
  itemName: { fontSize: 15, lineHeight: 20, fontWeight: "700" },
  sub: { fontSize: 12, lineHeight: 16 },
  itemRight: { alignItems: "flex-end", flexShrink: 0 },
  amount: { fontSize: 14, fontWeight: "700" },
  chevron: { fontSize: 22, lineHeight: 24, width: 14, textAlign: "center" },

  panel: { gap: 8, paddingTop: 4 },
  desc: { fontSize: 13, lineHeight: 18 },
  panelLabel: { fontSize: 12, fontWeight: "700" },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  chip: {
    borderWidth: 1,
    borderRadius: 999,
    paddingVertical: 5,
    paddingHorizontal: 10,
  },
  chipText: { fontSize: 12, lineHeight: 16 },
  viewButton: {
    alignSelf: "flex-end",
    minHeight: 40,
    borderRadius: 12,
    paddingHorizontal: 14,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },
  viewButtonText: { fontSize: 13, fontWeight: "700" },
});
