import { useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";
import { ThemedText } from "@/components/themed-text";
import { AppCard } from "@/components/ui/AppCard";
import { CategoryIcon } from "@/components/ui/CategoryIcon";
import { DatePickerField } from "@/components/ui/DatePickerField";
import { FormField } from "@/components/ui/FormField";
import { FormSheet } from "@/components/ui/FormSheet";
import { SelectMenu } from "@/components/ui/SelectMenu";
import { EXPENSE_CATEGORIES } from "@/constants/categories";
import { formatINR } from "@/constants/theme";
import { useAppColors } from "@/hooks/theme-preference";
import { formatDisplayDate, todayISO } from "@/lib/dates";
import { parseAmount, sanitizeAmount } from "@/lib/money";
import { nextOccurrence, type RecurringFrequency } from "@/lib/recurring";
import {
  autocutEstimates,
  useBudget,
  type AutoCut,
} from "@/store/budget";
import { useTransactions } from "@/store/transactions";
import {
  AmountField,
  Notice,
  PillButton,
  TextField,
} from "@/components/budget/shared";

const FREQUENCIES = ["Monthly", "Annually"] as const;

const EMPTY_CUT = {
  title: "",
  category: "",
  amount: "",
  frequency: "Monthly" as (typeof FREQUENCIES)[number],
  startDate: todayISO(),
  description: "",
};

export function AutoCutSection() {
  const colors = useAppColors();
  const {
    autocuts,
    addAutocut,
    updateAutocut,
    deleteAutocut,
    toggleAutocut,
    processDueAutocuts,
  } = useBudget();
  const { transactions } = useTransactions();
  const [notice, setNotice] = useState<{ kind: "success" | "error"; text: string } | null>(
    null,
  );
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState(EMPTY_CUT);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [detailsId, setDetailsId] = useState<string | null>(null);

  const estimates = useMemo(() => autocutEstimates(autocuts), [autocuts]);
  const details = autocuts.find((item) => item.id === detailsId) ?? null;
  const history = transactions.filter(
    (tx) => details && tx.recurringId === details.id,
  );

  const openCreate = () => {
    setEditingId(null);
    setDraft(EMPTY_CUT);
    setErrors({});
    setNotice(null);
    setEditorOpen(true);
  };

  const openEdit = (item: AutoCut) => {
    setEditingId(item.id);
    setDraft({
      title: item.title,
      category: item.category,
      amount: String(item.amount),
      frequency: item.frequency === "annually" ? "Annually" : "Monthly",
      startDate: item.startDate,
      description: item.description,
    });
    setErrors({});
    setNotice(null);
    setEditorOpen(true);
  };

  const saveCut = async () => {
    const nextErrors: Record<string, string> = {};
    if (!draft.title.trim()) nextErrors.title = "Enter a transaction title.";
    if (!draft.category) nextErrors.category = "Select a category.";
    const amount = parseAmount(draft.amount);
    if (amount == null) nextErrors.amount = "Enter an amount greater than zero.";
    if (Object.keys(nextErrors).length) {
      setErrors(nextErrors);
      return;
    }
    const frequency: RecurringFrequency =
      draft.frequency === "Annually" ? "annually" : "monthly";
    setSaving(true);
    try {
      if (editingId) {
        updateAutocut(editingId, {
          title: draft.title.trim(),
          category: draft.category,
          amount: amount!,
          frequency,
          startDate: draft.startDate,
          description: draft.description.trim(),
        });
        setNotice({ kind: "success", text: "AutoCut updated." });
      } else {
        addAutocut({
          title: draft.title.trim(),
          category: draft.category,
          amount: amount!,
          frequency,
          startDate: draft.startDate,
          description: draft.description.trim(),
        });
        setNotice({ kind: "success", text: "AutoCut added." });
      }
      setEditorOpen(false);
      await processDueAutocuts();
    } catch {
      setNotice({ kind: "error", text: "Could not save this AutoCut." });
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.wrap}>
      <ThemedText style={{ color: colors.muted, fontSize: 12, lineHeight: 18 }}>
        AutoCut records recurring expenses inside ExpenseTracker. It does not
        withdraw money from a bank account.
      </ThemedText>
      {notice ? <Notice kind={notice.kind} text={notice.text} /> : null}

      <AppCard style={styles.card}>
        <View style={styles.header}>
          <ThemedText style={[styles.heading, { color: colors.text }]}>
            Recurring overview
          </ThemedText>
          <PillButton label="Add AutoCut" tone="primary" onPress={openCreate} />
        </View>
        <View style={styles.grid}>
          <Metric label="Active subscriptions" value={String(estimates.activeCount)} />
          <Metric
            label="Estimated monthly"
            value={formatINR(estimates.monthly)}
          />
          <Metric label="Estimated annual" value={formatINR(estimates.annual)} />
          <Metric
            label="Next scheduled deduction"
            value={
              estimates.nextDate ? formatDisplayDate(estimates.nextDate) : "None"
            }
          />
        </View>
      </AppCard>

      {autocuts.length === 0 ? (
        <AppCard style={styles.card}>
          <ThemedText style={{ color: colors.muted }}>
            No AutoCut transactions yet. Add Netflix, Prime, or any recurring
            expense.
          </ThemedText>
        </AppCard>
      ) : (
        autocuts.map((item) => {
          const next = nextOccurrence(item.startDate, item.frequency);
          return (
            <AppCard key={item.id} style={styles.card}>
              <View style={styles.row}>
                <CategoryIcon category={item.category} size={16} boxSize={36} />
                <View style={{ flex: 1, gap: 2 }}>
                  <ThemedText style={{ color: colors.text, fontWeight: "700" }}>
                    {item.title}
                  </ThemedText>
                  <ThemedText style={{ color: colors.muted, fontSize: 12 }}>
                    {item.category} · {item.frequency}
                  </ThemedText>
                </View>
                <ThemedText
                  style={{
                    color: item.status === "active" ? colors.green : colors.amber,
                    fontWeight: "700",
                    fontSize: 12,
                  }}
                >
                  {item.status === "active" ? "Active" : "Paused"}
                </ThemedText>
              </View>
              <ThemedText style={{ color: colors.text, fontWeight: "700" }}>
                {formatINR(item.amount)}
              </ThemedText>
              <ThemedText style={{ color: colors.muted }}>
                Next deduction {formatDisplayDate(next)}
              </ThemedText>
              <View style={styles.actions}>
                <PillButton label="Edit" onPress={() => openEdit(item)} />
                <PillButton
                  label={item.status === "active" ? "Pause" : "Resume"}
                  onPress={() => {
                    toggleAutocut(item.id);
                    setNotice({
                      kind: "success",
                      text:
                        item.status === "active"
                          ? "AutoCut paused."
                          : "AutoCut resumed.",
                    });
                  }}
                />
                <PillButton
                  label="View Details"
                  onPress={() => setDetailsId(item.id)}
                />
                <PillButton
                  label="Delete"
                  tone="danger"
                  onPress={() => {
                    deleteAutocut(item.id);
                    setNotice({ kind: "success", text: "AutoCut deleted." });
                  }}
                />
              </View>
            </AppCard>
          );
        })
      )}

      <FormSheet
        visible={editorOpen}
        title={editingId ? "Edit AutoCut Transaction" : "Add AutoCut Transaction"}
        onClose={() => setEditorOpen(false)}
      >
        <FormField label="Transaction title" required error={errors.title}>
          <TextField
            value={draft.title}
            onChange={(value) => {
              setDraft((current) => ({ ...current, title: value }));
              setErrors((current) => ({ ...current, title: "" }));
            }}
            placeholder="Netflix"
            error={Boolean(errors.title)}
          />
        </FormField>
        <FormField label="Expense category" required error={errors.category}>
          <SelectMenu
            value={draft.category}
            placeholder="Select a category"
            options={EXPENSE_CATEGORIES}
            onChange={(value) => {
              setDraft((current) => ({ ...current, category: value }));
              setErrors((current) => ({ ...current, category: "" }));
            }}
            accessibilityLabel="Expense category"
          />
        </FormField>
        <FormField label="Amount" required error={errors.amount}>
          <AmountField
            value={draft.amount}
            onChange={(value) => {
              setDraft((current) => ({
                ...current,
                amount: sanitizeAmount(value),
              }));
              setErrors((current) => ({ ...current, amount: "" }));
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
              setDraft((current) => ({
                ...current,
                frequency: value as (typeof FREQUENCIES)[number],
              }))
            }
            accessibilityLabel="Deduction frequency"
          />
        </FormField>
        <FormField label="Start date" required>
          <DatePickerField
            value={draft.startDate}
            onChange={(value) =>
              setDraft((current) => ({ ...current, startDate: value }))
            }
          />
        </FormField>
        <FormField label="Description">
          <TextField
            value={draft.description}
            onChange={(value) =>
              setDraft((current) => ({ ...current, description: value }))
            }
            placeholder="Optional notes"
            multiline
          />
        </FormField>
        <PillButton
          label={saving ? "Saving..." : "Save AutoCut"}
          tone="primary"
          onPress={saveCut}
        />
      </FormSheet>

      <FormSheet
        visible={Boolean(details)}
        title={details?.title ?? "AutoCut Details"}
        onClose={() => setDetailsId(null)}
      >
        {details ? (
          <>
            <Metric label="Category" value={details.category} />
            <Metric label="Amount" value={formatINR(details.amount)} />
            <Metric label="Frequency" value={details.frequency} />
            <Metric
              label="Start date"
              value={formatDisplayDate(details.startDate)}
            />
            <Metric
              label="Next deduction"
              value={formatDisplayDate(
                nextOccurrence(details.startDate, details.frequency),
              )}
            />
            <Metric
              label="Status"
              value={details.status === "active" ? "Active" : "Paused"}
            />
            <ThemedText style={[styles.heading, { color: colors.text }]}>
              Recorded expenses
            </ThemedText>
            {history.length === 0 ? (
              <ThemedText style={{ color: colors.muted }}>
                No in-app expenses have been recorded for this AutoCut yet.
              </ThemedText>
            ) : (
              history.map((tx) => (
                <View key={tx.id} style={styles.historyRow}>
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
      </FormSheet>
    </View>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  const colors = useAppColors();
  return (
    <View style={styles.metric}>
      <ThemedText style={{ color: colors.muted, fontSize: 12 }}>{label}</ThemedText>
      <ThemedText style={{ color: colors.text, fontWeight: "700" }}>{value}</ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  card: { padding: 16, gap: 10, borderRadius: 16 },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  heading: { fontSize: 16, fontWeight: "700" },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  metric: { width: "47%", gap: 2 },
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  historyRow: { gap: 2, paddingVertical: 6 },
});
