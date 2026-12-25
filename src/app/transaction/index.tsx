import { ThemedText } from "@/components/common/themed-text";
import { DatePickerField } from "@/components/forms/DatePickerField";
import {
  KeyboardField,
  KeyboardScrollView,
} from "@/components/forms/keyboard-scroll";
import { CategoryIcon } from "@/components/ui/CategoryIcon";
import { useToast } from "@/components/ui/Toast";
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
} from "@/constants/categories";
import {
  AppSpacing,
  BottomTabInset,
  getCategoryColor,
} from "@/constants/theme";
import { useAppColors } from "@/hooks/theme-preference";
import { useTabScroll } from "@/hooks/tab-scroll";
import { useCurrency } from "@/hooks/use-currency";
import { useTransactions } from "@/store/transactions";
import { useWallets } from "@/store/wallets";
import { isTransfer, type TransactionRecord } from "@/types/transaction";
import {
  formatDisplayDate,
  formatLongDate,
  parseISODate,
  todayISO,
} from "@/utils/dates";
import { router, useLocalSearchParams, type Href } from "expo-router";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Clipboard,
  Alert,
  FlatList,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  type ListRenderItemInfo,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";

type TypeFilter = "all" | "income" | "expense" | "transfer";

const FILTERS: { key: TypeFilter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "income", label: "Income" },
  { key: "expense", label: "Expenses" },
  { key: "transfer", label: "Transfers" },
];

const CATEGORY_CHOICES = [...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES];

const AMOUNT_PRESETS: { label: string; min: string; max: string }[] = [
  { label: "Any", min: "", max: "" },
  { label: "< 50", min: "", max: "50" },
  { label: "50 – 200", min: "50", max: "200" },
  { label: "200+", min: "200", max: "" },
];

type ListRow =
  | { key: string; kind: "day"; label: string }
  | { key: string; kind: "tx"; tx: TransactionRecord };

// --- Icons ---

const SearchIcon = memo(function SearchIcon({ color }: { color: string }) {
  return (
    <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
      <Path
        d="M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.3-4.3"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
      />
    </Svg>
  );
});

const SlidersIcon = memo(function SlidersIcon({ color }: { color: string }) {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
      <Path
        d="M4 7h10M18 7h2M4 17h2M10 17h10M14 7a2 2 0 1 1 4 0 2 2 0 0 1-4 0zM6 17a2 2 0 1 1 4 0 2 2 0 0 1-4 0z"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
      />
    </Svg>
  );
});

// --- Helpers ---

function dayHeading(isoDate: string): string {
  const date = parseISODate(isoDate);
  if (Number.isNaN(date.getTime())) return isoDate;
  const weekday = date.toLocaleDateString("en-GB", { weekday: "long" });
  return `${weekday}, ${formatDisplayDate(isoDate)}`;
}

function formattedAmount(
  amount: number,
  income: boolean,
  transfer: boolean,
  format: (value: number) => string,
): string {
  const prefix = transfer ? "" : income ? "+" : "-";
  return `${prefix}${format(amount)}`;
}

function formatPresetLabel(label: string, symbol: string): string {
  if (label === "Any") return label;
  return label.replace(/\d+/g, (num) => `${symbol}${num}`);
}

function startOfMonthISO(offsetMonths = 0): string {
  const now = new Date();
  const d = new Date(now.getFullYear(), now.getMonth() + offsetMonths, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`;
}

function endOfMonthISO(offsetMonths = 0): string {
  const now = new Date();
  const d = new Date(now.getFullYear(), now.getMonth() + offsetMonths + 1, 0);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function daysAgoISO(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function matchesQuery(tx: TransactionRecord, needle: string) {
  return [tx.title, tx.description, tx.category, tx.reference ?? ""]
    .join(" ")
    .toLowerCase()
    .includes(needle);
}

function buildSubtitle(tx: TransactionRecord, walletName?: string): string {
  return [tx.description.trim(), tx.paymentMethod, walletName]
    .filter(Boolean)
    .join(" · ");
}

// --- Memoized List Row ---

const TransactionListItem = memo(function TransactionListItem({
  tx,
  walletName,
  formatAmount,
  onPress,
}: {
  tx: TransactionRecord;
  walletName?: string;
  formatAmount: (value: number) => string;
  onPress: (tx: TransactionRecord) => void;
}) {
  const colors = useAppColors();
  const transfer = isTransfer(tx);
  const income = tx.type === "income";
  const detail = buildSubtitle(tx, walletName);
  const amountText = formattedAmount(tx.amount, income, transfer, formatAmount);
  const amountColor = transfer
    ? colors.blue
    : income
      ? colors.green
      : colors.red;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${tx.title}, ${amountText}`}
      onPress={() => onPress(tx)}
      style={({ pressed }) => [
        styles.row,
        {
          backgroundColor: colors.bgCard,
          borderColor: colors.grid,
          opacity: pressed ? 0.82 : 1,
        },
      ]}
    >
      <CategoryIcon
        category={transfer ? "Transfer" : tx.category}
        incoming={income}
        shape="circle"
        size={18}
        boxSize={42}
      />
      <View style={styles.copy}>
        <ThemedText
          style={[styles.name, { color: colors.text }]}
          numberOfLines={1}
        >
          {tx.title}
        </ThemedText>
        {detail ? (
          <ThemedText
            style={[styles.detail, { color: colors.muted }]}
            numberOfLines={1}
          >
            {transfer ? `Transfer · ${detail}` : detail}
          </ThemedText>
        ) : null}
      </View>
      <ThemedText style={[styles.amount, { color: amountColor }]}>
        {amountText}
      </ThemedText>
    </Pressable>
  );
});

const CategoryChip = memo(function CategoryChip({
  name,
  selected,
  onPress,
}: {
  name: string;
  selected: boolean;
  onPress: () => void;
}) {
  const colors = useAppColors();
  const accent = getCategoryColor(name, colors);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.categoryTile,
        {
          backgroundColor: selected ? `${accent}1A` : colors.bgInner,
          borderColor: selected ? accent : "transparent",
          opacity: pressed ? 0.78 : 1,
        },
      ]}
    >
      <CategoryIcon category={name} shape="circle" size={16} boxSize={36} />
      <ThemedText
        style={[
          styles.categoryText,
          { color: selected ? colors.text : colors.muted },
        ]}
        numberOfLines={1}
      >
        {name}
      </ThemedText>
    </Pressable>
  );
});

// --- Screen ---

export default function TransactionScreen() {
  const colors = useAppColors();
  const formatAmount = useCurrency().format;
  const { showToast } = useToast();
  const { transactions, removeTransaction } = useTransactions();
  const { wallets, removeTransfer } = useWallets();

  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("all");
  const [walletFilter, setWalletFilter] = useState("");
  const [categoryChoice, setCategoryChoice] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [minAmount, setMinAmount] = useState("");
  const [maxAmount, setMaxAmount] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [selected, setSelected] = useState<TransactionRecord | null>(null);

  const params = useLocalSearchParams<{ category?: string | string[] }>();
  const categoryFilter =
    typeof params.category === "string"
      ? params.category
      : params.category?.[0];
  const activeCategory = categoryFilter || categoryChoice;

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query), 200);
    return () => clearTimeout(timer);
  }, [query]);

  const walletNameById = useMemo(
    () => new Map(wallets.map((wallet) => [wallet.id, wallet.name])),
    [wallets],
  );

  const filtered = useMemo(() => {
    const needle = debouncedQuery.trim().toLowerCase();
    const min = Number(minAmount);
    const max = Number(maxAmount);
    const fromOk = /^\d{4}-\d{2}-\d{2}$/.test(fromDate);
    const toOk = /^\d{4}-\d{2}-\d{2}$/.test(toDate);

    return transactions.filter((tx) => {
      if (activeCategory && tx.category !== activeCategory) return false;
      if (walletFilter && tx.walletId !== walletFilter) return false;
      if (fromOk && tx.date < fromDate) return false;
      if (toOk && tx.date > toDate) return false;
      if (minAmount.trim() && Number.isFinite(min) && tx.amount < min)
        return false;
      if (maxAmount.trim() && Number.isFinite(max) && tx.amount > max)
        return false;
      if (typeFilter === "transfer")
        return isTransfer(tx) && (!needle || matchesQuery(tx, needle));
      if (typeFilter === "income" && (tx.type !== "income" || isTransfer(tx)))
        return false;
      if (typeFilter === "expense" && (tx.type !== "expense" || isTransfer(tx)))
        return false;
      if (!needle) return true;
      return matchesQuery(tx, needle);
    });
  }, [
    transactions,
    debouncedQuery,
    typeFilter,
    activeCategory,
    walletFilter,
    fromDate,
    toDate,
    minAmount,
    maxAmount,
  ]);

  const rows = useMemo<ListRow[]>(() => {
    const next: ListRow[] = [];
    let currentDate = "";
    for (const tx of filtered) {
      if (tx.date !== currentDate) {
        currentDate = tx.date;
        next.push({
          key: `day-${tx.date}`,
          kind: "day",
          label: dayHeading(tx.date),
        });
      }
      next.push({ key: tx.id, kind: "tx", tx });
    }
    return next;
  }, [filtered]);

  const filtersActive =
    typeFilter !== "all" ||
    query.trim().length > 0 ||
    Boolean(activeCategory) ||
    Boolean(walletFilter) ||
    Boolean(fromDate || toDate || minAmount || maxAmount);

  const resetFilters = useCallback(() => {
    setTypeFilter("all");
    setQuery("");
    setWalletFilter("");
    setCategoryChoice("");
    setFromDate("");
    setToDate("");
    setMinAmount("");
    setMaxAmount("");
    if (categoryFilter) router.setParams({ category: undefined });
  }, [categoryFilter]);

  const deleteItem = useCallback(
    (tx: TransactionRecord) => {
      const finish = () => {
        if (tx.transferId) {
          removeTransfer(tx.transferId);
          showToast("Transfer deleted.", "success");
        } else {
          removeTransaction(tx.id);
          showToast("Transaction deleted.", "success");
        }
        setSelected(null);
      };
      if (tx.transferId) {
        Alert.alert("Delete this transfer?", "Both wallets will be updated.", [
          { text: "Cancel", style: "cancel" },
          { text: "Delete", style: "destructive", onPress: finish },
        ]);
        return;
      }
      finish();
    },
    [removeTransfer, removeTransaction, showToast],
  );

  const editItem = useCallback((tx: TransactionRecord) => {
    setSelected(null);
    if (tx.transferId) {
      router.push(
        `/wallet?transfer=${encodeURIComponent(tx.transferId)}&t=${Date.now()}` as Href,
      );
      return;
    }
    router.push(
      `/add-transaction?id=${encodeURIComponent(tx.id)}&edit=1` as Href,
    );
  }, []);

  const keyExtractor = useCallback((item: ListRow) => item.key, []);

  const renderItem = useCallback(
    ({ item }: ListRenderItemInfo<ListRow>) => {
      if (item.kind === "day") {
        return (
          <ThemedText style={[styles.day, { color: colors.muted }]}>
            {item.label}
          </ThemedText>
        );
      }
      const tx = item.tx;
      return (
        <TransactionListItem
          tx={tx}
          walletName={tx.walletId ? walletNameById.get(tx.walletId) : undefined}
          formatAmount={formatAmount}
          onPress={setSelected}
        />
      );
    },
    [colors.muted, walletNameById, formatAmount],
  );

  const emptyText =
    transactions.length === 0
      ? "No transactions yet."
      : "No transactions match these filters.";

  const listRef = useRef<FlatList<ListRow>>(null);
  const tabScroll = useTabScroll("transaction", () => {
    listRef.current?.scrollToOffset({ offset: 0, animated: true });
  });

  return (
    <View style={[styles.page, { backgroundColor: colors.bgApp }]}>
      <SafeAreaView edges={["left", "right"]} style={styles.safeArea}>
        <FlatList
          ref={listRef}
          data={rows}
          keyExtractor={keyExtractor}
          renderItem={renderItem}
          initialNumToRender={16}
          maxToRenderPerBatch={12}
          windowSize={8}
          removeClippedSubviews
          style={styles.flex}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          onScroll={tabScroll.onScroll}
          scrollEventThrottle={tabScroll.scrollEventThrottle}
          ListHeaderComponent={
            <View style={styles.group}>
              <View style={styles.header}>
                <ThemedText style={[styles.title, { color: colors.text }]}>
                  Activity
                </ThemedText>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={
                    filtersActive ? "Open filters (active)" : "Open filters"
                  }
                  onPress={() => setFiltersOpen(true)}
                  hitSlop={10}
                  style={({ pressed }) => [
                    styles.iconButton,
                    { opacity: pressed ? 0.65 : 1 },
                  ]}
                >
                  <SlidersIcon
                    color={filtersActive ? colors.green : colors.text}
                  />
                  {filtersActive ? (
                    <View
                      style={[
                        styles.activeDot,
                        { backgroundColor: colors.green },
                      ]}
                    />
                  ) : null}
                </Pressable>
              </View>

              <View
                style={[
                  styles.search,
                  { backgroundColor: colors.bgInner, borderColor: colors.grid },
                ]}
              >
                <SearchIcon color={colors.muted} />
                <KeyboardField
                  value={query}
                  onChangeText={setQuery}
                  placeholder="Search title, note, or reference"
                  placeholderTextColor={colors.muted}
                  autoCapitalize="none"
                  autoCorrect={false}
                  returnKeyType="search"
                  maxLength={80}
                  accessibilityLabel="Search transactions"
                  style={[styles.searchInput, { color: colors.text }]}
                />
                {query.length > 0 ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Clear search"
                    hitSlop={8}
                    onPress={() => setQuery("")}
                    style={({ pressed }) => ({ opacity: pressed ? 0.5 : 1 })}
                  >
                    <ThemedText
                      style={[styles.clearIcon, { color: colors.muted }]}
                    >
                      ×
                    </ThemedText>
                  </Pressable>
                ) : null}
              </View>

              <View style={styles.filters}>
                {FILTERS.map((item) => {
                  const selectedChip = typeFilter === item.key;
                  return (
                    <Choice
                      key={item.key}
                      label={item.label}
                      selected={selectedChip}
                      onPress={() => setTypeFilter(item.key)}
                    />
                  );
                })}
              </View>

              <View style={styles.metaRow}>
                <ThemedText style={{ color: colors.muted, fontSize: 13 }}>
                  {filtered.length} transaction
                  {filtered.length === 1 ? "" : "s"}
                  {filtersActive ? " match these filters" : ""}
                </ThemedText>
                {filtersActive ? (
                  <Pressable
                    accessibilityRole="button"
                    onPress={resetFilters}
                    hitSlop={8}
                    style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
                  >
                    <ThemedText
                      style={{
                        color: colors.green,
                        fontSize: 13,
                        fontWeight: "700",
                      }}
                    >
                      Reset
                    </ThemedText>
                  </Pressable>
                ) : null}
              </View>
            </View>
          }
          ListEmptyComponent={
            <View style={styles.emptyWrap}>
              <ThemedText style={[styles.empty, { color: colors.muted }]}>
                {emptyText}
              </ThemedText>
              {transactions.length > 0 && filtersActive ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={resetFilters}
                  style={({ pressed }) => [
                    styles.emptyButton,
                    {
                      borderColor: colors.grid,
                      backgroundColor: colors.bgCard,
                      opacity: pressed ? 0.75 : 1,
                    },
                  ]}
                >
                  <ThemedText
                    style={{ color: colors.green, fontWeight: "700" }}
                  >
                    Clear filters
                  </ThemedText>
                </Pressable>
              ) : null}
            </View>
          }
        />

        <FilterSheet
          open={filtersOpen}
          onClose={() => setFiltersOpen(false)}
          wallets={wallets}
          walletFilter={walletFilter}
          setWalletFilter={setWalletFilter}
          categoryChoice={activeCategory}
          setCategoryChoice={(value) => {
            setCategoryChoice(value);
            if (categoryFilter) router.setParams({ category: undefined });
          }}
          fromDate={fromDate}
          setFromDate={setFromDate}
          toDate={toDate}
          setToDate={setToDate}
          minAmount={minAmount}
          setMinAmount={setMinAmount}
          maxAmount={maxAmount}
          setMaxAmount={setMaxAmount}
          onClear={resetFilters}
        />

        <TransactionSheet
          transaction={selected}
          onClose={() => setSelected(null)}
          onEdit={() => {
            if (selected) editItem(selected);
          }}
          onDelete={() => {
            if (selected) deleteItem(selected);
          }}
        />
      </SafeAreaView>
    </View>
  );
}

// --- Redesigned FilterSheet ---

function FilterSheet({
  open,
  onClose,
  wallets,
  walletFilter,
  setWalletFilter,
  categoryChoice,
  setCategoryChoice,
  fromDate,
  setFromDate,
  toDate,
  setToDate,
  minAmount,
  setMinAmount,
  maxAmount,
  setMaxAmount,
  onClear,
}: {
  open: boolean;
  onClose: () => void;
  wallets: { id: string; name: string }[];
  walletFilter: string;
  setWalletFilter: (value: string) => void;
  categoryChoice: string;
  setCategoryChoice: (value: string) => void;
  fromDate: string;
  setFromDate: (value: string) => void;
  toDate: string;
  setToDate: (value: string) => void;
  minAmount: string;
  setMinAmount: (value: string) => void;
  maxAmount: string;
  setMaxAmount: (value: string) => void;
  onClear: () => void;
}) {
  const colors = useAppColors();
  const insets = useSafeAreaInsets();
  const { symbol } = useCurrency();

  const datePresets = useMemo(
    () => [
      { label: "7 Days", from: daysAgoISO(6), to: todayISO() },
      { label: "This Month", from: startOfMonthISO(0), to: todayISO() },
      { label: "Last Month", from: startOfMonthISO(-1), to: endOfMonthISO(-1) },
    ],
    [],
  );

  const activeCount = [
    Boolean(categoryChoice),
    Boolean(walletFilter),
    Boolean(fromDate || toDate),
    Boolean(minAmount || maxAmount),
  ].filter(Boolean).length;

  return (
    <Modal
      visible={open}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.modalRoot}>
        <Pressable
          accessibilityLabel="Close filters"
          style={[styles.backdrop, { backgroundColor: colors.overlay }]}
          onPress={onClose}
        />
        <View
          style={[
            styles.filterSheet,
            {
              backgroundColor: colors.bgCard,
              paddingBottom: Math.max(16, insets.bottom + 8),
            },
          ]}
        >
          {/* Handle & Header */}
          <View style={[styles.handle, { backgroundColor: colors.grid }]} />
          <View style={styles.filterHeader}>
            <View style={styles.filterTitleRow}>
              <ThemedText style={[styles.sheetTitle, { color: colors.text }]}>
                Filters
              </ThemedText>
              {activeCount > 0 ? (
                <View
                  style={[
                    styles.countBadge,
                    { backgroundColor: colors.green },
                  ]}
                >
                  <ThemedText
                    style={[styles.countBadgeText, { color: colors.onAccent }]}
                  >
                    {activeCount}
                  </ThemedText>
                </View>
              ) : null}
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close filters"
              hitSlop={8}
              onPress={onClose}
              style={({ pressed }) => [
                styles.closeBtn,
                {
                  backgroundColor: colors.bgInner,
                  opacity: pressed ? 0.65 : 1,
                },
              ]}
            >
              <ThemedText style={{ color: colors.muted, fontSize: 18 }}>
                ×
              </ThemedText>
            </Pressable>
          </View>

          <KeyboardScrollView
            contentContainerStyle={styles.filterScrollBody}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {/* Date Range */}
            <View style={styles.filterSection}>
              <View style={styles.sectionHeaderRow}>
                <ThemedText
                  style={[styles.filterSectionLabel, { color: colors.text }]}
                >
                  Date Range
                </ThemedText>
                {fromDate || toDate ? (
                  <Pressable
                    onPress={() => {
                      setFromDate("");
                      setToDate("");
                    }}
                    hitSlop={6}
                  >
                    <ThemedText
                      style={{
                        color: colors.green,
                        fontSize: 12,
                        fontWeight: "700",
                      }}
                    >
                      Clear
                    </ThemedText>
                  </Pressable>
                ) : null}
              </View>

              <View style={styles.filters}>
                {datePresets.map((preset) => {
                  const selected =
                    fromDate === preset.from && toDate === preset.to;
                  return (
                    <Choice
                      key={preset.label}
                      label={preset.label}
                      selected={selected}
                      onPress={() => {
                        if (selected) {
                          setFromDate("");
                          setToDate("");
                        } else {
                          setFromDate(preset.from);
                          setToDate(preset.to);
                        }
                      }}
                    />
                  );
                })}
              </View>

              <View style={styles.datePickers}>
                <View style={styles.dateCol}>
                  <ThemedText
                    style={[styles.fieldHint, { color: colors.muted }]}
                  >
                    From
                  </ThemedText>
                  <DatePickerField
                    presentation="row"
                    value={fromDate || todayISO()}
                    onChange={setFromDate}
                  />
                </View>
                <View style={styles.dateCol}>
                  <ThemedText
                    style={[styles.fieldHint, { color: colors.muted }]}
                  >
                    To
                  </ThemedText>
                  <DatePickerField
                    presentation="row"
                    value={toDate || todayISO()}
                    onChange={setToDate}
                  />
                </View>
              </View>
            </View>

            {/* Category Selector */}
            <View style={styles.filterSection}>
              <View style={styles.sectionHeaderRow}>
                <ThemedText
                  style={[styles.filterSectionLabel, { color: colors.text }]}
                >
                  Category
                </ThemedText>
                {categoryChoice ? (
                  <Pressable onPress={() => setCategoryChoice("")} hitSlop={6}>
                    <ThemedText
                      style={{
                        color: colors.green,
                        fontSize: 12,
                        fontWeight: "700",
                      }}
                    >
                      Any
                    </ThemedText>
                  </Pressable>
                ) : null}
              </View>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.categoryRow}
              >
                {CATEGORY_CHOICES.map((name) => (
                  <CategoryChip
                    key={name}
                    name={name}
                    selected={categoryChoice === name}
                    onPress={() =>
                      setCategoryChoice(categoryChoice === name ? "" : name)
                    }
                  />
                ))}
              </ScrollView>
            </View>

            {/* Amount Range */}
            <View style={styles.filterSection}>
              <ThemedText
                style={[styles.filterSectionLabel, { color: colors.text }]}
              >
                Amount Range
              </ThemedText>

              <View style={styles.filters}>
                {AMOUNT_PRESETS.map((preset) => {
                  const selected =
                    minAmount === preset.min && maxAmount === preset.max;
                  return (
                    <Choice
                      key={preset.label}
                      label={formatPresetLabel(preset.label, symbol)}
                      selected={selected}
                      onPress={() => {
                        setMinAmount(preset.min);
                        setMaxAmount(preset.max);
                      }}
                    />
                  );
                })}
              </View>

              <View style={styles.amountRow}>
                <View
                  style={[
                    styles.amountBox,
                    { backgroundColor: colors.bgInner, borderColor: colors.grid },
                  ]}
                >
                  <ThemedText style={{ color: colors.muted, fontWeight: "700" }}>
                    {symbol}
                  </ThemedText>
                  <KeyboardField
                    value={minAmount}
                    onChangeText={setMinAmount}
                    placeholder="Min"
                    placeholderTextColor={colors.muted}
                    keyboardType="decimal-pad"
                    accessibilityLabel="Minimum amount"
                    style={[styles.amountInput, { color: colors.text }]}
                  />
                </View>

                <ThemedText style={{ color: colors.muted, fontWeight: "700" }}>
                  —
                </ThemedText>

                <View
                  style={[
                    styles.amountBox,
                    { backgroundColor: colors.bgInner, borderColor: colors.grid },
                  ]}
                >
                  <ThemedText style={{ color: colors.muted, fontWeight: "700" }}>
                    {symbol}
                  </ThemedText>
                  <KeyboardField
                    value={maxAmount}
                    onChangeText={setMaxAmount}
                    placeholder="Max"
                    placeholderTextColor={colors.muted}
                    keyboardType="decimal-pad"
                    accessibilityLabel="Maximum amount"
                    style={[styles.amountInput, { color: colors.text }]}
                  />
                </View>
              </View>
            </View>

            {/* Wallet */}
            {wallets.length > 0 ? (
              <View style={styles.filterSection}>
                <ThemedText
                  style={[styles.filterSectionLabel, { color: colors.text }]}
                >
                  Wallet
                </ThemedText>
                <View style={styles.filters}>
                  <Choice
                    label="All Wallets"
                    selected={!walletFilter}
                    onPress={() => setWalletFilter("")}
                  />
                  {wallets.map((wallet) => (
                    <Choice
                      key={wallet.id}
                      label={wallet.name}
                      selected={walletFilter === wallet.id}
                      onPress={() =>
                        setWalletFilter(
                          walletFilter === wallet.id ? "" : wallet.id,
                        )
                      }
                    />
                  ))}
                </View>
              </View>
            ) : null}
          </KeyboardScrollView>

          {/* Sticky Footer */}
          <View style={[styles.filterFooter, { borderTopColor: colors.grid }]}>
            <Pressable
              accessibilityRole="button"
              onPress={onClear}
              style={({ pressed }) => [
                styles.clearBtn,
                { borderColor: colors.grid, opacity: pressed ? 0.7 : 1 },
              ]}
            >
              <ThemedText style={{ color: colors.text, fontWeight: "700" }}>
                Clear all
              </ThemedText>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={onClose}
              style={({ pressed }) => [
                styles.applyBtn,
                { backgroundColor: colors.green, opacity: pressed ? 0.85 : 1 },
              ]}
            >
              <ThemedText
                style={{
                  color: colors.onAccent,
                  fontWeight: "700",
                  fontSize: 15,
                }}
              >
                Apply Filters
              </ThemedText>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const Choice = memo(function Choice({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  const colors = useAppColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        {
          backgroundColor: selected ? colors.green : colors.bgInner,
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
        {label}
      </ThemedText>
    </Pressable>
  );
});

function TransactionSheet({
  transaction,
  onClose,
  onEdit,
  onDelete,
}: {
  transaction: TransactionRecord | null;
  onClose: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const colors = useAppColors();
  const insets = useSafeAreaInsets();
  const { showToast } = useToast();
  const { wallets, transfers } = useWallets();
  const formatAmount = useCurrency().format;

  const transfer = transaction ? isTransfer(transaction) : false;
  const income = transaction?.type === "income";
  const transferRecord = transaction?.transferId
    ? transfers.find((item) => item.id === transaction.transferId)
    : undefined;
  const walletName = (id?: string) =>
    wallets.find((wallet) => wallet.id === id)?.name || "—";
  const amountColor = transfer
    ? colors.blue
    : income
      ? colors.green
      : colors.red;

  return (
    <Modal
      visible={transaction != null}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.modalRoot}>
        <Pressable
          accessibilityLabel="Close transaction details"
          style={[styles.backdrop, { backgroundColor: colors.overlay }]}
          onPress={onClose}
        />
        {transaction ? (
          <View
            style={[
              styles.sheet,
              {
                backgroundColor: colors.bgCard,
                paddingBottom: Math.max(28, insets.bottom + 12),
              },
            ]}
          >
            <View style={[styles.handle, { backgroundColor: colors.grid }]} />
            <View style={styles.sheetHeader}>
              <ThemedText style={[styles.sheetTitle, { color: colors.text }]}>
                Transaction
              </ThemedText>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close"
                onPress={onClose}
                hitSlop={8}
                style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
              >
                <ThemedText style={{ color: colors.muted, fontSize: 22 }}>
                  ×
                </ThemedText>
              </Pressable>
            </View>

            <View style={styles.identity}>
              <CategoryIcon
                category={transfer ? "Transfer" : transaction.category}
                incoming={income}
                shape="circle"
                size={22}
                boxSize={52}
              />
              <View style={styles.identityCopy}>
                <ThemedText style={{ color: colors.muted, fontSize: 13 }}>
                  {transfer ? "Transfer" : income ? "Income" : "Expense"}
                </ThemedText>
                <ThemedText style={[styles.sheetName, { color: colors.text }]}>
                  {transaction.title}
                </ThemedText>
              </View>
            </View>

            <ThemedText style={[styles.sheetAmount, { color: amountColor }]}>
              {formattedAmount(
                transaction.amount,
                Boolean(income),
                transfer,
                formatAmount,
              )}
            </ThemedText>

            {transaction.reference ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Copy reference ${transaction.reference}`}
                onPress={() => {
                  Clipboard.setString(transaction.reference ?? "");
                  showToast("Reference copied.", "success");
                }}
                style={({ pressed }) => [
                  styles.copyRow,
                  { opacity: pressed ? 0.65 : 1 },
                ]}
              >
                <Detail label="Reference" value={transaction.reference} />
                <ThemedText style={{ color: colors.accent, fontWeight: "700" }}>
                  Copy
                </ThemedText>
              </Pressable>
            ) : null}

            <Detail label="Date" value={formatLongDate(transaction.date)} />
            {transfer ? (
              <>
                <Detail
                  label="From Wallet"
                  value={walletName(
                    transferRecord?.fromWalletId ||
                      (transaction.type === "expense"
                        ? transaction.walletId
                        : undefined),
                  )}
                />
                <Detail
                  label="To Wallet"
                  value={walletName(
                    transferRecord?.toWalletId ||
                      (transaction.type === "income"
                        ? transaction.walletId
                        : undefined),
                  )}
                />
              </>
            ) : (
              <>
                <Detail
                  label="Wallet"
                  value={walletName(transaction.walletId)}
                />
                <Detail
                  label="Payment"
                  value={transaction.paymentMethod || "—"}
                />
              </>
            )}
            <Detail
              label="Note"
              value={transaction.description.trim() || "—"}
            />

            <Pressable
              accessibilityRole="button"
              onPress={onEdit}
              style={({ pressed }) => [
                styles.editButton,
                { backgroundColor: colors.green, opacity: pressed ? 0.85 : 1 },
              ]}
            >
              <ThemedText style={[styles.editText, { color: colors.onAccent }]}>
                {transfer ? "Edit transfer" : "Edit"}
              </ThemedText>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={onDelete}
              style={({ pressed }) => [
                styles.deleteButton,
                { opacity: pressed ? 0.6 : 1 },
              ]}
            >
              <ThemedText style={{ color: colors.red, fontWeight: "700" }}>
                Delete
              </ThemedText>
            </Pressable>
          </View>
        ) : null}
      </View>
    </Modal>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  const colors = useAppColors();
  return (
    <View style={styles.field}>
      <ThemedText style={{ color: colors.muted, fontSize: 13 }}>
        {label}
      </ThemedText>
      <ThemedText
        style={{ color: colors.text, fontSize: 16, fontWeight: "600" }}
      >
        {value}
      </ThemedText>
    </View>
  );
}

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
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  title: { fontSize: 28, fontWeight: "800" },
  iconButton: {
    position: "relative",
    padding: 4,
  },
  activeDot: {
    position: "absolute",
    top: 2,
    right: 2,
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  search: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    minHeight: 46,
  },
  searchInput: { flex: 1, fontSize: 15, paddingVertical: 8 },
  clearIcon: { fontSize: 22, lineHeight: 24, paddingHorizontal: 2 },
  filters: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    minHeight: 34,
    borderRadius: 999,
    paddingHorizontal: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 2,
  },
  group: { gap: 10 },
  day: { fontSize: 13, fontWeight: "600", marginTop: 6 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  copy: { flex: 1, minWidth: 0, gap: 2 },
  name: { fontSize: 16, fontWeight: "700" },
  detail: { fontSize: 13 },
  amount: { fontSize: 15, fontWeight: "700" },
  emptyWrap: {
    alignItems: "center",
    paddingVertical: 32,
    gap: 12,
  },
  empty: { textAlign: "center", fontSize: 14 },
  emptyButton: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  modalRoot: { flex: 1, justifyContent: "flex-end" },
  backdrop: { ...StyleSheet.absoluteFill },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 10,
    gap: 14,
  },
  filterSheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 10,
    maxHeight: "86%",
  },
  handle: {
    alignSelf: "center",
    width: 42,
    height: 4,
    borderRadius: 999,
    marginBottom: 8,
  },
  sheetHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  filterHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingBottom: 12,
  },
  filterTitleRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  countBadge: {
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    paddingHorizontal: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  countBadgeText: { fontSize: 12, fontWeight: "800" },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  sheetTitle: { fontSize: 20, fontWeight: "800" },
  filterScrollBody: {
    paddingHorizontal: 20,
    paddingBottom: 18,
    gap: 20,
  },
  filterSection: { gap: 10 },
  sectionHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  filterSectionLabel: { fontSize: 14, fontWeight: "700" },
  fieldHint: { fontSize: 12, fontWeight: "600", marginBottom: 4 },
  datePickers: { gap: 10 },
  dateCol: { gap: 2 },
  categoryRow: { gap: 10, paddingVertical: 2 },
  categoryTile: {
    width: 82,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 10,
    paddingHorizontal: 6,
    borderRadius: 16,
    borderWidth: 1.5,
    gap: 6,
  },
  categoryText: {
    fontSize: 11,
    fontWeight: "700",
    textAlign: "center",
  },
  amountRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  amountBox: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 12,
    minHeight: 46,
  },
  amountInput: {
    flex: 1,
    fontSize: 15,
    fontWeight: "600",
    paddingVertical: 8,
  },
  filterFooter: {
    flexDirection: "row",
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 12,
    borderTopWidth: 1,
  },
  clearBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  applyBtn: {
    flex: 2,
    minHeight: 48,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  identity: { flexDirection: "row", alignItems: "center", gap: 12 },
  identityCopy: { flex: 1, minWidth: 0, gap: 2 },
  sheetName: { fontSize: 18, fontWeight: "800" },
  sheetAmount: { fontSize: 34, lineHeight: 40, fontWeight: "800" },
  copyRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  field: { gap: 2 },
  editButton: {
    minHeight: 52,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 6,
  },
  editText: { fontSize: 16, fontWeight: "700" },
  deleteButton: { alignItems: "center", paddingVertical: 8 },
});
