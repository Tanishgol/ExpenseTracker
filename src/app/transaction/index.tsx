import { useMemo, useState, type ReactNode } from "react";
import {
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useLocalSearchParams, type Href } from "expo-router";
import Svg, { Path } from "react-native-svg";
import { ThemedText } from "@/components/common/themed-text";
import { AppCard } from "@/components/ui/AppCard";
import { CategoryIcon } from "@/components/ui/CategoryIcon";
import { type TransactionItem } from "@/components/ui/TransactionRow";
import { useTransactions } from "@/store/transactions";
import {
  AppSpacing,
  BottomTabInset,
  formatINR,
  getCategoryColor,
} from "@/constants/theme";
import { useAppColors } from "@/hooks/theme-preference";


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

function FilterIcon({ color }: { color: string }) {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
      <Path
        d="M4 6h16M7 12h10M10 18h4"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
      />
    </Svg>
  );
}

function DownloadIcon({ color }: { color: string }) {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 4v12M12 16l-4-4M12 16l4-4M5 20h14"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function EditIcon({ color }: { color: string }) {
  return (
    <Svg width={15} height={15} viewBox="0 0 24 24" fill="none">
      <Path
        d="M4 20h4l11-11-4-4L4 16v4zM14 5l4 4"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function TrashIcon({ color }: { color: string }) {
  return (
    <Svg width={15} height={15} viewBox="0 0 24 24" fill="none">
      <Path
        d="M5 7h14M10 7V5h4v2M8 7l1 13h6l1-13"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function CategoryBadge({ category }: { category: string }) {
  const colors = useAppColors();
  const accent = getCategoryColor(category, colors);
  return (
    <View
      style={[
        styles.badge,
        { borderColor: `${accent}66`, backgroundColor: `${accent}18` },
      ]}
    >
      <ThemedText style={[styles.badgeText, { color: accent }]}>
        {category.toUpperCase()}
      </ThemedText>
    </View>
  );
}

function IconButton({
  children,
  onPress,
  backgroundColor,
  borderColor,
  accessibilityLabel,
}: {
  children: ReactNode;
  onPress: () => void;
  backgroundColor: string;
  borderColor: string;
  accessibilityLabel: string;
}) {
  return (
    <TouchableOpacity
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={[styles.iconButton, { backgroundColor, borderColor }]}
    >
      {children}
    </TouchableOpacity>
  );
}

function ActionButtons({
  labeled,
  onEdit,
  onDelete,
}: {
  labeled: boolean;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const colors = useAppColors();

  if (labeled) {
    return (
      <View style={styles.labeledActions}>
        <TouchableOpacity
          onPress={onEdit}
          style={[
            styles.labeledButton,
            { backgroundColor: colors.bgInner, borderColor: colors.grid },
          ]}
        >
          <EditIcon color={colors.text} />
          <ThemedText style={[styles.labeledText, { color: colors.text }]}>
            Edit
          </ThemedText>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={onDelete}
          style={[styles.labeledButton, { backgroundColor: colors.red }]}
        >
          <TrashIcon color={colors.onAccent} />
          <ThemedText style={[styles.labeledText, { color: colors.text }]}>
            Delete
          </ThemedText>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.iconActions}>
      <IconButton
        onPress={onEdit}
        backgroundColor={colors.bgInner}
        borderColor={colors.grid}
        accessibilityLabel="Edit transaction"
      >
        <EditIcon color={colors.text} />
      </IconButton>
      <IconButton
        onPress={onDelete}
        backgroundColor={colors.red}
        borderColor={colors.red}
        accessibilityLabel="Delete transaction"
      >
        <TrashIcon color={colors.onAccent} />
      </IconButton>
    </View>
  );
}

export default function TransactionScreen() {
  const colors = useAppColors();
  const { width } = useWindowDimensions();
  const [layoutWidth, setLayoutWidth] = useState(width);
  const pageWidth = layoutWidth || width;
  const isWide = pageWidth >= 900;
  const [query, setQuery] = useState("");
  const { listItems, removeTransaction } = useTransactions();
  const params = useLocalSearchParams<{ category?: string | string[] }>();
  const categoryFilter =
    typeof params.category === "string"
      ? params.category
      : params.category?.[0];

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return listItems.filter((tx) => {
      if (categoryFilter && tx.category !== categoryFilter) return false;
      if (!needle) return true;
      return [tx.name, tx.description ?? "", tx.category, tx.date]
        .join(" ")
        .toLowerCase()
        .includes(needle);
    });
  }, [listItems, query, categoryFilter]);

  const clearCategoryFilter = () => {
    router.setParams({ category: undefined });
  };

  const editItem = () => router.push("/add-transaction" as Href);
  const deleteItem = (item: TransactionItem) => {
    if (!item.id) return;
    const confirmed =
      typeof window === "undefined" || window.confirm(`Remove ${item.name}?`);
    if (!confirmed) return;
    removeTransaction(item.id);
  };

  return (
    <View
      style={[styles.page, { backgroundColor: colors.bgApp }]}
      onLayout={(event) => setLayoutWidth(event.nativeEvent.layout.width)}
    >
      <SafeAreaView edges={["left", "right"]} style={styles.safeArea}>
        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            isWide && styles.scrollContentWide,
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View style={[styles.toolbar, isWide && styles.toolbarWide]}>
            <View style={[styles.heading, !isWide && styles.headingCenter]}>
              <ThemedText style={[styles.title, { color: colors.text }]}>
                Transactions
              </ThemedText>
              <ThemedText style={[styles.subtitle, { color: colors.muted }]}>
                {categoryFilter
                  ? `Showing ${categoryFilter} transactions`
                  : "Manage and track your financial history"}
              </ThemedText>
            </View>

            <View style={[styles.controls, isWide && styles.controlsWide]}>
              <View
                style={[
                  styles.searchWrap,
                  {
                    backgroundColor: colors.bgInner,
                    borderColor: colors.grid,
                  },
                  isWide && styles.searchWrapWide,
                ]}
              >
                <SearchIcon color={colors.muted} />
                <TextInput
                  value={query}
                  onChangeText={setQuery}
                  placeholder="Search transactions..."
                  placeholderTextColor={colors.muted}
                  style={[styles.searchInput, { color: colors.text }]}
                />
              </View>
              <View style={styles.controlButtons}>
                <IconButton
                  onPress={() => undefined}
                  backgroundColor={colors.bgCard}
                  borderColor={colors.grid}
                  accessibilityLabel="Filter transactions"
                >
                  <FilterIcon color={colors.text} />
                </IconButton>
                <IconButton
                  onPress={() => undefined}
                  backgroundColor={colors.bgCard}
                  borderColor={colors.grid}
                  accessibilityLabel="Export transactions"
                >
                  <DownloadIcon color={colors.text} />
                </IconButton>
                <TouchableOpacity
                  style={[
                    styles.addButton,
                    { backgroundColor: colors.green },
                    isWide && styles.addButtonWide,
                  ]}
                  onPress={() => router.push("/add-transaction" as Href)}
                >
                  <ThemedText
                    style={[styles.addButtonText, { color: colors.onAccent }]}
                  >
                    + Add Transaction
                  </ThemedText>
                </TouchableOpacity>
              </View>
            </View>
          </View>

          {categoryFilter ? (
            <TouchableOpacity
              onPress={clearCategoryFilter}
              style={[
                styles.filterChip,
                {
                  backgroundColor: colors.bgInner,
                  borderColor: colors.grid,
                },
              ]}
              accessibilityRole="button"
              accessibilityLabel={`Clear ${categoryFilter} filter`}
            >
              <ThemedText style={{ color: colors.text, fontWeight: "600" }}>
                {categoryFilter}
              </ThemedText>
              <ThemedText style={{ color: colors.muted }}>Clear</ThemedText>
            </TouchableOpacity>
          ) : null}

          {filtered.length === 0 ? (
            <AppCard style={styles.emptyCard}>
              <ThemedText style={[styles.emptyText, { color: colors.muted }]}>
                {listItems.length === 0
                  ? "No transactions yet."
                  : categoryFilter
                    ? `No ${categoryFilter} transactions yet.`
                    : "No transactions match your search."}
              </ThemedText>
            </AppCard>
          ) : isWide ? (
            <AppCard style={styles.tableCard}>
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
                <ThemedText
                  style={[
                    styles.tableHeadText,
                    styles.colActions,
                    { color: colors.muted },
                  ]}
                >
                  ACTIONS
                </ThemedText>
              </View>
              {filtered.map((tx) => {
                const isIncome = tx.amount > 0;
                return (
                  <View
                    key={tx.id}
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
                        style={[styles.tableTitle, { color: colors.text }]}
                        numberOfLines={1}
                      >
                        {tx.name}
                      </ThemedText>
                    </View>
                    <ThemedText
                      style={[
                        styles.colDesc,
                        styles.tableMuted,
                        { color: colors.muted },
                      ]}
                      numberOfLines={1}
                    >
                      {tx.description}
                    </ThemedText>
                    <View style={styles.colCat}>
                      <CategoryBadge category={tx.category} />
                    </View>
                    <ThemedText
                      style={[
                        styles.colDate,
                        styles.tableMuted,
                        { color: colors.muted },
                      ]}
                    >
                      {tx.date}
                    </ThemedText>
                    <ThemedText
                      style={[
                        styles.colAmount,
                        styles.tableAmount,
                        { color: isIncome ? colors.green : colors.red },
                      ]}
                    >
                      {isIncome ? "+" : "-"}
                      {formatINR(tx.amount)}
                    </ThemedText>
                    <View style={styles.colActions}>
                      <ActionButtons
                        labeled={false}
                        onEdit={editItem}
                        onDelete={() => deleteItem(tx)}
                      />
                    </View>
                  </View>
                );
              })}
            </AppCard>
          ) : (
            <View style={styles.cardList}>
              {filtered.map((tx) => {
                const isIncome = tx.amount > 0;
                const accent = isIncome ? colors.green : colors.red;
                return (
                  <View
                    key={tx.id}
                    style={[
                      styles.mobileCard,
                      {
                        backgroundColor: isIncome
                          ? colors.incomeTint
                          : colors.bgCard,
                        borderColor: colors.grid,
                        borderLeftColor: accent,
                      },
                    ]}
                  >
                    <View style={styles.mobileTop}>
                      <View style={styles.mobileTitleRow}>
                        <CategoryIcon
                          category={tx.category}
                          size={16}
                          boxSize={36}
                        />
                        <View style={styles.mobileCopy}>
                          <ThemedText
                            style={[styles.mobileName, { color: colors.text }]}
                            numberOfLines={2}
                          >
                            {tx.name}
                          </ThemedText>
                          <ThemedText
                            style={[styles.mobileDate, { color: colors.muted }]}
                          >
                            {tx.date.toUpperCase()}
                          </ThemedText>
                        </View>
                      </View>
                      <ThemedText
                        style={[styles.mobileAmount, { color: accent }]}
                      >
                        {isIncome ? "+" : "-"}
                        {formatINR(tx.amount)}
                      </ThemedText>
                    </View>
                    {tx.description ? (
                      <ThemedText
                        style={[styles.mobileDesc, { color: colors.muted }]}
                      >
                        {tx.description}
                      </ThemedText>
                    ) : null}
                    <View style={styles.mobileFooter}>
                      <CategoryBadge category={tx.category} />
                      <ActionButtons
                        labeled
                        onEdit={editItem}
                        onDelete={() => deleteItem(tx)}
                      />
                    </View>
                  </View>
                );
              })}
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  safeArea: { flex: 1 },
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
  toolbar: { gap: 14 },
  toolbarWide: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    gap: 16,
  },
  heading: { gap: 2, flexShrink: 1 },
  headingCenter: { alignItems: "center" },
  title: { fontSize: 24, fontWeight: "700" },
  subtitle: { fontSize: 13 },
  controls: { gap: 10 },
  controlsWide: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    justifyContent: "flex-end",
    gap: 10,
  },
  filterChip: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  searchWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    minHeight: 44,
  },
  searchWrapWide: { width: 240, flexGrow: 0 },
  searchInput: {
    flex: 1,
    fontSize: 14,
    paddingVertical: 8,
  },
  controlButtons: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  iconButton: {
    width: 44,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  addButton: {
    minHeight: 44,
    borderRadius: 12,
    paddingHorizontal: 14,
    alignItems: "center",
    justifyContent: "center",
    flex: 1,
  },
  addButtonWide: { flex: 0 },
  addButtonText: { fontSize: 14, fontWeight: "700" },
  emptyCard: { padding: 24, alignItems: "center" },
  emptyText: { fontSize: 14 },
  tableCard: { padding: 0, overflow: "hidden", borderRadius: 16 },
  tableHead: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    paddingHorizontal: 14,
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
    paddingHorizontal: 14,
    borderBottomWidth: 1,
  },
  tableTitleCell: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  tableTitle: { fontSize: 13, fontWeight: "700", flex: 1, minWidth: 0 },
  tableMuted: { fontSize: 12 },
  tableAmount: { fontSize: 13, fontWeight: "700", textAlign: "right" },
  colTitle: { flex: 1.4, minWidth: 0, paddingRight: 8 },
  colDesc: { flex: 1.5, minWidth: 0, paddingRight: 8 },
  colCat: { flex: 0.9, minWidth: 0, paddingRight: 8 },
  colDate: { flex: 0.8, minWidth: 0, paddingRight: 8 },
  colAmount: { flex: 0.7, minWidth: 0, paddingRight: 8 },
  colActions: { width: 88, alignItems: "flex-end" },
  badge: {
    alignSelf: "flex-start",
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  badgeText: { fontSize: 10, fontWeight: "700", letterSpacing: 0.4 },
  iconActions: { flexDirection: "row", gap: 6 },
  labeledActions: { flexDirection: "row", gap: 8 },
  labeledButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "transparent",
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  labeledText: { fontSize: 13, fontWeight: "700" },
  cardList: { gap: 12 },
  mobileCard: {
    borderRadius: 16,
    borderWidth: 1,
    borderLeftWidth: 4,
    paddingVertical: 14,
    paddingHorizontal: 14,
    gap: 12,
    overflow: "hidden",
  },
  mobileTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 12,
  },
  mobileTitleRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    flex: 1,
    minWidth: 0,
  },
  mobileCopy: { flex: 1, minWidth: 0, gap: 3 },
  mobileName: { fontSize: 16, fontWeight: "700" },
  mobileDate: { fontSize: 11, fontWeight: "600", letterSpacing: 0.5 },
  mobileAmount: { fontSize: 16, fontWeight: "700", marginTop: 2 },
  mobileDesc: { fontSize: 14, lineHeight: 20 },
  mobileFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    flexWrap: "wrap",
  },
});
