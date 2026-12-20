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
import { AppCard } from "@/components/ui/AppCard";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { useAppColors } from "@/hooks/theme-preference";
import { useCurrency } from "@/hooks/use-currency";
import { useBudget, type SavingGoal } from "@/store/budget";
import { daysBetween, formatDisplayDate, todayISO } from "@/utils/dates";
import { parseAmount, sanitizeAmount } from "@/utils/money";
import { NAME_MAX, NOTE_MAX } from "@/utils/validation";
import { memo, useCallback, useMemo, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

type Status = "done" | "overdue" | "soon" | "active";
type Filter = "all" | "active" | "done";
type Sort = "deadline" | "progress" | "name";
type Mode = "details" | "contribute" | "form";

const SOON_DAYS = 30;
const FILTERS: { key: Filter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "active", label: "Active" },
  { key: "done", label: "Completed" },
];
const SORTS: { key: Sort; label: string }[] = [
  { key: "deadline", label: "Deadline" },
  { key: "progress", label: "Progress" },
  { key: "name", label: "A–Z" },
];

const makeDraft = () => ({
  name: "",
  targetAmount: "",
  savedAmount: "",
  targetDate: todayISO(),
  description: "",
});
type Draft = ReturnType<typeof makeDraft>;

function describeGoal(goal: SavingGoal, today: string) {
  const remaining = Math.max(goal.targetAmount - goal.savedAmount, 0);
  const percent =
    goal.targetAmount > 0
      ? Math.min(100, (goal.savedAmount / goal.targetAmount) * 100)
      : 0;
  const rawDays = daysBetween(today, goal.targetDate);
  const hasDate = Number.isFinite(rawDays);
  const daysLeft = hasDate ? rawDays : 0;

  let status: Status = "active";
  if (goal.savedAmount >= goal.targetAmount) status = "done";
  else if (hasDate && daysLeft < 0) status = "overdue";
  else if (hasDate && daysLeft <= SOON_DAYS) status = "soon";

  // Amount to set aside each month to reach the target on time.
  const perMonth =
    hasDate && (status === "active" || status === "soon")
      ? remaining / Math.max(1, Math.ceil(daysLeft / 30))
      : 0;

  return { remaining, percent, status, daysLeft, perMonth };
}

type Row = { goal: SavingGoal } & ReturnType<typeof describeGoal>;

export function SavingGoalsSection() {
  const colors = useAppColors();
  const formatINR = useCurrency().format;
  const { goals, addGoal, updateGoal, deleteGoal, addContribution } =
    useBudget();
  const [today] = useState(todayISO);

  const [notice, setNotice] = useState<{
    kind: "success" | "error";
    text: string;
  } | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [sort, setSort] = useState<Sort>("deadline");

  // One sheet, three modes: details, contribute, form (create or edit).
  const [sheetOpen, setSheetOpen] = useState(false);
  const [mode, setMode] = useState<Mode>("details");
  const [activeId, setActiveId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft>(makeDraft);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [contribAmount, setContribAmount] = useState("");
  const [contribError, setContribError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [attentionOpen, setAttentionOpen] = useState(false);

  const {
    rows,
    activeRows,
    doneCount,
    totalTarget,
    totalSaved,
    totalRemaining,
    totalProgress,
    perMonthTotal,
    upcoming,
    attention,
    visible,
  } = useMemo(() => {
    const allRows: Row[] = goals.map((goal) => ({
      goal,
      ...describeGoal(goal, today),
    }));
    const activeList = allRows.filter((r) => r.status !== "done");
    const completed = allRows.length - activeList.length;

    const targetSum = goals.reduce((sum, g) => sum + g.targetAmount, 0);
    const savedSum = goals.reduce((sum, g) => sum + g.savedAmount, 0);
    const remainingSum = Math.max(targetSum - savedSum, 0);
    const progressPct =
      targetSum > 0 ? Math.min(100, (savedSum / targetSum) * 100) : 0;
    const monthlySum = allRows.reduce((sum, r) => sum + r.perMonth, 0);

    const nextDeadline = activeList
      .filter((r) => r.status !== "overdue")
      .sort((a, b) => a.goal.targetDate.localeCompare(b.goal.targetDate))[0];

    const attentionList = allRows
      .filter((r) => r.status === "overdue" || r.status === "soon")
      .sort((a, b) => a.daysLeft - b.daysLeft);

    const visibleList = allRows
      .filter((r) =>
        filter === "all"
          ? true
          : filter === "done"
            ? r.status === "done"
            : r.status !== "done",
      )
      .sort((a, b) => {
        if (sort === "progress") return b.percent - a.percent;
        if (sort === "name") return a.goal.name.localeCompare(b.goal.name);
        return (
          (a.status === "done" ? 1 : 0) - (b.status === "done" ? 1 : 0) ||
          a.goal.targetDate.localeCompare(b.goal.targetDate)
        );
      });

    return {
      rows: allRows,
      activeRows: activeList,
      doneCount: completed,
      totalTarget: targetSum,
      totalSaved: savedSum,
      totalRemaining: remainingSum,
      totalProgress: progressPct,
      perMonthTotal: monthlySum,
      upcoming: nextDeadline,
      attention: attentionList,
      visible: visibleList,
    };
  }, [filter, goals, sort, today]);

  const active = useMemo(
    () => rows.find((r) => r.goal.id === activeId) ?? null,
    [activeId, rows],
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

  const openContribute = useCallback((id: string) => {
    setActiveId(id);
    setContribAmount("");
    setContribError("");
    setMode("contribute");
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

  const openEdit = useCallback((goal: SavingGoal) => {
    setActiveId(goal.id);
    setDraft({
      name: goal.name,
      targetAmount: String(goal.targetAmount),
      savedAmount: String(goal.savedAmount),
      targetDate: goal.targetDate,
      description: goal.description,
    });
    setErrors({});
    setMode("form");
  }, []);

  const cancelSheet = useCallback(() => {
    if (activeId) setMode("details");
    else setSheetOpen(false);
  }, [activeId]);

  const saveGoal = useCallback(() => {
    const next: Record<string, string> = {};
    const name = draft.name.trim();
    if (!name) next.name = "Enter a goal name.";
    const target = parseAmount(draft.targetAmount);
    if (target == null) next.targetAmount = "Enter a target greater than zero.";
    const saved = draft.savedAmount.trim()
      ? parseAmount(draft.savedAmount, { allowZero: true })
      : 0;
    if (saved == null) next.savedAmount = "Enter a valid saved amount.";
    if (Object.keys(next).length > 0 || target == null || saved == null) {
      setErrors(next);
      return;
    }
    const payload = {
      name,
      targetAmount: target,
      savedAmount: saved,
      targetDate: draft.targetDate,
      description: draft.description.trim(),
    };
    if (activeId) {
      updateGoal(activeId, payload);
      setNotice({ kind: "success", text: "Goal updated." });
    } else {
      addGoal(payload);
      setNotice({ kind: "success", text: "Goal created." });
    }
    setSheetOpen(false);
  }, [activeId, addGoal, draft, updateGoal]);

  const saveContribution = useCallback(() => {
    const amount = parseAmount(contribAmount);
    if (!active || amount == null) {
      setContribError("Enter a contribution greater than zero.");
      return;
    }
    addContribution(active.goal.id, amount);
    const reached =
      active.goal.savedAmount + amount >= active.goal.targetAmount;
    setSheetOpen(false);
    setNotice({
      kind: "success",
      text: reached
        ? `Goal reached! ${active.goal.name} is fully funded.`
        : `${formatINR(amount)} added to ${active.goal.name}.`,
    });
  }, [active, addContribution, contribAmount, formatINR]);

  const removeGoal = useCallback(() => {
    if (!active) return;
    const name = active.goal.name;
    deleteGoal(active.goal.id);
    setSheetOpen(false);
    setNotice({ kind: "success", text: `${name} deleted.` });
  }, [active, deleteGoal]);

  const sheetTitle =
    mode === "form"
      ? activeId
        ? "Edit Goal"
        : "Create Goal"
      : mode === "contribute"
        ? `Add to ${active?.goal.name ?? "Goal"}`
        : (active?.goal.name ?? "Goal Details");

  const sortedHistory = useMemo(
    () =>
      active
        ? active.goal.contributions
            .slice()
            .sort((a, b) => b.date.localeCompare(a.date))
        : [],
    [active],
  );

  return (
    <View style={styles.wrap}>
      {notice ? <Notice kind={notice.kind} text={notice.text} /> : null}

      {goals.length === 0 ? (
        <AppCard style={styles.emptyCard}>
          <ThemedText style={[styles.heading, { color: colors.text }]}>
            No saving goals yet
          </ThemedText>
          <ThemedText style={{ color: colors.muted, textAlign: "center" }}>
            Add an emergency fund, a trip, or a purchase target and track it
            here.
          </ThemedText>
          <PillButton
            label="Add your first goal"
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
                  Total saved
                </ThemedText>
                <View style={styles.heroValueRow}>
                  <ThemedText
                    style={[styles.heroValue, { color: colors.text }]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.7}
                  >
                    {formatINR(totalSaved)}
                  </ThemedText>
                  <ThemedText style={[styles.heroOf, { color: colors.muted }]}>
                    of {formatINR(totalTarget)}
                  </ThemedText>
                </View>
              </View>
              <PillButton
                label="Add goal"
                tone="primary"
                onPress={openCreate}
              />
            </View>

            <View
              accessible
              accessibilityRole="progressbar"
              accessibilityLabel="Overall savings progress"
              accessibilityValue={{
                min: 0,
                max: 100,
                now: Math.round(totalProgress),
              }}
            >
              <ProgressBar
                percentage={totalProgress}
                color={colors.green}
                height={8}
              />
            </View>

            <View style={styles.metaRow}>
              <ThemedText style={[styles.meta, { color: colors.muted }]}>
                {Math.round(totalProgress)}% saved
              </ThemedText>
              <ThemedText style={[styles.meta, { color: colors.muted }]}>
                {activeRows.length} active · {doneCount} completed
              </ThemedText>
            </View>

            {perMonthTotal > 0 ? (
              <ThemedText style={[styles.meta, { color: colors.muted }]}>
                About {formatINR(Math.round(perMonthTotal))} per month keeps
                every goal on schedule
              </ThemedText>
            ) : null}

            <View style={[styles.divider, { backgroundColor: colors.grid }]} />

            <View style={styles.splitRow}>
              <View style={styles.splitCell}>
                <ThemedText style={[styles.caption, { color: colors.muted }]}>
                  Still to save
                </ThemedText>
                <ThemedText style={[styles.splitValue, { color: colors.text }]}>
                  {formatINR(totalRemaining)}
                </ThemedText>
              </View>
              <View style={styles.splitCell}>
                <ThemedText style={[styles.caption, { color: colors.muted }]}>
                  Next deadline
                </ThemedText>
                <ThemedText
                  style={[styles.splitValue, { color: colors.text }]}
                  numberOfLines={1}
                >
                  {upcoming
                    ? `${upcoming.goal.name} · ${formatDisplayDate(upcoming.goal.targetDate)}`
                    : "None"}
                </ThemedText>
              </View>
            </View>
          </AppCard>

          {/* Needs attention */}
          {attention.length > 0 ? (
            <View style={styles.attention}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: attentionOpen }}
                onPress={() => setAttentionOpen((open) => !open)}
                style={({ pressed }) => [
                  styles.listHeader,
                  pressed && styles.pressed,
                ]}
              >
                <ThemedText style={[styles.heading, { color: colors.text }]}>
                  Needs attention · {attention.length}
                </ThemedText>
                <ThemedText style={{ color: colors.muted, fontWeight: "700" }}>
                  {attentionOpen ? "Hide" : "Show"}
                </ThemedText>
              </Pressable>
              {attentionOpen ? (
                <View style={styles.attentionRow}>
                  {attention.map((r) => {
                    const tone =
                      r.status === "overdue" ? colors.red : colors.orange;
                    const text =
                      r.status === "overdue"
                        ? "overdue"
                        : r.daysLeft === 0
                          ? "due today"
                          : `${r.daysLeft}d left`;
                    return (
                      <Pressable
                        key={r.goal.id}
                        accessibilityRole="button"
                        accessibilityLabel={`${r.goal.name}, ${text}`}
                        onPress={() => openDetails(r.goal.id)}
                        style={({ pressed }) => [
                          styles.attentionChip,
                          { borderColor: tone, backgroundColor: colors.bgInner },
                          pressed && styles.pressed,
                        ]}
                      >
                        <ThemedText
                          style={[styles.attentionText, { color: tone }]}
                        >
                          {r.goal.name} · {text}
                        </ThemedText>
                      </Pressable>
                    );
                  })}
                </View>
              ) : null}
            </View>
          ) : null}

          {/* List header: title, sort */}
          <View style={styles.listHeader}>
            <ThemedText style={[styles.heading, { color: colors.text }]}>
              Goals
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
                    : doneCount;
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

          {/* Compact goal list */}
          <AppCard style={styles.listCard}>
            {visible.length === 0 ? (
              <ThemedText style={[styles.empty, { color: colors.muted }]}>
                No goals match this filter.
              </ThemedText>
            ) : (
              visible.map((r, index) => (
                <GoalRow
                  key={r.goal.id}
                  row={r}
                  last={index === visible.length - 1}
                  onPress={openDetails}
                  onAdd={openContribute}
                />
              ))
            )}
          </AppCard>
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
              <Stat label="Saved" value={formatINR(active.goal.savedAmount)} />
              <Stat
                label="Target"
                value={formatINR(active.goal.targetAmount)}
              />
              <Stat label="Remaining" value={formatINR(active.remaining)} />
              <Stat
                label="Deadline"
                value={formatDisplayDate(active.goal.targetDate)}
              />
            </View>

            <View
              accessible
              accessibilityRole="progressbar"
              accessibilityLabel={`${active.goal.name} progress`}
              accessibilityValue={{
                min: 0,
                max: 100,
                now: Math.round(active.percent),
              }}
              style={styles.sheetBar}
            >
              <ProgressBar
                percentage={active.percent}
                color={toneFor(active.status, colors)}
                height={8}
              />
              <ThemedText style={[styles.meta, { color: colors.muted }]}>
                {Math.round(active.percent)}% saved · {statusText(active)}
              </ThemedText>
            </View>

            {active.perMonth > 0 ? (
              <ThemedText style={[styles.meta, { color: colors.muted }]}>
                Save about {formatINR(Math.round(active.perMonth))} per month to
                reach this on time.
              </ThemedText>
            ) : null}

            {active.goal.description ? (
              <ThemedText style={{ color: colors.muted }}>
                {active.goal.description}
              </ThemedText>
            ) : null}

            <View style={styles.sheetActions}>
              {active.status !== "done" ? (
                <PillButton
                  label="Add contribution"
                  tone="primary"
                  onPress={() => openContribute(active.goal.id)}
                />
              ) : null}
              <PillButton
                label="Edit goal"
                onPress={() => openEdit(active.goal)}
              />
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
                  Delete this goal and its contribution history?
                </ThemedText>
                <View style={styles.sheetActions}>
                  <PillButton
                    label="Yes, delete"
                    tone="danger"
                    onPress={removeGoal}
                  />
                  <PillButton
                    label="Cancel"
                    onPress={() => setConfirmDelete(false)}
                  />
                </View>
              </View>
            ) : null}

            <ThemedText style={[styles.heading, { color: colors.text }]}>
              Contribution history
            </ThemedText>
            {sortedHistory.length === 0 ? (
              <ThemedText style={{ color: colors.muted }}>
                No contributions yet.
              </ThemedText>
            ) : (
              sortedHistory.map((item, idx) => (
                <View
                  key={item.id}
                  style={[
                    styles.historyRow,
                    idx < sortedHistory.length - 1 && {
                      borderBottomWidth: StyleSheet.hairlineWidth,
                      borderBottomColor: colors.grid,
                    },
                  ]}
                >
                  <ThemedText style={{ color: colors.text, fontWeight: "700" }}>
                    {formatINR(item.amount)}
                  </ThemedText>
                  <ThemedText style={{ color: colors.muted }}>
                    {formatDisplayDate(item.date)}
                    {item.note ? ` · ${item.note}` : ""}
                  </ThemedText>
                </View>
              ))
            )}
          </>
        ) : null}

        {/* ---- Contribute ---- */}
        {mode === "contribute" && active ? (
          <>
            <FormField label="Amount" required error={contribError}>
              <AmountField
                value={contribAmount}
                onChange={(value) => {
                  setContribAmount(sanitizeAmount(value));
                  setContribError("");
                }}
                placeholder="Enter amount"
                error={Boolean(contribError)}
              />
            </FormField>
            {active.perMonth > 0 ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  setContribAmount(String(Math.round(active.perMonth)));
                  setContribError("");
                }}
                style={({ pressed }) => [
                  styles.suggest,
                  { borderColor: colors.grid, backgroundColor: colors.bgInner },
                  pressed && styles.pressed,
                ]}
              >
                <ThemedText style={{ color: colors.green, fontWeight: "700" }}>
                  Use {formatINR(Math.round(active.perMonth))}
                </ThemedText>
                <ThemedText style={[styles.meta, { color: colors.muted }]}>
                  monthly amount to stay on track
                </ThemedText>
              </Pressable>
            ) : null}
            <View style={styles.sheetActions}>
              <PillButton
                label="Save contribution"
                tone="primary"
                onPress={saveContribution}
              />
              <PillButton label="Cancel" onPress={cancelSheet} />
            </View>
          </>
        ) : null}

        {/* ---- Create / edit ---- */}
        {mode === "form" ? (
          <>
            <FormField label="Goal name" required error={errors.name}>
              <TextField
                value={draft.name}
                onChange={(value) => {
                  setDraft((d) => ({ ...d, name: value }));
                  setErrors((e) => ({ ...e, name: "" }));
                }}
                placeholder="Emergency fund"
                error={Boolean(errors.name)}
                autoCapitalize="words"
                maxLength={NAME_MAX}
                accessibilityLabel="Goal name"
              />
            </FormField>
            <FormField
              label="Target amount"
              required
              error={errors.targetAmount}
            >
              <AmountField
                value={draft.targetAmount}
                onChange={(value) => {
                  setDraft((d) => ({
                    ...d,
                    targetAmount: sanitizeAmount(value),
                  }));
                  setErrors((e) => ({ ...e, targetAmount: "" }));
                }}
                placeholder="Enter target"
                error={Boolean(errors.targetAmount)}
              />
            </FormField>
            <FormField label="Current saved amount" error={errors.savedAmount}>
              <AmountField
                value={draft.savedAmount}
                onChange={(value) => {
                  setDraft((d) => ({
                    ...d,
                    savedAmount: sanitizeAmount(value),
                  }));
                  setErrors((e) => ({ ...e, savedAmount: "" }));
                }}
                placeholder="0"
                error={Boolean(errors.savedAmount)}
              />
            </FormField>
            <FormField label="Target date" required>
              <DatePickerField
                value={draft.targetDate}
                onChange={(value) =>
                  setDraft((d) => ({ ...d, targetDate: value }))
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
                accessibilityLabel="Goal description"
              />
            </FormField>
            <View style={styles.sheetActions}>
              <PillButton label="Save goal" tone="primary" onPress={saveGoal} />
              <PillButton label="Cancel" onPress={cancelSheet} />
            </View>
          </>
        ) : null}
      </FormSheet>
    </View>
  );
}

function toneFor(status: Status, colors: ReturnType<typeof useAppColors>) {
  if (status === "done") return colors.green;
  if (status === "overdue") return colors.red;
  return colors.blue;
}

function statusText(row: Row) {
  if (row.status === "done") return "Completed";
  if (row.status === "overdue") {
    const n = Math.abs(row.daysLeft);
    return `Overdue by ${n} ${n === 1 ? "day" : "days"}`;
  }
  if (row.status === "soon") {
    return row.daysLeft === 0
      ? "Due today"
      : `${row.daysLeft} ${row.daysLeft === 1 ? "day" : "days"} left`;
  }
  return `By ${formatDisplayDate(row.goal.targetDate)}`;
}

const GoalRow = memo(function GoalRow({
  row,
  last,
  onPress,
  onAdd,
}: {
  row: Row;
  last: boolean;
  onPress: (id: string) => void;
  onAdd: (id: string) => void;
}) {
  const colors = useAppColors();
  const formatINR = useCurrency().format;
  const { goal, status, percent, remaining } = row;
  const tone = toneFor(status, colors);
  const subColor =
    status === "done"
      ? colors.green
      : status === "overdue"
        ? colors.red
        : status === "soon"
          ? colors.orange
          : colors.muted;
  const right = status === "done" ? "Done" : `${formatINR(remaining)} to go`;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${goal.name}, ${Math.round(percent)} percent saved, ${right}, ${statusText(row)}`}
      onPress={() => onPress(goal.id)}
      style={({ pressed }) => [
        styles.row,
        !last && {
          borderBottomWidth: StyleSheet.hairlineWidth,
          borderBottomColor: colors.grid,
        },
        pressed && styles.pressed,
      ]}
    >
      <View style={styles.rowTop}>
        <View
          style={[
            styles.badge,
            { backgroundColor: colors.bgInner, borderColor: tone },
          ]}
        >
          <ThemedText style={[styles.badgeText, { color: tone }]}>
            {goal.name.trim().charAt(0).toUpperCase() || "•"}
          </ThemedText>
        </View>
        <View style={styles.rowName}>
          <ThemedText
            style={{ color: colors.text, fontWeight: "700" }}
            numberOfLines={1}
          >
            {goal.name}
          </ThemedText>
          <ThemedText
            style={[styles.sub, { color: subColor }]}
            numberOfLines={1}
          >
            {statusText(row)}
          </ThemedText>
        </View>
        <ThemedText
          style={[
            styles.rowRight,
            { color: status === "done" ? colors.green : colors.text },
          ]}
        >
          {right}
        </ThemedText>
        {status !== "done" ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Add contribution to ${goal.name}`}
            onPress={() => onAdd(goal.id)}
            hitSlop={8}
            style={({ pressed }) => [
              styles.addButton,
              { borderColor: colors.green },
              pressed && styles.addPressed,
            ]}
          >
            <ThemedText style={[styles.addText, { color: colors.green }]}>
              +
            </ThemedText>
          </Pressable>
        ) : null}
      </View>
      <ProgressBar percentage={percent} color={tone} height={6} />
    </Pressable>
  );
});

const Stat = memo(function Stat({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  const colors = useAppColors();
  return (
    <View style={styles.stat}>
      <ThemedText style={{ color: colors.muted, fontSize: 12 }}>
        {label}
      </ThemedText>
      <ThemedText
        style={{ color: colors.text, fontSize: 16, fontWeight: "700" }}
      >
        {value}
      </ThemedText>
    </View>
  );
});

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  pressed: { opacity: 0.72 },
  addPressed: { opacity: 0.65, transform: [{ scale: 0.92 }] },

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
  metaRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  meta: { fontSize: 12, lineHeight: 16 },
  divider: { height: StyleSheet.hairlineWidth },
  splitRow: { flexDirection: "row", gap: 12 },
  splitCell: { flex: 1, minWidth: 0, gap: 2 },
  splitValue: { fontSize: 15, fontWeight: "700" },

  attention: { gap: 8 },
  attentionRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  attentionChip: {
    borderWidth: 1,
    borderRadius: 999,
    paddingVertical: 5,
    paddingHorizontal: 12,
    minHeight: 36,
    justifyContent: "center",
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
  row: { paddingVertical: 12, gap: 8 },
  rowTop: { flexDirection: "row", alignItems: "center", gap: 10 },
  badge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeText: { fontSize: 14, fontWeight: "800" },
  rowName: { flex: 1, minWidth: 0 },
  sub: { fontSize: 11, lineHeight: 14, fontWeight: "600" },
  rowRight: { fontSize: 14, fontWeight: "700", flexShrink: 0 },
  addButton: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  addText: { fontSize: 18, lineHeight: 20, fontWeight: "700" },

  statGrid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  stat: { width: "47%", gap: 2 },
  sheetBar: { gap: 6 },
  sheetActions: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  confirmBox: { gap: 8 },
  suggest: {
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    gap: 2,
  },
  historyRow: { gap: 2, paddingVertical: 8 },
});
