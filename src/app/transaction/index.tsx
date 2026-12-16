import { useEffect, useMemo, useState } from "react";
import {
  Clipboard,
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  View,
} from "react-native";
import { KeyboardField, KeyboardScrollView } from "@/components/forms/keyboard-scroll";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { router, useLocalSearchParams, type Href } from "expo-router";
import Svg, { Path } from "react-native-svg";
import { ThemedText } from "@/components/common/themed-text";
import { CategoryIcon } from "@/components/ui/CategoryIcon";
import { useToast } from "@/components/ui/Toast";
import { useTransactions } from "@/store/transactions";
import { useWallets } from "@/store/wallets";
import { AppSpacing, BottomTabInset } from "@/constants/theme";
import { useCurrency } from "@/hooks/use-currency";
import { useAppColors } from "@/hooks/theme-preference";
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from "@/constants/categories";
import { formatDisplayDate, formatLongDate, parseISODate } from "@/utils/dates";
import { isTransfer, type TransactionRecord } from "@/types/transaction";

type TypeFilter = "all" | "income" | "expense" | "transfer";

const FILTERS: { key: TypeFilter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "income", label: "Income" },
  { key: "expense", label: "Expenses" },
  { key: "transfer", label: "Transfers" },
];

const CATEGORY_CHOICES = [...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES];

type ListRow =
  | { key: string; kind: "day"; label: string }
  | { key: string; kind: "tx"; tx: TransactionRecord };

function SearchIcon({ color }: { color: string }) {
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
}

function SlidersIcon({ color }: { color: string }) {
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
}

function dayHeading(isoDate: string): string {
  const date = parseISODate(isoDate);
  if (Number.isNaN(date.getTime())) return isoDate;
  const weekday = date.toLocaleDateString("en-GB", { weekday: "long" });
  return `${weekday}, ${formatDisplayDate(isoDate)}`;
}

function signedAmount(
  amount: number,
  income: boolean,
  format: (value: number) => string,
): string {
  return `${income ? "+" : "-"}${format(amount)}`;
}

function matches(tx: TransactionRecord, needle: string) {
  return [tx.title, tx.description, tx.category, tx.reference ?? ""]
    .join(" ")
    .toLowerCase()
    .includes(needle);
}

function subtitle(tx: TransactionRecord, walletName?: string): string {
  return [tx.description.trim(), tx.paymentMethod, walletName]
    .filter(Boolean)
    .join(" · ");
}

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
    typeof params.category === "string" ? params.category : params.category?.[0];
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
      if (minAmount.trim() && Number.isFinite(min) && tx.amount < min) return false;
      if (maxAmount.trim() && Number.isFinite(max) && tx.amount > max) return false;
      if (typeFilter === "transfer") return isTransfer(tx) && (!needle || matches(tx, needle));
      if (typeFilter === "income" && (tx.type !== "income" || isTransfer(tx))) return false;
      if (typeFilter === "expense" && (tx.type !== "expense" || isTransfer(tx))) return false;
      if (!needle) return true;
      return matches(tx, needle);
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

  const groups = useMemo(() => {
    const buckets: { date: string; label: string; items: TransactionRecord[] }[] = [];
    for (const tx of filtered) {
      const last = buckets[buckets.length - 1];
      if (last && last.date === tx.date) {
        last.items.push(tx);
      } else {
        buckets.push({ date: tx.date, label: dayHeading(tx.date), items: [tx] });
      }
    }
    return buckets;
  }, [filtered]);

  const rows = useMemo<ListRow[]>(() => {
    const next: ListRow[] = [];
    for (const group of groups) {
      next.push({ key: `day-${group.date}`, kind: "day", label: group.label });
      for (const tx of group.items) next.push({ key: tx.id, kind: "tx", tx });
    }
    return next;
  }, [groups]);

  const filtersActive =
    typeFilter !== "all" ||
    query.trim().length > 0 ||
    Boolean(activeCategory) ||
    Boolean(walletFilter) ||
    Boolean(fromDate || toDate || minAmount || maxAmount);

  const resetFilters = () => {
    setTypeFilter("all");
    setQuery("");
    setWalletFilter("");
    setCategoryChoice("");
    setFromDate("");
    setToDate("");
    setMinAmount("");
    setMaxAmount("");
    if (categoryFilter) router.setParams({ category: undefined });
  };

  const deleteItem = (tx: TransactionRecord) => {
    if (tx.transferId) {
      removeTransfer(tx.transferId);
      showToast("Transfer deleted.", "success");
    } else {
      removeTransaction(tx.id);
      showToast("Transaction deleted.", "success");
    }
    setSelected(null);
  };

  const editItem = (tx: TransactionRecord) => {
    setSelected(null);
    if (tx.transferId) {
      router.push(
        (tx.walletId ? `/wallet/${tx.walletId}` : "/wallet") as Href,
      );
      return;
    }
    router.push(`/add-transaction?id=${encodeURIComponent(tx.id)}&edit=1` as Href);
  };

  const emptyText =
    transactions.length === 0
      ? "No transactions yet."
      : "No transactions match these filters.";

  return (
    <View style={[styles.page, { backgroundColor: colors.bgApp }]}>
      <SafeAreaView edges={["left", "right"]} style={styles.safeArea}>
        <FlatList
          data={rows}
          keyExtractor={(item) => item.key}
          initialNumToRender={16}
          windowSize={8}
          style={styles.flex}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          ListHeaderComponent={
            <View style={styles.group}>
              <View style={styles.header}>
                <ThemedText style={[styles.title, { color: colors.text }]}>
                  Activity
                </ThemedText>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Open filters"
                  onPress={() => setFiltersOpen(true)}
                  hitSlop={8}
                >
                  <SlidersIcon color={filtersActive ? colors.green : colors.text} />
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
              </View>
              <View style={styles.filters}>
                {FILTERS.map((item) => {
                  const selectedChip = typeFilter === item.key;
                  return (
                    <Pressable
                      key={item.key}
                      accessibilityRole="button"
                      accessibilityState={{ selected: selectedChip }}
                      onPress={() => setTypeFilter(item.key)}
                      style={[
                        styles.chip,
                        { backgroundColor: selectedChip ? colors.green : colors.bgInner },
                      ]}
                    >
                      <ThemedText
                        style={{
                          color: selectedChip ? colors.onAccent : colors.text,
                          fontWeight: "700",
                        }}
                      >
                        {item.label}
                      </ThemedText>
                    </Pressable>
                  );
                })}
              </View>
              <ThemedText style={{ color: colors.muted, fontSize: 13 }}>
                {filtered.length} transaction{filtered.length === 1 ? "" : "s"}
                {filtersActive ? " match these filters" : ""}
              </ThemedText>
            </View>
          }
          ListEmptyComponent={
            <ThemedText style={[styles.empty, { color: colors.muted }]}>
              {emptyText}
            </ThemedText>
          }
          renderItem={({ item }) => {
            if (item.kind === "day") {
              return (
                <ThemedText style={[styles.day, { color: colors.muted }]}>
                  {item.label}
                </ThemedText>
              );
            }
            const tx = item.tx;
            const transfer = isTransfer(tx);
            const income = tx.type === "income";
            const detail = subtitle(tx, tx.walletId ? walletNameById.get(tx.walletId) : undefined);
            return (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${tx.title}, ${signedAmount(tx.amount, income, formatAmount)}`}
                onPress={() => setSelected(tx)}
                style={[
                  styles.row,
                  { backgroundColor: colors.bgCard, borderColor: colors.grid },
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
                  <ThemedText style={[styles.name, { color: colors.text }]} numberOfLines={1}>
                    {tx.title}
                  </ThemedText>
                  {detail ? (
                    <ThemedText style={[styles.detail, { color: colors.muted }]} numberOfLines={1}>
                      {transfer ? `Transfer · ${detail}` : detail}
                    </ThemedText>
                  ) : null}
                </View>
                <ThemedText
                  style={[
                    styles.amount,
                    { color: transfer ? colors.blue : income ? colors.green : colors.red },
                  ]}
                >
                  {signedAmount(tx.amount, income, formatAmount)}
                </ThemedText>
              </Pressable>
            );
          }}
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
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.modalRoot}>
        <Pressable style={styles.backdrop} onPress={onClose} />
        <View
          style={[
            styles.sheet,
            { backgroundColor: colors.bgCard, paddingBottom: Math.max(28, insets.bottom + 12), maxHeight: "80%" },
          ]}
        >
          <View style={styles.sheetHeader}>
            <ThemedText style={[styles.sheetTitle, { color: colors.text }]}>Filters</ThemedText>
            <Pressable accessibilityRole="button" onPress={onClear}>
              <ThemedText style={{ color: colors.green, fontWeight: "700" }}>Clear all</ThemedText>
            </Pressable>
          </View>
          <KeyboardScrollView contentContainerStyle={{ gap: 12 }} keyboardShouldPersistTaps="handled">
            <ThemedText style={{ color: colors.muted, fontWeight: "700" }}>Category</ThemedText>
            <View style={styles.filters}>
              <Choice
                label="Any"
                selected={!categoryChoice}
                onPress={() => setCategoryChoice("")}
              />
              {CATEGORY_CHOICES.map((name) => (
                <Choice
                  key={name}
                  label={name}
                  selected={categoryChoice === name}
                  onPress={() => setCategoryChoice(name)}
                />
              ))}
            </View>
            <ThemedText style={{ color: colors.muted, fontWeight: "700" }}>Wallet</ThemedText>
            <View style={styles.filters}>
              <Choice label="Any" selected={!walletFilter} onPress={() => setWalletFilter("")} />
              {wallets.map((wallet) => (
                <Choice
                  key={wallet.id}
                  label={wallet.name}
                  selected={walletFilter === wallet.id}
                  onPress={() => setWalletFilter(wallet.id)}
                />
              ))}
            </View>
            <KeyboardField
              value={fromDate}
              onChangeText={setFromDate}
              placeholder="From date YYYY-MM-DD"
              placeholderTextColor={colors.muted}
              accessibilityLabel="From date"
              autoCapitalize="none"
              style={[styles.searchInput, { color: colors.text, borderWidth: 1, borderColor: colors.grid, borderRadius: 12, paddingHorizontal: 12 }]}
            />
            <KeyboardField
              value={toDate}
              onChangeText={setToDate}
              placeholder="To date YYYY-MM-DD"
              placeholderTextColor={colors.muted}
              accessibilityLabel="To date"
              autoCapitalize="none"
              style={[styles.searchInput, { color: colors.text, borderWidth: 1, borderColor: colors.grid, borderRadius: 12, paddingHorizontal: 12 }]}
            />
            <KeyboardField
              value={minAmount}
              onChangeText={setMinAmount}
              placeholder="Minimum amount"
              placeholderTextColor={colors.muted}
              keyboardType="decimal-pad"
              accessibilityLabel="Minimum amount"
              style={[styles.searchInput, { color: colors.text, borderWidth: 1, borderColor: colors.grid, borderRadius: 12, paddingHorizontal: 12 }]}
            />
            <KeyboardField
              value={maxAmount}
              onChangeText={setMaxAmount}
              placeholder="Maximum amount"
              placeholderTextColor={colors.muted}
              keyboardType="decimal-pad"
              accessibilityLabel="Maximum amount"
              style={[styles.searchInput, { color: colors.text, borderWidth: 1, borderColor: colors.grid, borderRadius: 12, paddingHorizontal: 12 }]}
            />
          </KeyboardScrollView>
        </View>
      </View>
    </Modal>
  );
}

function Choice({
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
      style={[styles.chip, { backgroundColor: selected ? colors.green : colors.bgInner }]}
    >
      <ThemedText style={{ color: selected ? colors.onAccent : colors.text, fontWeight: "700" }}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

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
  const { wallets } = useWallets();
  const formatAmount = useCurrency().format;
  const income = transaction?.type === "income";
  const amountColor = income ? colors.green : colors.red;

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
              >
                <ThemedText style={{ color: colors.muted, fontSize: 22 }}>
                  ×
                </ThemedText>
              </Pressable>
            </View>

            <View style={styles.identity}>
              <CategoryIcon
                category={transaction.transferId ? "Transfer" : transaction.category}
                incoming={transaction.type === "income"}
                shape="circle"
                size={22}
                boxSize={52}
              />
              <View style={styles.identityCopy}>
                <ThemedText style={{ color: colors.muted, fontSize: 13 }}>
                  {transaction.transferId
                    ? "Transfer"
                    : income
                      ? "Income"
                      : "Expense"}
                </ThemedText>
                <ThemedText style={[styles.sheetName, { color: colors.text }]}>
                  {transaction.title}
                </ThemedText>
              </View>
            </View>

            <ThemedText style={[styles.sheetAmount, { color: amountColor }]}>
              {signedAmount(transaction.amount, Boolean(income), formatAmount)}
            </ThemedText>

            {transaction.reference ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Copy reference ${transaction.reference}`}
                onPress={() => {
                  Clipboard.setString(transaction.reference ?? "");
                  showToast("Reference copied.", "success");
                }}
              >
                <Detail label="Reference" value={transaction.reference} />
                <ThemedText style={{ color: colors.accent, fontWeight: "700" }}>Copy</ThemedText>
              </Pressable>
            ) : null}
            <Detail label="Date" value={formatLongDate(transaction.date)} />
            <Detail
              label="Wallet"
              value={
                wallets.find((wallet) => wallet.id === transaction.walletId)?.name ||
                "—"
              }
            />
            <Detail label="Payment" value={transaction.paymentMethod || "—"} />
            <Detail
              label="Note"
              value={transaction.description.trim() || "—"}
            />

            <Pressable
              accessibilityRole="button"
              onPress={onEdit}
              style={[styles.editButton, { backgroundColor: colors.green }]}
            >
              <ThemedText style={[styles.editText, { color: colors.onAccent }]}>
                {transaction.transferId ? "View wallet" : "Edit"}
              </ThemedText>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={onDelete}
              style={styles.deleteButton}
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
      <ThemedText style={{ color: colors.muted, fontSize: 13 }}>{label}</ThemedText>
      <ThemedText style={{ color: colors.text, fontSize: 16, fontWeight: "600" }}>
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
    gap: 16,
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
  filters: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    minHeight: 36,
    borderRadius: 999,
    paddingHorizontal: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  group: { gap: 8 },
  day: { fontSize: 13, fontWeight: "600", marginTop: 4 },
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
  empty: { textAlign: "center", paddingVertical: 28, fontSize: 14 },
  modalRoot: { flex: 1, justifyContent: "flex-end" },
  backdrop: { ...StyleSheet.absoluteFill },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 10,
    gap: 14,
  },
  handle: {
    alignSelf: "center",
    width: 42,
    height: 4,
    borderRadius: 999,
    marginBottom: 6,
  },
  sheetHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  sheetTitle: { fontSize: 20, fontWeight: "800" },
  identity: { flexDirection: "row", alignItems: "center", gap: 12 },
  identityCopy: { flex: 1, minWidth: 0, gap: 2 },
  sheetName: { fontSize: 18, fontWeight: "800" },
  sheetAmount: { fontSize: 34, lineHeight: 40, fontWeight: "800" },
  field: { gap: 2 },
  editButton: {
    minHeight: 52,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 6,
  },
  editText: { fontSize: 16, fontWeight: "700" },
  deleteButton: { alignItems: "center", paddingVertical: 6 },
});
