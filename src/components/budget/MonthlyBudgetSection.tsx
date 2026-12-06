import {
  AmountField,
  Notice,
  PillButton,
  StatusChip,
} from "@/components/budget/shared";
import { ThemedText } from "@/components/common/themed-text";
import { AppCard } from "@/components/ui/AppCard";
import { CategoryIcon } from "@/components/ui/CategoryIcon";
import { FormField } from "@/components/forms/FormField";
import { FormSheet } from "@/components/forms/FormSheet";
import { ProgressBar } from "@/components/ui/ProgressBar";
import {
  TransactionRow,
  type TransactionItem,
} from "@/components/ui/TransactionRow";
import { getBudgetColor } from "@/constants/theme";
import { useCurrency } from "@/hooks/use-currency";
import { useAppColors } from "@/hooks/theme-preference";
import {
  currentMonthKey,
  formatDisplayDate,
  formatMonthLabel,
  formatMonthName,
  shiftMonthKey,
} from "@/utils/dates";
import { parseAmount, sanitizeAmount, usagePercent } from "@/utils/money";
import { useBudget, useMonthlyBudget } from "@/store/budget";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { KeyboardScrollView } from "@/components/forms/keyboard-scroll";

type Category = ReturnType<typeof useMonthlyBudget>["categories"][number];
type Status = "over" | "near" | "ok" | "none";
type Filter = "all" | "over" | "near" | "ok";
type Sort = "spend" | "used" | "name";

const NEAR_LIMIT = 80;
const FILTERS: { key: Filter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "over", label: "Over" },
  { key: "near", label: "Near" },
  { key: "ok", label: "On track" },
];
const SORTS: { key: Sort; label: string }[] = [
  { key: "spend", label: "Spend" },
  { key: "used", label: "% used" },
  { key: "name", label: "A–Z" },
];

function toItem(tx: {
  id: string;
  title: string;
  category: string;
  amount: number;
  date: string;
  description: string;
  type: "expense" | "income";
}): TransactionItem {
  return {
    id: tx.id,
    name: tx.title,
    category: tx.category,
    amount: tx.type === "income" ? tx.amount : -tx.amount,
    date: formatDisplayDate(tx.date),
    description: tx.description || undefined,
  };
}

function statusOf(item: Category): Status {
  if (item.limit <= 0) return "none";
  if (item.spent > item.limit) return "over";
  if ((item.spent / item.limit) * 100 >= NEAR_LIMIT) return "near";
  return "ok";
}

const isUnused = (item: Category) => item.limit <= 0 && item.spent <= 0;

export function MonthlyBudgetSection() {
  const colors = useAppColors();
  const formatINR = useCurrency().format;
  const { setMonthlyBudget, setCategoryLimit, copyInheritedLimits } =
    useBudget();
  const [monthKey, setMonthKey] = useState(currentMonthKey());
  const [now] = useState(() => new Date());
  const month = useMonthlyBudget(monthKey);

  const [notice, setNotice] = useState<{
    kind: "success" | "error";
    text: string;
  } | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [sort, setSort] = useState<Sort>("spend");
  const [showUnused, setShowUnused] = useState(false);

  // Total budget sheet
  const [budgetOpen, setBudgetOpen] = useState(false);
  const [budgetDraft, setBudgetDraft] = useState("");
  const [budgetError, setBudgetError] = useState("");

  // Category sheet (details + inline edit)
  const [sheetOpen, setSheetOpen] = useState(false);
  const [categoryName, setCategoryName] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [categoryDraft, setCategoryDraft] = useState("");
  const [categoryError, setCategoryError] = useState("");

  // Edit-all sheet
  const [allOpen, setAllOpen] = useState(false);
  const [allDrafts, setAllDrafts] = useState<Record<string, string>>({});
  const [allErrors, setAllErrors] = useState<Record<string, boolean>>({});

  const isCurrentMonth = monthKey === currentMonthKey();
  const progress = usagePercent(month.spent, month.monthlyBudget);
  const overBudget = month.remaining < 0;

  // Pace: where spending "should" be if it were even across the month.
  const daysInMonth = new Date(
    now.getFullYear(),
    now.getMonth() + 1,
    0,
  ).getDate();
  const day = now.getDate();
  const daysLeft = daysInMonth - day + 1;
  const paceMark = (day / daysInMonth) * 100;
  const perDay = month.remaining > 0 ? month.remaining / daysLeft : 0;
  const showPace = isCurrentMonth && month.monthlyBudget > 0;
  const paceDiff = progress - paceMark;
  const paceLabel = overBudget
    ? "Over budget"
    : paceDiff > 5
      ? "Spending ahead of pace"
      : paceDiff < -5
        ? "Under pace"
        : "On pace";
  const paceColor = overBudget || paceDiff > 5 ? colors.red : colors.green;

  const plannedSavings = month.income - month.monthlyBudget;

  // Categories
  const rows = month.categories.map((item) => ({
    item,
    status: statusOf(item),
    percent: item.limit > 0 ? usagePercent(item.spent, item.limit) : 0,
  }));
  const active = rows.filter((r) => !isUnused(r.item));
  const unused = rows.filter((r) => isUnused(r.item));
  const attention = active
    .filter((r) => r.status === "over" || r.status === "near")
    .sort((a, b) => b.percent - a.percent);
  const counts = {
    over: active.filter((r) => r.status === "over").length,
    near: active.filter((r) => r.status === "near").length,
    ok: active.filter((r) => r.status === "ok").length,
  };
  const visible = active
    .filter((r) => filter === "all" || r.status === filter)
    .sort((a, b) => {
      if (sort === "spend") return b.item.spent - a.item.spent;
      if (sort === "used") return b.percent - a.percent;
      return a.item.name.localeCompare(b.item.name);
    });

  const selected =
    month.categories.find((item) => item.name === categoryName) ?? null;
  const selectedPercent = selected
    ? selected.limit > 0
      ? usagePercent(selected.spent, selected.limit)
      : 0
    : 0;

  const cycleSort = () => {
    const index = SORTS.findIndex((s) => s.key === sort);
    setSort(SORTS[(index + 1) % SORTS.length].key);
  };

  const openBudget = () => {
    setBudgetDraft(String(month.monthlyBudget));
    setBudgetError("");
    setNotice(null);
    setBudgetOpen(true);
  };

  const saveBudget = () => {
    const amount = parseAmount(budgetDraft);
    if (amount == null) {
      setBudgetError("Enter a monthly budget greater than zero.");
      return;
    }
    setMonthlyBudget(amount, monthKey);
    setBudgetOpen(false);
    setNotice({
      kind: "success",
      text: `${formatMonthName(monthKey)} budget updated.`,
    });
  };

  const openCategory = (name: string, startEditing = false) => {
    const current = month.categories.find((item) => item.name === name);
    setCategoryName(name);
    setCategoryDraft(current && current.limit > 0 ? String(current.limit) : "");
    setCategoryError("");
    setEditing(startEditing);
    setNotice(null);
    setSheetOpen(true);
  };

  const saveCategory = () => {
    const amount = parseAmount(categoryDraft);
    if (!categoryName || amount == null) {
      setCategoryError("Enter a category limit greater than zero.");
      return;
    }
    setCategoryLimit(categoryName, amount, monthKey);
    setSheetOpen(false);
    setNotice({
      kind: "success",
      text: `${categoryName} limit updated for ${formatMonthName(monthKey)}.`,
    });
  };

  const openAll = () => {
    const drafts: Record<string, string> = {};
    month.categories.forEach((item) => {
      drafts[item.name] = item.limit > 0 ? String(item.limit) : "";
    });
    setAllDrafts(drafts);
    setAllErrors({});
    setNotice(null);
    setAllOpen(true);
  };

  const saveAll = () => {
    const errors: Record<string, boolean> = {};
    const updates: { name: string; amount: number }[] = [];
    month.categories.forEach((item) => {
      const raw = (allDrafts[item.name] ?? "").trim();
      if (!raw) return;
      const amount = parseAmount(raw);
      if (amount == null) {
        errors[item.name] = true;
        return;
      }
      if (amount !== item.limit) updates.push({ name: item.name, amount });
    });
    setAllErrors(errors);
    if (Object.keys(errors).length > 0) return;
    updates.forEach((u) => setCategoryLimit(u.name, u.amount, monthKey));
    setAllOpen(false);
    setNotice({
      kind: "success",
      text:
        updates.length === 0
          ? "No changes to save."
          : `${updates.length} ${updates.length === 1 ? "limit" : "limits"} updated for ${formatMonthName(monthKey)}.`,
    });
  };

  const copyFromEarlier = () => {
    if (!month.inheritedFrom) return;
    copyInheritedLimits(monthKey);
    setNotice({
      kind: "success",
      text: `Copied ${formatMonthName(month.inheritedFrom)}'s limits to ${formatMonthName(monthKey)}.`,
    });
  };

  return (
    <View style={styles.wrap}>
      {/* Month switcher */}
      <View style={styles.monthRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Previous month"
          onPress={() => setMonthKey((key) => shiftMonthKey(key, -1))}
          style={styles.navButton}
        >
          <ThemedText style={[styles.navText, { color: colors.green }]}>
            ‹
          </ThemedText>
        </Pressable>
        <View style={styles.monthCenter}>
          <ThemedText style={[styles.monthLabel, { color: colors.text }]}>
            {formatMonthLabel(monthKey)}
          </ThemedText>
          {!isCurrentMonth ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Go to current month"
              onPress={() => setMonthKey(currentMonthKey())}
              hitSlop={8}
              style={[styles.todayPill, { borderColor: colors.green }]}
            >
              <ThemedText style={[styles.todayText, { color: colors.green }]}>
                Today
              </ThemedText>
            </Pressable>
          ) : null}
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Next month"
          onPress={() => setMonthKey((key) => shiftMonthKey(key, 1))}
          style={styles.navButton}
        >
          <ThemedText style={[styles.navText, { color: colors.green }]}>
            ›
          </ThemedText>
        </Pressable>
      </View>

      {month.inheritedFrom && !month.hasOwnPlan ? (
        <View
          style={[
            styles.inheritRow,
            { backgroundColor: colors.bgInner, borderColor: colors.grid },
          ]}
        >
          <ThemedText style={[styles.inheritText, { color: colors.muted }]}>
            {`Using ${formatMonthName(month.inheritedFrom)}'s limits`}
          </ThemedText>
          <PillButton
            label={`Copy from ${formatMonthName(month.inheritedFrom)}`}
            onPress={copyFromEarlier}
          />
        </View>
      ) : null}

      {notice ? <Notice kind={notice.kind} text={notice.text} /> : null}

      {/* Hero: one number first */}
      <AppCard style={styles.hero}>
        <View style={styles.heroTop}>
          <View style={styles.heroCopy}>
            <ThemedText style={[styles.caption, { color: colors.muted }]}>
              {overBudget ? "Over budget by" : "Left to spend"}
            </ThemedText>
            <View style={styles.heroValueRow}>
              <ThemedText
                style={[
                  styles.heroValue,
                  { color: overBudget ? colors.red : colors.text },
                ]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.7}
              >
                {formatINR(Math.abs(month.remaining))}
              </ThemedText>
              <ThemedText style={[styles.heroOf, { color: colors.muted }]}>
                of {formatINR(month.monthlyBudget)}
              </ThemedText>
            </View>
          </View>
          <PillButton label="Edit budget" onPress={openBudget} tone="primary" />
        </View>

        <View
          style={styles.barWrap}
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel="Monthly budget"
          accessibilityValue={{
            min: 0,
            max: 100,
            now: Math.min(100, Math.round(progress)),
          }}
        >
          <ProgressBar
            percentage={progress}
            color={getBudgetColor(progress)}
            height={8}
          />
          {showPace ? (
            <View
              pointerEvents="none"
              style={[
                styles.paceMark,
                {
                  left: `${Math.min(100, paceMark)}%` as `${number}%`,
                  backgroundColor: colors.text,
                },
              ]}
            />
          ) : null}
        </View>

        <View style={styles.metaRow}>
          <ThemedText style={[styles.meta, { color: colors.muted }]}>
            {Math.round(progress)}% used
          </ThemedText>
          {showPace ? (
            <ThemedText
              style={[styles.meta, { color: paceColor, fontWeight: "700" }]}
            >
              {paceLabel}
            </ThemedText>
          ) : null}
        </View>

        {showPace && !overBudget ? (
          <ThemedText style={[styles.meta, { color: colors.muted }]}>
            {daysLeft} {daysLeft === 1 ? "day" : "days"} left ·{" "}
            {formatINR(Math.round(perDay))} per day
          </ThemedText>
        ) : null}

        <View style={[styles.divider, { backgroundColor: colors.grid }]} />

        <View style={styles.splitRow}>
          <View style={styles.splitCell}>
            <ThemedText style={[styles.caption, { color: colors.muted }]}>
              Income
            </ThemedText>
            <ThemedText style={[styles.splitValue, { color: colors.text }]}>
              {formatINR(month.income)}
            </ThemedText>
          </View>
          <View style={styles.splitCell}>
            <ThemedText style={[styles.caption, { color: colors.muted }]}>
              Planned savings
            </ThemedText>
            <ThemedText
              style={[
                styles.splitValue,
                { color: plannedSavings < 0 ? colors.red : colors.green },
              ]}
            >
              {plannedSavings < 0 ? "-" : ""}
              {formatINR(Math.abs(plannedSavings))}
            </ThemedText>
          </View>
        </View>
      </AppCard>

      {/* Needs attention */}
      {attention.length > 0 ? (
        <View style={styles.attention}>
          <ThemedText style={[styles.heading, { color: colors.text }]}>
            Needs attention
          </ThemedText>
          <View style={styles.attentionRow}>
            {attention.map(({ item, percent }) => {
              const tone = getBudgetColor(percent);
              return (
                <Pressable
                  key={item.name}
                  accessibilityRole="button"
                  accessibilityLabel={`${item.name}, ${Math.round(percent)} percent used`}
                  onPress={() => openCategory(item.name)}
                  style={[
                    styles.attentionChip,
                    { borderColor: tone, backgroundColor: colors.bgInner },
                  ]}
                >
                  <CategoryIcon category={item.name} size={12} boxSize={22} />
                  <ThemedText style={[styles.attentionText, { color: tone }]}>
                    {item.name} {Math.round(percent)}%
                  </ThemedText>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : null}

      {/* Categories header: title, sort, edit all */}
      <View style={styles.listHeader}>
        <ThemedText style={[styles.heading, { color: colors.text }]}>
          Categories
        </ThemedText>
        <View style={styles.listActions}>
          <PillButton
            label={`Sort: ${SORTS.find((s) => s.key === sort)?.label}`}
            onPress={cycleSort}
          />
          <PillButton label="Edit all" onPress={openAll} />
        </View>
      </View>

      {/* Filter chips */}
      <View style={styles.filterRow}>
        {FILTERS.map(({ key, label }) => {
          const selectedFilter = filter === key;
          const count = key === "all" ? 0 : counts[key];
          return (
            <Pressable
              key={key}
              accessibilityRole="button"
              accessibilityState={{ selected: selectedFilter }}
              onPress={() => setFilter(key)}
              hitSlop={4}
              style={[
                styles.filterChip,
                {
                  backgroundColor: colors.bgInner,
                  borderColor: selectedFilter ? colors.green : colors.grid,
                },
              ]}
            >
              <ThemedText
                style={[
                  styles.filterText,
                  { color: selectedFilter ? colors.green : colors.muted },
                ]}
              >
                {label}
                {count > 0 ? ` ${count}` : ""}
              </ThemedText>
            </Pressable>
          );
        })}
      </View>

      {/* Compact category list */}
      <AppCard style={styles.listCard}>
        {visible.length === 0 ? (
          <ThemedText style={[styles.empty, { color: colors.muted }]}>
            No categories match this filter.
          </ThemedText>
        ) : (
          visible.map(({ item, status, percent }, index) => (
            <CategoryRow
              key={item.name}
              item={item}
              status={status}
              percent={percent}
              last={
                index === visible.length - 1 &&
                !(filter === "all" && unused.length > 0)
              }
              onPress={() => openCategory(item.name)}
            />
          ))
        )}

        {filter === "all" && unused.length > 0 ? (
          <>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: showUnused }}
              onPress={() => setShowUnused((v) => !v)}
              style={[
                styles.unusedToggle,
                !showUnused && { borderTopWidth: StyleSheet.hairlineWidth },
                { borderTopColor: colors.grid },
              ]}
            >
              <ThemedText style={{ color: colors.muted, fontWeight: "600" }}>
                {unused.length} unused{" "}
                {unused.length === 1 ? "category" : "categories"}
              </ThemedText>
              <ThemedText style={{ color: colors.muted }}>
                {showUnused ? "Hide" : "Show"}
              </ThemedText>
            </Pressable>
            {showUnused
              ? unused.map(({ item, status, percent }, index) => (
                  <CategoryRow
                    key={item.name}
                    item={item}
                    status={status}
                    percent={percent}
                    last={index === unused.length - 1}
                    onPress={() => openCategory(item.name, true)}
                  />
                ))
              : null}
          </>
        ) : null}
      </AppCard>

      {/* Total budget sheet */}
      <FormSheet
        visible={budgetOpen}
        title={`Edit ${formatMonthLabel(monthKey)} Budget`}
        onClose={() => setBudgetOpen(false)}
      >
        <FormField label="Monthly budget" required error={budgetError}>
          <AmountField
            value={budgetDraft}
            onChange={(value) => {
              setBudgetDraft(sanitizeAmount(value));
              setBudgetError("");
            }}
            placeholder="Enter monthly budget"
            error={Boolean(budgetError)}
          />
        </FormField>
        <PillButton label="Save budget" tone="primary" onPress={saveBudget} />
      </FormSheet>

      {/* Category sheet: details, with inline edit */}
      <FormSheet
        visible={sheetOpen}
        title={
          editing
            ? `Edit ${categoryName ?? "Category"} · ${formatMonthName(monthKey)}`
            : `${selected?.name ?? "Category"} · ${formatMonthName(monthKey)}`
        }
        onClose={() => setSheetOpen(false)}
      >
        {editing ? (
          <>
            <FormField label="Monthly limit" required error={categoryError}>
              <AmountField
                value={categoryDraft}
                onChange={(value) => {
                  setCategoryDraft(sanitizeAmount(value));
                  setCategoryError("");
                }}
                placeholder="Enter category limit"
                error={Boolean(categoryError)}
              />
            </FormField>
            <View style={styles.sheetActions}>
              <PillButton
                label="Save limit"
                tone="primary"
                onPress={saveCategory}
              />
              <PillButton label="Cancel" onPress={() => setEditing(false)} />
            </View>
          </>
        ) : selected ? (
          <>
            <View style={styles.statGrid}>
              <Stat
                label="Monthly limit"
                value={
                  selected.limit > 0 ? formatINR(selected.limit) : "Not set"
                }
              />
              <Stat label="Spent" value={formatINR(selected.spent)} />
              {selected.limit > 0 ? (
                <Stat
                  label={
                    selected.spent > selected.limit ? "Over by" : "Remaining"
                  }
                  value={formatINR(Math.abs(selected.limit - selected.spent))}
                  tone={selected.spent > selected.limit ? "danger" : "ok"}
                />
              ) : null}
            </View>
            {selected.limit > 0 ? (
              <View
                accessible
                accessibilityRole="progressbar"
                accessibilityLabel={`${selected.name} budget`}
                accessibilityValue={{
                  min: 0,
                  max: 100,
                  now: Math.min(100, Math.round(selectedPercent)),
                }}
                style={styles.sheetBar}
              >
                <ProgressBar
                  percentage={selectedPercent}
                  color={getBudgetColor(selectedPercent)}
                  height={8}
                />
                <StatusChip percent={selectedPercent} />
              </View>
            ) : null}
            <PillButton
              label={selected.limit > 0 ? "Edit limit" : "Set limit"}
              tone="primary"
              onPress={() => setEditing(true)}
            />
            <ThemedText style={[styles.heading, { color: colors.text }]}>
              Recent transactions
            </ThemedText>
            {selected.recent.length === 0 ? (
              <ThemedText style={{ color: colors.muted }}>
                No transactions in this category for{" "}
                {formatMonthLabel(monthKey)}.
              </ThemedText>
            ) : (
              selected.recent.map((tx) => (
                <TransactionRow key={tx.id} tx={toItem(tx)} variant="compact" />
              ))
            )}
          </>
        ) : null}
      </FormSheet>

      {/* Edit all limits */}
      <FormSheet
        visible={allOpen}
        title={`Edit all limits · ${formatMonthName(monthKey)}`}
        onClose={() => setAllOpen(false)}
        scroll={false}
        footer={
          <PillButton label="Save limits" tone="primary" onPress={saveAll} />
        }
      >
        <KeyboardScrollView
          style={styles.allScroll}
          bottomOffset={72}
          nestedScrollEnabled
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.allList}>
            {month.categories.map((item) => (
              <View key={item.name} style={styles.allRow}>
                <View style={styles.allLabel}>
                  <CategoryIcon category={item.name} size={14} boxSize={30} />
                  <ThemedText
                    style={{ color: colors.text, fontWeight: "600" }}
                    numberOfLines={1}
                  >
                    {item.name}
                  </ThemedText>
                </View>
                <View style={styles.allField}>
                  <AmountField
                    value={allDrafts[item.name] ?? ""}
                    onChange={(value) => {
                      setAllDrafts((d) => ({
                        ...d,
                        [item.name]: sanitizeAmount(value),
                      }));
                      setAllErrors((e) => ({ ...e, [item.name]: false }));
                    }}
                    placeholder="No limit"
                    error={Boolean(allErrors[item.name])}
                  />
                </View>
              </View>
            ))}
          </View>
        </KeyboardScrollView>
      </FormSheet>
    </View>
  );
}

function CategoryRow({
  item,
  status,
  percent,
  last,
  onPress,
}: {
  item: Category;
  status: Status;
  percent: number;
  last: boolean;
  onPress: () => void;
}) {
  const colors = useAppColors();
  const formatINR = useCurrency().format;
  const unused = isUnused(item);
  const noLimit = item.limit <= 0;
  const tone = getBudgetColor(percent);

  let right: string;
  let rightColor: string = colors.text;
  if (unused) {
    right = "Set limit";
    rightColor = colors.muted;
  } else if (noLimit) {
    right = `${formatINR(item.spent)} spent`;
  } else if (status === "over") {
    right = `${formatINR(item.spent - item.limit)} over`;
    rightColor = colors.red;
  } else {
    right = `${formatINR(item.limit - item.spent)} left`;
    if (status === "near") rightColor = tone;
  }

  const flag =
    status === "over" ? "Over limit" : status === "near" ? "Near limit" : null;

  const label = unused
    ? `${item.name}, no limit set`
    : noLimit
      ? `${item.name}, ${right}, no limit set`
      : `${item.name}, ${Math.round(percent)} percent used, ${right}`;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={[
        styles.row,
        !last && {
          borderBottomWidth: StyleSheet.hairlineWidth,
          borderBottomColor: colors.grid,
        },
      ]}
    >
      <View style={styles.rowTop}>
        <CategoryIcon category={item.name} size={14} boxSize={32} />
        <View style={styles.rowName}>
          <ThemedText
            style={{ color: colors.text, fontWeight: "700" }}
            numberOfLines={1}
          >
            {item.name}
          </ThemedText>
          {flag ? (
            <ThemedText
              style={[
                styles.flag,
                { color: status === "over" ? colors.red : tone },
              ]}
            >
              {flag}
            </ThemedText>
          ) : null}
        </View>
        <ThemedText style={[styles.rowRight, { color: rightColor }]}>
          {right}
        </ThemedText>
      </View>
      {!noLimit ? (
        <ProgressBar percentage={percent} color={tone} height={6} />
      ) : null}
    </Pressable>
  );
}

function Stat({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: "ok" | "danger";
}) {
  const colors = useAppColors();
  return (
    <View style={styles.stat}>
      <ThemedText style={{ color: colors.muted, fontSize: 12 }}>
        {label}
      </ThemedText>
      <ThemedText
        style={{
          color: tone === "danger" ? colors.red : colors.text,
          fontSize: 16,
          fontWeight: "700",
        }}
      >
        {value}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },

  monthRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  navButton: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  navText: { fontSize: 28, lineHeight: 32, fontWeight: "700" },
  monthCenter: { flexDirection: "row", alignItems: "center", gap: 8 },
  monthLabel: { fontSize: 16, fontWeight: "700" },
  todayPill: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 2,
  },
  todayText: { fontSize: 12, fontWeight: "700" },
  inheritRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  inheritText: { flex: 1, minWidth: 140, fontSize: 13, fontWeight: "600" },

  hero: { padding: 16, gap: 10, borderRadius: 16 },
  heroTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 8,
  },
  heroCopy: { flex: 1, minWidth: 0, gap: 2 },
  heroValueRow: { flexDirection: "row", alignItems: "baseline", gap: 8 },
  heroValue: { fontSize: 30, lineHeight: 36, fontWeight: "800", flexShrink: 1 },
  heroOf: { fontSize: 13 },
  caption: { fontSize: 12, fontWeight: "600" },
  barWrap: { justifyContent: "center" },
  paceMark: {
    position: "absolute",
    top: -3,
    width: 2,
    height: 14,
    borderRadius: 1,
  },
  metaRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  meta: { fontSize: 12, lineHeight: 16 },
  divider: { height: StyleSheet.hairlineWidth },
  splitRow: { flexDirection: "row", gap: 12 },
  splitCell: { flex: 1, gap: 2 },
  splitValue: { fontSize: 15, fontWeight: "700" },

  attention: { gap: 8 },
  attentionRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  attentionChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderWidth: 1,
    borderRadius: 999,
    paddingVertical: 5,
    paddingHorizontal: 10,
    minHeight: 36,
  },
  attentionText: { fontSize: 13, fontWeight: "700" },

  heading: { fontSize: 16, fontWeight: "700" },
  listHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  listActions: { flexDirection: "row", gap: 6 },
  filterRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  filterChip: {
    borderWidth: 1,
    borderRadius: 999,
    paddingVertical: 6,
    paddingHorizontal: 12,
    minHeight: 34,
    justifyContent: "center",
  },
  filterText: { fontSize: 13, fontWeight: "700" },

  listCard: { paddingVertical: 4, paddingHorizontal: 14, borderRadius: 16 },
  empty: { paddingVertical: 20, textAlign: "center" },
  row: { paddingVertical: 12, gap: 8 },
  rowTop: { flexDirection: "row", alignItems: "center", gap: 10 },
  rowName: { flex: 1, minWidth: 0 },
  flag: { fontSize: 11, lineHeight: 14, fontWeight: "700" },
  rowRight: { fontSize: 14, fontWeight: "700" },
  unusedToggle: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    minHeight: 48,
  },

  statGrid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  stat: { width: "47%", gap: 2 },
  sheetBar: { gap: 8 },
  sheetActions: { flexDirection: "row", gap: 8, flexWrap: "wrap" },

  allScroll: { maxHeight: 360 },
  allList: { gap: 10 },
  allRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  allLabel: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  allField: { width: 140 },
});
