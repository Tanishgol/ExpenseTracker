import { useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";
import { ThemedText } from "@/components/themed-text";
import { AppCard } from "@/components/ui/AppCard";
import { DatePickerField } from "@/components/ui/DatePickerField";
import { FormField } from "@/components/ui/FormField";
import { FormSheet } from "@/components/ui/FormSheet";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { formatINR, getBudgetColor } from "@/constants/theme";
import { useAppColors } from "@/hooks/theme-preference";
import { formatDisplayDate, todayISO } from "@/lib/dates";
import { parseAmount, sanitizeAmount, usagePercent } from "@/lib/money";
import { useBudget, type SavingGoal } from "@/store/budget";
import {
  AmountField,
  Notice,
  PillButton,
  TextField,
} from "@/components/budget/shared";

const EMPTY_GOAL = {
  name: "",
  targetAmount: "",
  savedAmount: "",
  targetDate: todayISO(),
  description: "",
};

export function SavingGoalsSection() {
  const colors = useAppColors();
  const { goals, addGoal, updateGoal, deleteGoal, addContribution } = useBudget();
  const [notice, setNotice] = useState<{ kind: "success" | "error"; text: string } | null>(
    null,
  );
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState(EMPTY_GOAL);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [detailsId, setDetailsId] = useState<string | null>(null);
  const [contribId, setContribId] = useState<string | null>(null);
  const [contribAmount, setContribAmount] = useState("");
  const [contribError, setContribError] = useState("");

  const summary = useMemo(() => {
    const target = goals.reduce((sum, goal) => sum + goal.targetAmount, 0);
    const saved = goals.reduce((sum, goal) => sum + goal.savedAmount, 0);
    return {
      target,
      saved,
      remaining: Math.max(target - saved, 0),
      progress: usagePercent(saved, target),
    };
  }, [goals]);

  const details = goals.find((goal) => goal.id === detailsId) ?? null;

  const openCreate = () => {
    setEditingId(null);
    setDraft(EMPTY_GOAL);
    setErrors({});
    setNotice(null);
    setEditorOpen(true);
  };

  const openEdit = (goal: SavingGoal) => {
    setEditingId(goal.id);
    setDraft({
      name: goal.name,
      targetAmount: String(goal.targetAmount),
      savedAmount: String(goal.savedAmount),
      targetDate: goal.targetDate,
      description: goal.description,
    });
    setErrors({});
    setNotice(null);
    setEditorOpen(true);
  };

  const saveGoal = () => {
    const nextErrors: Record<string, string> = {};
    if (!draft.name.trim()) nextErrors.name = "Enter a goal name.";
    const target = parseAmount(draft.targetAmount);
    if (target == null) nextErrors.targetAmount = "Enter a target greater than zero.";
    const saved = draft.savedAmount.trim()
      ? parseAmount(draft.savedAmount)
      : 0;
    if (saved == null) nextErrors.savedAmount = "Enter a valid saved amount.";
    if (Object.keys(nextErrors).length) {
      setErrors(nextErrors);
      return;
    }
    setSaving(true);
    if (editingId) {
      updateGoal(editingId, {
        name: draft.name.trim(),
        targetAmount: target!,
        savedAmount: saved ?? 0,
        targetDate: draft.targetDate,
        description: draft.description.trim(),
      });
      setNotice({ kind: "success", text: "Goal updated." });
    } else {
      addGoal({
        name: draft.name.trim(),
        targetAmount: target!,
        savedAmount: saved ?? 0,
        targetDate: draft.targetDate,
        description: draft.description.trim(),
      });
      setNotice({ kind: "success", text: "Goal created." });
    }
    setSaving(false);
    setEditorOpen(false);
  };

  const saveContribution = () => {
    const amount = parseAmount(contribAmount);
    if (!contribId || amount == null) {
      setContribError("Enter a contribution greater than zero.");
      return;
    }
    addContribution(contribId, amount);
    setContribId(null);
    setContribAmount("");
    setNotice({ kind: "success", text: "Contribution added." });
  };

  return (
    <View style={styles.wrap}>
      {notice ? <Notice kind={notice.kind} text={notice.text} /> : null}
      <AppCard style={styles.card}>
        <View style={styles.header}>
          <ThemedText style={[styles.heading, { color: colors.text }]}>
            Savings Summary
          </ThemedText>
          <PillButton label="Add Goal" tone="primary" onPress={openCreate} />
        </View>
        <View style={styles.grid}>
          <Metric label="Total target" value={formatINR(summary.target)} />
          <Metric label="Total saved" value={formatINR(summary.saved)} />
          <Metric label="Remaining" value={formatINR(summary.remaining)} />
          <Metric label="Overall progress" value={`${Math.round(summary.progress)}%`} />
        </View>
        <ProgressBar
          percentage={summary.progress}
          color={getBudgetColor(Math.min(summary.progress, 100))}
          height={8}
        />
      </AppCard>

      {goals.length === 0 ? (
        <AppCard style={styles.card}>
          <ThemedText style={{ color: colors.muted }}>
            No saving goals yet. Add an emergency fund, trip, or purchase target.
          </ThemedText>
        </AppCard>
      ) : (
        goals.map((goal) => {
          const remaining = Math.max(goal.targetAmount - goal.savedAmount, 0);
          const percent = usagePercent(goal.savedAmount, goal.targetAmount);
          return (
            <AppCard key={goal.id} style={styles.card}>
              <ThemedText style={[styles.heading, { color: colors.text }]}>
                {goal.name}
              </ThemedText>
              {goal.description ? (
                <ThemedText style={{ color: colors.muted }}>
                  {goal.description}
                </ThemedText>
              ) : null}
              <ThemedText style={{ color: colors.muted }}>
                Target {formatINR(goal.targetAmount)} by{" "}
                {formatDisplayDate(goal.targetDate)}
              </ThemedText>
              <ThemedText style={{ color: colors.text, fontWeight: "700" }}>
                Saved {formatINR(goal.savedAmount)} · Remaining {formatINR(remaining)}
              </ThemedText>
              <ProgressBar
                percentage={percent}
                color={getBudgetColor(Math.min(percent, 100))}
                height={7}
              />
              <View style={styles.actions}>
                <PillButton label="Edit Goal" onPress={() => openEdit(goal)} />
                <PillButton
                  label="Add Contribution"
                  onPress={() => {
                    setContribId(goal.id);
                    setContribAmount("");
                    setContribError("");
                    setNotice(null);
                  }}
                />
                <PillButton
                  label="View Details"
                  onPress={() => setDetailsId(goal.id)}
                />
                <PillButton
                  label="Delete Goal"
                  tone="danger"
                  onPress={() => {
                    deleteGoal(goal.id);
                    setNotice({ kind: "success", text: "Goal deleted." });
                  }}
                />
              </View>
            </AppCard>
          );
        })
      )}

      <FormSheet
        visible={editorOpen}
        title={editingId ? "Edit Goal" : "Create Goal"}
        onClose={() => setEditorOpen(false)}
      >
        <FormField label="Goal name" required error={errors.name}>
          <TextField
            value={draft.name}
            onChange={(value) => {
              setDraft((current) => ({ ...current, name: value }));
              setErrors((current) => ({ ...current, name: "" }));
            }}
            placeholder="Emergency fund"
            error={Boolean(errors.name)}
          />
        </FormField>
        <FormField label="Target amount" required error={errors.targetAmount}>
          <AmountField
            value={draft.targetAmount}
            onChange={(value) => {
              setDraft((current) => ({
                ...current,
                targetAmount: sanitizeAmount(value),
              }));
              setErrors((current) => ({ ...current, targetAmount: "" }));
            }}
            placeholder="Enter target"
            error={Boolean(errors.targetAmount)}
          />
        </FormField>
        <FormField label="Current saved amount" error={errors.savedAmount}>
          <AmountField
            value={draft.savedAmount}
            onChange={(value) => {
              setDraft((current) => ({
                ...current,
                savedAmount: sanitizeAmount(value),
              }));
              setErrors((current) => ({ ...current, savedAmount: "" }));
            }}
            placeholder="0"
            error={Boolean(errors.savedAmount)}
          />
        </FormField>
        <FormField label="Target date" required>
          <DatePickerField
            value={draft.targetDate}
            onChange={(value) =>
              setDraft((current) => ({ ...current, targetDate: value }))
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
          label={saving ? "Saving..." : "Save Goal"}
          tone="primary"
          onPress={saveGoal}
        />
      </FormSheet>

      <FormSheet
        visible={Boolean(contribId)}
        title="Add Contribution"
        onClose={() => setContribId(null)}
      >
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
        <PillButton label="Save contribution" tone="primary" onPress={saveContribution} />
      </FormSheet>

      <FormSheet
        visible={Boolean(details)}
        title={details?.name ?? "Goal Details"}
        onClose={() => setDetailsId(null)}
      >
        {details ? (
          <>
            <Metric label="Target" value={formatINR(details.targetAmount)} />
            <Metric label="Saved" value={formatINR(details.savedAmount)} />
            <Metric
              label="Remaining"
              value={formatINR(Math.max(details.targetAmount - details.savedAmount, 0))}
            />
            <Metric
              label="Target date"
              value={formatDisplayDate(details.targetDate)}
            />
            <ThemedText style={[styles.heading, { color: colors.text }]}>
              Contribution history
            </ThemedText>
            {details.contributions.length === 0 ? (
              <ThemedText style={{ color: colors.muted }}>
                No contributions yet.
              </ThemedText>
            ) : (
              details.contributions.map((item) => (
                <View key={item.id} style={styles.historyRow}>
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
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  historyRow: { gap: 2, paddingVertical: 6 },
});
