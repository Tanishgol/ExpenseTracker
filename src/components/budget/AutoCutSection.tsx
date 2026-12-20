import {
  AmountField,
  Notice,
  PillButton,
  TextField,
} from "@/components/budget/shared";
import { ThemedText } from "@/components/common/themed-text";
import { DatePickerField } from "@/components/forms/DatePickerField";
import { FormField } from "@/components/forms/FormField";
import { FormSheet } from "@/components/forms/FormSheet";
import { SelectMenu } from "@/components/forms/SelectMenu";
import { AppCard } from "@/components/ui/AppCard";
import { CategoryIcon } from "@/components/ui/CategoryIcon";
import { EXPENSE_CATEGORIES } from "@/constants/categories";
import { useAppColors } from "@/hooks/theme-preference";
import { useCurrency } from "@/hooks/use-currency";
import { autocutEstimates, useBudget, type AutoCut } from "@/store/budget";
import { useTransactions } from "@/store/transactions";
import { daysBetween, formatDisplayDate, todayISO } from "@/utils/dates";
import { parseAmount, sanitizeAmount } from "@/utils/money";
import { nextOccurrence, type RecurringFrequency } from "@/utils/recurring";
import { NAME_MAX, NOTE_MAX } from "@/utils/validation";
import { memo, useCallback, useMemo, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

const FREQUENCIES = ["Monthly", "Annually"] as const;
type FrequencyLabel = (typeof FREQUENCIES)[number];

type Filter = "all" | "active" | "paused";
type Sort = "due" | "amount" | "name";
type Mode = "details" | "form";

const SOON_DAYS = 7;
const WINDOW_DAYS = 30;
const FILTERS: { key: Filter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "active", label: "Active" },
  { key: "paused", label: "Paused" },
];
const SORTS: { key: Sort; label: string }[] = [
  { key: "due", label: "Next due" },
  { key: "amount", label: "Amount" },
  { key: "name", label: "A–Z" },
];

const makeDraft = () => ({
  title: "",
  category: "",
  amount: "",
  frequency: "Monthly" as FrequencyLabel,
  startDate: todayISO(),
  description: "",
});
type Draft = ReturnType<typeof makeDraft>;

const capitalize = (value: string) =>
  value.charAt(0).toUpperCase() + value.slice(1);

type Row = {
  item: AutoCut;
  next: string;
  days: number;
  isActive: boolean;
};

function describe(item: AutoCut, today: string): Row {
  const next = nextOccurrence(item.startDate, item.frequency);
  const days = daysBetween(today, next);
  return {
    item,
    next,
    days: Number.isFinite(days) ? days : 9999,
    isActive: item.status === "active",
  };
}

function dueText(row: Row) {
  if (!row.isActive) return "Paused";
  if (row.days <= 0) return "Due today";
  if (row.days === 1) return "Tomorrow";
  if (row.days <= WINDOW_DAYS) return `In ${row.days} days`;
  return formatDisplayDate(row.next);
}

export function AutoCutSection() {
  const colors = useAppColors();
  const formatINR = useCurrency().format;
  const {
    autocuts,
    addAutocut,
    updateAutocut,
    deleteAutocut,
    toggleAutocut,
    processDueAutocuts,
  } = useBudget();
  const { transactions } = useTransactions();
  const [today] = useState(todayISO);

  const [notice, setNotice] = useState<{
    kind: "success" | "error";
    text: string;
  } | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [sort, setSort] = useState<Sort>("due");

  // One sheet, two modes: details, form (create or edit).
  const [sheetOpen, setSheetOpen] = useState(false);
  const [mode, setMode] = useState<Mode>("details");
  const [activeId, setActiveId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft>(makeDraft);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const {
    estimates,
    rows,
    activeRows,
    pausedCount,
    dueSoon,
    windowRows,
    windowTotal,
    nextRow,
    visible,
  } = useMemo(() => {
    const est = autocutEstimates(autocuts);
    const allRows: Row[] = autocuts.map((item) => describe(item, today));
    const activeList = allRows.filter((r) => r.isActive);
    const paused = allRows.length - activeList.length;

    const soon = activeList
      .filter((r) => r.days <= SOON_DAYS)
      .sort((a, b) => a.days - b.days);
    const inWindow = activeList.filter((r) => r.days <= WINDOW_DAYS);
    const winTotal = inWindow.reduce((sum, r) => sum + r.item.amount, 0);
    const upcoming = activeList
      .slice()
      .sort((a, b) => a.next.localeCompare(b.next))[0];

    const visibleList = allRows
      .filter((r) =>
        filter === "all" ? true : filter === "active" ? r.isActive : !r.isActive,
      )
      .sort((a, b) => {
        if (sort === "amount") return b.item.amount - a.item.amount;
        if (sort === "name") return a.item.title.localeCompare(b.item.title);
        return (
          (a.isActive ? 0 : 1) - (b.isActive ? 0 : 1) ||
          a.next.localeCompare(b.next)
        );
      });

    return {
      estimates: est,
      rows: allRows,
      activeRows: activeList,
      pausedCount: paused,
      dueSoon: soon,
      windowRows: inWindow,
      windowTotal: winTotal,
      nextRow: upcoming,
      visible: visibleList,
    };
  }, [autocuts, filter, sort, today]);

  const active = useMemo(
    () => rows.find((r) => r.item.id === activeId) ?? null,
    [activeId, rows],
  );

  const history = useMemo(
    () =>
      active
        ? transactions.filter((tx) => tx.recurringId === active.item.id)
        : [],
    [active, transactions],
  );

  const cycleSort = useCallback(() => {
    setSort((current) => {
      const index = SORTS.findIndex((s) => s.key === current);
      return SORTS[(index + 1) % SORTS.length].key;
    });
  }, []);

  const openDetails = useCallback((id: string) => {
    setActiveId(id);
    setMode("details");
    setConfirmDelete(false);
    setNotice(null);
    setSheetOpen(true);
  }, []);

  const openCreate = useCallback(() => {
    setActiveId(null);
    setDraft(makeDraft());
    setErrors({});
    setMode("form");
    setNotice(null);
    setSheetOpen(true);
  }, []);

  const openEdit = useCallback((item: AutoCut) => {
    setActiveId(item.id);
    setDraft({
      title: item.title,
      category: item.category,
      amount: String(item.amount),
      frequency: item.frequency === "annually" ? "Annually" : "Monthly",
      startDate: item.startDate,
      description: item.description,
    });
    setErrors({});
    setMode("form");
  }, []);

  const cancelSheet = useCallback(() => {
    if (activeId) setMode("details");
    else setSheetOpen(false);
  }, [activeId]);

  const saveCut = useCallback(async () => {
    if (saving) return;
    const next: Record<string, string> = {};
    const title = draft.title.trim();
    if (!title) next.title = "Enter a transaction title.";
    if (!draft.category) next.category = "Select a category.";
    const amount = parseAmount(draft.amount);
    if (amount == null) next.amount = "Enter an amount greater than zero.";
    if (Object.keys(next).length > 0 || amount == null) {
      setErrors(next);
      return;
    }
    const frequency: RecurringFrequency =
      draft.frequency === "Annually" ? "annually" : "monthly";
    const payload = {
      title,
      category: draft.category,
      amount,
      frequency,
      startDate: draft.startDate,
      description: draft.description.trim(),
    };

    setSaving(true);
    try {
      if (activeId) {
        updateAutocut(activeId, payload);
        setNotice({ kind: "success", text: "AutoCut updated." });
      } else {
        addAutocut(payload);
        setNotice({ kind: "success", text: "AutoCut added." });
      }
      setSheetOpen(false);
      await processDueAutocuts();
    } catch {
      setNotice({ kind: "error", text: "Could not save this AutoCut." });
    } finally {
      setSaving(false);
    }
  }, [
    activeId,
    addAutocut,
    draft,
    processDueAutocuts,
    saving,
    updateAutocut,
  ]);

  const togglePause = useCallback(() => {
    if (!active) return;
    const wasActive = active.isActive;
    toggleAutocut(active.item.id);
    setSheetOpen(false);
    setNotice({
      kind: "success",
      text: wasActive
        ? `${active.item.title} paused.`
        : `${active.item.title} resumed.`,
    });
  }, [active, toggleAutocut]);

  const removeCut = useCallback(() => {
    if (!active) return;
    const title = active.item.title;
    deleteAutocut(active.item.id);
    setSheetOpen(false);
    setNotice({ kind: "success", text: `${title} deleted.` });
  }, [active, deleteAutocut]);

  const sheetTitle =
    mode === "form"
      ? activeId
        ? "Edit AutoCut"
        : "Add AutoCut"
      : (active?.item.title ?? "AutoCut Details");

  return (
    <View style={styles.wrap}>
      {notice ? <Notice kind={notice.kind} text={notice.text} /> : null}

      {autocuts.length === 0 ? (
        <AppCard style={styles.emptyCard}>
          <ThemedText style={[styles.heading, { color: colors.text }]}>
            No AutoCuts yet
          </ThemedText>
          <ThemedText style={{ color: colors.muted, textAlign: "center" }}>
            Add Netflix, Prime, rent or any recurring expense and it will be
            recorded for you each time it is due.
          </ThemedText>
          <PillButton
            label="Add your first AutoCut"
            tone="primary"
            onPress={openCreate}
          />
        </AppCard>
      ) : (
        <>
          {/* Hero: one number first */}
          <AppCard style={styles.hero}>
            <View style={styles.heroTop}>
              <View style={styles.heroCopy}>
                <ThemedText style={[styles.caption, { color: colors.muted }]}>
                  Estimated monthly
                </ThemedText>
                <View style={styles.heroValueRow}>
                  <ThemedText
                    style={[styles.heroValue, { color: colors.text }]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.7}
                  >
                    {formatINR(estimates.monthly)}
                  </ThemedText>
                  <ThemedText style={[styles.heroOf, { color: colors.muted }]}>
                    {formatINR(estimates.annual)} / year
                  </ThemedText>
                </View>
              </View>
              <PillButton
                label="Add AutoCut"
                tone="primary"
                onPress={openCreate}
              />
            </View>

            <ThemedText style={[styles.meta, { color: colors.muted }]}>
              {estimates.activeCount} active · {pausedCount} paused
            </ThemedText>

            <View style={[styles.divider, { backgroundColor: colors.grid }]} />

            <View style={styles.splitRow}>
              <View style={styles.splitCell}>
                <ThemedText style={[styles.caption, { color: colors.muted }]}>
                  Due in next {WINDOW_DAYS} days
                </ThemedText>
                <ThemedText style={[styles.splitValue, { color: colors.text }]}>
                  {formatINR(windowTotal)}
                  {windowRows.length > 0
                    ? ` · ${windowRows.length} ${windowRows.length === 1 ? "payment" : "payments"}`
                    : ""}
                </ThemedText>
              </View>
              <View style={styles.splitCell}>
                <ThemedText style={[styles.caption, { color: colors.muted }]}>
                  Next deduction
                </ThemedText>
                <ThemedText
                  style={[styles.splitValue, { color: colors.text }]}
                  numberOfLines={1}
                >
                  {nextRow
                    ? `${nextRow.item.title} · ${formatDisplayDate(nextRow.next)}`
                    : "None"}
                </ThemedText>
              </View>
            </View>
          </AppCard>

          {/* Needs attention */}
          {dueSoon.length > 0 ? (
            <View style={styles.attention}>
              <ThemedText style={[styles.heading, { color: colors.text }]}>
                Due this week
              </ThemedText>
              <View style={styles.attentionRow}>
                {dueSoon.map((r) => (
                  <Pressable
                    key={r.item.id}
                    accessibilityRole="button"
                    accessibilityLabel={`${r.item.title}, ${dueText(r)}, ${formatINR(r.item.amount)}`}
                    onPress={() => openDetails(r.item.id)}
                    style={({ pressed }) => [
                      styles.attentionChip,
                      {
                        borderColor: colors.orange,
                        backgroundColor: colors.bgInner,
                      },
                      pressed && styles.pressed,
                    ]}
                  >
                    <CategoryIcon
                      category={r.item.category}
                      size={12}
                      boxSize={22}
                    />
                    <ThemedText
                      style={[styles.attentionText, { color: colors.orange }]}
                    >
                      {r.item.title} · {dueText(r).toLowerCase()}
                    </ThemedText>
                  </Pressable>
                ))}
              </View>
            </View>
          ) : null}

          {/* List header: title, sort */}
          <View style={styles.listHeader}>
            <ThemedText style={[styles.heading, { color: colors.text }]}>
              Subscriptions
            </ThemedText>
            <PillButton
              label={`Sort: ${SORTS.find((s) => s.key === sort)?.label}`}
              onPress={cycleSort}
            />
          </View>

          {/* Filter chips */}
          <View style={styles.filterRow}>
            {FILTERS.map(({ key, label }) => {
              const selected = filter === key;
              const count =
                key === "all"
                  ? rows.length
                  : key === "active"
                    ? activeRows.length
                    : pausedCount;
              return (
                <Pressable
                  key={key}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => setFilter(key)}
                  hitSlop={4}
                  style={({ pressed }) => [
                    styles.filterChip,
                    {
                      backgroundColor: colors.bgInner,
                      borderColor: selected ? colors.green : colors.grid,
                    },
                    pressed && styles.pressed,
                  ]}
                >
                  <ThemedText
                    style={[
                      styles.filterText,
                      { color: selected ? colors.green : colors.muted },
                    ]}
                  >
                    {label} {count}
                  </ThemedText>
                </Pressable>
              );
            })}
          </View>

          {/* Compact list */}
          <AppCard style={styles.listCard}>
            {visible.length === 0 ? (
              <ThemedText style={[styles.empty, { color: colors.muted }]}>
                No AutoCuts match this filter.
              </ThemedText>
            ) : (
              visible.map((r, index) => (
                <CutRow
                  key={r.item.id}
                  row={r}
                  last={index === visible.length - 1}
                  onPress={openDetails}
                />
              ))
            )}
          </AppCard>

          <ThemedText style={[styles.footnote, { color: colors.muted }]}>
            AutoCut records recurring expenses inside ExpenseTracker. It does
            not withdraw money from a bank account.
          </ThemedText>
        </>
      )}

      <FormSheet
        visible={sheetOpen}
        title={sheetTitle}
        onClose={() => setSheetOpen(false)}
      >
        {/* ---- Details ---- */}
        {mode === "details" && active ? (
          <>
            <View style={styles.statGrid}>
              <Stat label="Amount" value={formatINR(active.item.amount)} />
              <Stat
                label="Frequency"
                value={capitalize(active.item.frequency)}
              />
              <Stat label="Category" value={active.item.category} />
              <Stat
                label="Status"
                value={active.isActive ? "Active" : "Paused"}
                tone={active.isActive ? "ok" : "warn"}
              />
              <Stat
                label="Next deduction"
                value={
                  active.isActive ? formatDisplayDate(active.next) : "Paused"
                }
              />
              <Stat
                label="Start date"
                value={formatDisplayDate(active.item.startDate)}
              />
            </View>

            {active.item.description ? (
              <ThemedText style={{ color: colors.muted }}>
                {active.item.description}
              </ThemedText>
            ) : null}

            <View style={styles.sheetActions}>
              <PillButton
                label={active.isActive ? "Pause" : "Resume"}
                tone="primary"
                onPress={togglePause}
              />
              <PillButton label="Edit" onPress={() => openEdit(active.item)} />
              {!confirmDelete ? (
                <PillButton
                  label="Delete"
                  tone="danger"
                  onPress={() => setConfirmDelete(true)}
                />
              ) : null}
            </View>

            {confirmDelete ? (
              <View style={styles.confirmBox}>
                <ThemedText style={{ color: colors.red, fontWeight: "700" }}>
                  Delete this AutoCut? Expenses already recorded stay in your
                  transactions.
                </ThemedText>
                <View style={styles.sheetActions}>
                  <PillButton
                    label="Yes, delete"
                    tone="danger"
                    onPress={removeCut}
                  />
                  <PillButton
                    label="Cancel"
                    onPress={() => setConfirmDelete(false)}
                  />
                </View>
              </View>
            ) : null}

            <ThemedText style={[styles.heading, { color: colors.text }]}>
              Recorded expenses
            </ThemedText>
            {history.length === 0 ? (
              <ThemedText style={{ color: colors.muted }}>
                No in-app expenses have been recorded for this AutoCut yet.
              </ThemedText>
            ) : (
              history.map((tx, idx) => (
                <View
                  key={tx.id}
                  style={[
                    styles.historyRow,
                    idx < history.length - 1 && {
                      borderBottomWidth: StyleSheet.hairlineWidth,
                      borderBottomColor: colors.grid,
                    },
                  ]}
                >
                  <ThemedText style={{ color: colors.text, fontWeight: "700" }}>
                    {formatINR(tx.amount)}
                  </ThemedText>
                  <ThemedText style={{ color: colors.muted }}>
                    {formatDisplayDate(tx.date)}
                    {tx.occurrenceDate ? ` · ${tx.occurrenceDate}` : ""}
                  </ThemedText>
                </View>
              ))
            )}
          </>
        ) : null}

        {/* ---- Create / edit ---- */}
        {mode === "form" ? (
          <>
            <FormField label="Transaction title" required error={errors.title}>
              <TextField
                value={draft.title}
                onChange={(value) => {
                  setDraft((d) => ({ ...d, title: value }));
                  setErrors((e) => ({ ...e, title: "" }));
                }}
                placeholder="Netflix"
                error={Boolean(errors.title)}
                autoCapitalize="words"
                maxLength={NAME_MAX}
                accessibilityLabel="Transaction title"
              />
            </FormField>
            <FormField
              label="Expense category"
              required
              error={errors.category}
            >
              <SelectMenu
                value={draft.category}
                placeholder="Select a category"
                options={EXPENSE_CATEGORIES}
                onChange={(value) => {
                  setDraft((d) => ({ ...d, category: value }));
                  setErrors((e) => ({ ...e, category: "" }));
                }}
                accessibilityLabel="Expense category"
              />
            </FormField>
            <FormField label="Amount" required error={errors.amount}>
              <AmountField
                value={draft.amount}
                onChange={(value) => {
                  setDraft((d) => ({ ...d, amount: sanitizeAmount(value) }));
                  setErrors((e) => ({ ...e, amount: "" }));
                }}
                placeholder="Enter amount"
                error={Boolean(errors.amount)}
              />
            </FormField>
            <FormField label="Deduction frequency" required>
              <SelectMenu
                value={draft.frequency}
                placeholder="Select frequency"
                options={FREQUENCIES}
                onChange={(value) =>
                  setDraft((d) => ({
                    ...d,
                    frequency: value as FrequencyLabel,
                  }))
                }
                accessibilityLabel="Deduction frequency"
              />
            </FormField>
            <FormField label="Start date" required>
              <DatePickerField
                value={draft.startDate}
                onChange={(value) =>
                  setDraft((d) => ({ ...d, startDate: value }))
                }
              />
            </FormField>
            <FormField label="Description">
              <TextField
                value={draft.description}
                onChange={(value) =>
                  setDraft((d) => ({ ...d, description: value }))
                }
                placeholder="Optional notes"
                multiline
                maxLength={NOTE_MAX}
                accessibilityLabel="AutoCut description"
              />
            </FormField>
            <View style={styles.sheetActions}>
              <PillButton
                label={saving ? "Saving..." : "Save AutoCut"}
                tone="primary"
                onPress={saveCut}
              />
              <PillButton label="Cancel" onPress={cancelSheet} />
            </View>
          </>
        ) : null}
      </FormSheet>
    </View>
  );
}

const CutRow = memo(function CutRow({
  row,
  last,
  onPress,
}: {
  row: Row;
  last: boolean;
  onPress: (id: string) => void;
}) {
  const colors = useAppColors();
  const formatINR = useCurrency().format;
  const { item, isActive, days } = row;
  const soon = isActive && days <= SOON_DAYS;
  const dueColor = !isActive
    ? colors.amber
    : soon
      ? colors.orange
      : colors.muted;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${item.title}, ${formatINR(item.amount)} ${item.frequency}, ${dueText(row)}`}
      onPress={() => onPress(item.id)}
      style={({ pressed }) => [
        styles.row,
        !last && {
          borderBottomWidth: StyleSheet.hairlineWidth,
          borderBottomColor: colors.grid,
        },
        !isActive && { opacity: 0.75 },
        pressed && styles.pressed,
      ]}
    >
      <CategoryIcon category={item.category} size={14} boxSize={32} />
      <View style={styles.rowName}>
        <ThemedText
          style={{ color: colors.text, fontWeight: "700" }}
          numberOfLines={1}
        >
          {item.title}
        </ThemedText>
        <ThemedText
          style={[styles.sub, { color: colors.muted }]}
          numberOfLines={1}
        >
          {item.category} · {capitalize(item.frequency)}
        </ThemedText>
      </View>
      <View style={styles.rowRight}>
        <ThemedText style={[styles.amount, { color: colors.text }]}>
          {formatINR(item.amount)}
        </ThemedText>
        <ThemedText style={[styles.due, { color: dueColor }]}>
          {dueText(row)}
        </ThemedText>
      </View>
    </Pressable>
  );
});

const Stat = memo(function Stat({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: "ok" | "warn";
}) {
  const colors = useAppColors();
  return (
    <View style={styles.stat}>
      <ThemedText style={{ color: colors.muted, fontSize: 12 }}>
        {label}
      </ThemedText>
      <ThemedText
        style={{
          color:
            tone === "ok"
              ? colors.green
              : tone === "warn"
                ? colors.amber
                : colors.text,
          fontSize: 16,
          fontWeight: "700",
        }}
      >
        {value}
      </ThemedText>
    </View>
  );
});

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  pressed: { opacity: 0.72 },

  emptyCard: { padding: 24, gap: 12, borderRadius: 16, alignItems: "center" },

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
  meta: { fontSize: 12, lineHeight: 16 },
  divider: { height: StyleSheet.hairlineWidth },
  splitRow: { flexDirection: "row", gap: 12 },
  splitCell: { flex: 1, minWidth: 0, gap: 2 },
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
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 12,
    minHeight: 60,
  },
  rowName: { flex: 1, minWidth: 0 },
  sub: { fontSize: 11, lineHeight: 14 },
  rowRight: { alignItems: "flex-end", flexShrink: 0 },
  amount: { fontSize: 14, fontWeight: "700" },
  due: { fontSize: 11, lineHeight: 14, fontWeight: "600" },
  footnote: { fontSize: 12, lineHeight: 18 },

  statGrid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  stat: { width: "47%", gap: 2 },
  sheetActions: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  confirmBox: { gap: 8 },
  historyRow: { gap: 2, paddingVertical: 8 },
});
