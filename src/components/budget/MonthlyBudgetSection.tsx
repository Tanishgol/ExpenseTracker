import { useMemo, useState } from "react";
import { StyleSheet, TouchableOpacity, View } from "react-native";
import { ThemedText } from "@/components/themed-text";
import { AppCard } from "@/components/ui/AppCard";
import { CategoryIcon } from "@/components/ui/CategoryIcon";
import { FormField } from "@/components/ui/FormField";
import { FormSheet } from "@/components/ui/FormSheet";
import { ProgressBar } from "@/components/ui/ProgressBar";
import {
  TransactionRow,
  type TransactionItem,
} from "@/components/ui/TransactionRow";
import { formatINR, getBudgetColor } from "@/constants/theme";
import { useAppColors } from "@/hooks/theme-preference";
import {
  currentMonthKey,
  formatDisplayDate,
  formatMonthLabel,
  shiftMonthKey,
} from "@/lib/dates";
import { parseAmount, sanitizeAmount, usagePercent } from "@/lib/money";
import { useBudget, useMonthlyBudget } from "@/store/budget";
import {
  AmountField,
  Notice,
  PillButton,
  StatusChip,
} from "@/components/budget/shared";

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

export function MonthlyBudgetSection() {
  const colors = useAppColors();
  const { setMonthlyBudget, setCategoryLimit } = useBudget();
  const [monthKey, setMonthKey] = useState(currentMonthKey());
  const month = useMonthlyBudget(monthKey);
  const [notice, setNotice] = useState<{ kind: "success" | "error"; text: string } | null>(
    null,
  );
  const [budgetDraft, setBudgetDraft] = useState("");
  const [budgetError, setBudgetError] = useState("");
  const [editBudgetOpen, setEditBudgetOpen] = useState(false);
  const [categoryName, setCategoryName] = useState<string | null>(null);
  const [categoryDraft, setCategoryDraft] = useState("");
  const [categoryError, setCategoryError] = useState("");
  const [editCategoryOpen, setEditCategoryOpen] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);

  const progress = usagePercent(month.spent, month.monthlyBudget);
  const selected = useMemo(
    () => month.categories.find((item) => item.name === categoryName) ?? null,
    [categoryName, month.categories],
  );

  const openBudget = () => {
    setBudgetDraft(String(month.monthlyBudget));
    setBudgetError("");
    setNotice(null);
    setEditBudgetOpen(true);
  };

  const saveBudget = () => {
    const amount = parseAmount(budgetDraft);
    if (amount == null) {
      setBudgetError("Enter a monthly budget greater than zero.");
      return;
    }
    setMonthlyBudget(amount);
    setEditBudgetOpen(false);
    setNotice({ kind: "success", text: "Monthly budget updated." });
  };

  const openCategory = (name: string) => {
    const current = month.categories.find((item) => item.name === name);
    setCategoryName(name);
    setCategoryDraft(String(current?.limit ?? 0));
    setCategoryError("");
    setNotice(null);
    setEditCategoryOpen(true);
  };

  const saveCategory = () => {
    const amount = parseAmount(categoryDraft);
    if (!categoryName || amount == null) {
      setCategoryError("Enter a category limit greater than zero.");
      return;
    }
    setCategoryLimit(categoryName, amount);
    setEditCategoryOpen(false);
    setNotice({ kind: "success", text: `${categoryName} limit updated.` });
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.monthRow}>
        <TouchableOpacity onPress={() => setMonthKey((key) => shiftMonthKey(key, -1))}>
          <ThemedText style={{ color: colors.green, fontWeight: "700" }}>
            Prev
          </ThemedText>
        </TouchableOpacity>
        <ThemedText style={[styles.monthLabel, { color: colors.text }]}>
          {formatMonthLabel(monthKey)}
        </ThemedText>
        <TouchableOpacity onPress={() => setMonthKey((key) => shiftMonthKey(key, 1))}>
          <ThemedText style={{ color: colors.green, fontWeight: "700" }}>
            Next
          </ThemedText>
        </TouchableOpacity>
      </View>

      {notice ? <Notice kind={notice.kind} text={notice.text} /> : null}

      <AppCard style={styles.card}>
        <View style={styles.cardHeader}>
          <ThemedText style={[styles.heading, { color: colors.text }]}>
            Monthly Goals Overview
          </ThemedText>
          <PillButton label="Edit Total Budget" onPress={openBudget} tone="primary" />
        </View>
        <View style={styles.statGrid}>
          <Stat label="Income" value={formatINR(month.income)} />
          <Stat label="Target budget" value={formatINR(month.monthlyBudget)} />
          <Stat label="Spent" value={formatINR(month.spent)} />
          <Stat
            label="Remaining"
            value={formatINR(month.remaining)}
            tone={month.remaining < 0 ? "danger" : "ok"}
          />
        </View>
        <ProgressBar percentage={progress} color={getBudgetColor(progress)} height={8} />
        <View style={styles.progressMeta}>
          <ThemedText style={{ color: colors.muted }}>
            {Math.round(progress)}% of monthly budget used
          </ThemedText>
          <StatusChip percent={progress} />
        </View>
      </AppCard>

      <AppCard style={styles.card}>
        <ThemedText style={[styles.heading, { color: colors.text }]}>
          Monthly Insights
        </ThemedText>
        {month.categories
          .filter((item) => item.spent > 0 || item.limit > 0)
          .slice()
          .sort((a, b) => b.spent - a.spent)
          .map((item) => {
            const percent = usagePercent(item.spent, item.limit);
            const share =
              month.spent > 0 ? (item.spent / month.spent) * 100 : 0;
            return (
              <View key={item.name} style={styles.insightRow}>
                <View style={styles.insightHead}>
                  <ThemedText style={{ color: colors.text, fontWeight: "700" }}>
                    {item.name}
                  </ThemedText>
                  <ThemedText style={{ color: colors.muted }}>
                    {Math.round(share)}% of spend
                  </ThemedText>
                </View>
                <ProgressBar
                  percentage={percent}
                  color={getBudgetColor(percent)}
                  height={6}
                />
                <StatusChip percent={percent} />
              </View>
            );
          })}
      </AppCard>

      <ThemedText style={[styles.heading, { color: colors.text }]}>
        Budget Categories
      </ThemedText>
      {month.categories.map((item) => {
        const percent = usagePercent(item.spent, item.limit);
        return (
          <AppCard key={item.name} style={styles.card}>
            <View style={styles.catTop}>
              <View style={styles.catTitle}>
                <CategoryIcon category={item.name} size={16} boxSize={36} />
                <View style={{ flex: 1 }}>
                  <ThemedText style={{ color: colors.text, fontWeight: "700" }}>
                    {item.name}
                  </ThemedText>
                  <ThemedText style={{ color: colors.muted, fontSize: 12 }}>
                    {formatINR(item.spent)} of {formatINR(item.limit)}
                  </ThemedText>
                </View>
              </View>
              <StatusChip percent={percent} />
            </View>
            <ProgressBar
              percentage={percent}
              color={getBudgetColor(percent)}
              height={7}
            />
            <ThemedText style={{ color: colors.muted, fontSize: 12 }}>
              {Math.round(percent)}% used · Remaining{" "}
              {formatINR(item.limit - item.spent)}
            </ThemedText>
            <View style={styles.actions}>
              <PillButton label="Edit" onPress={() => openCategory(item.name)} />
              <PillButton
                label="View Details"
                onPress={() => {
                  setCategoryName(item.name);
                  setDetailsOpen(true);
                }}
              />
            </View>
          </AppCard>
        );
      })}

      <FormSheet
        visible={editBudgetOpen}
        title="Edit Total Budget"
        onClose={() => setEditBudgetOpen(false)}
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

      <FormSheet
        visible={editCategoryOpen}
        title={`Edit ${categoryName ?? "Category"} Budget`}
        onClose={() => setEditCategoryOpen(false)}
      >
        <FormField label="Category limit" required error={categoryError}>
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
        <PillButton label="Save limit" tone="primary" onPress={saveCategory} />
      </FormSheet>

      <FormSheet
        visible={detailsOpen}
        title={`${selected?.name ?? "Category"} Details`}
        onClose={() => setDetailsOpen(false)}
      >
        {selected ? (
          <>
            <Stat label="Monthly limit" value={formatINR(selected.limit)} />
            <Stat label="Total spent" value={formatINR(selected.spent)} />
            <Stat
              label="Remaining"
              value={formatINR(selected.limit - selected.spent)}
            />
            <ProgressBar
              percentage={usagePercent(selected.spent, selected.limit)}
              color={getBudgetColor(usagePercent(selected.spent, selected.limit))}
              height={8}
            />
            <StatusChip percent={usagePercent(selected.spent, selected.limit)} />
            <ThemedText style={[styles.heading, { color: colors.text }]}>
              Recent transactions
            </ThemedText>
            {selected.recent.length === 0 ? (
              <ThemedText style={{ color: colors.muted }}>
                No transactions in this category for {formatMonthLabel(monthKey)}.
              </ThemedText>
            ) : (
              selected.recent.map((tx) => (
                <TransactionRow key={tx.id} tx={toItem(tx)} variant="compact" />
              ))
            )}
          </>
        ) : null}
      </FormSheet>
    </View>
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
      <ThemedText style={{ color: colors.muted, fontSize: 12 }}>{label}</ThemedText>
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
  monthLabel: { fontSize: 16, fontWeight: "700" },
  card: { padding: 16, gap: 12, borderRadius: 16 },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  heading: { fontSize: 16, fontWeight: "700" },
  statGrid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  stat: { width: "47%", gap: 2 },
  progressMeta: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  insightRow: { gap: 6, paddingVertical: 6 },
  insightHead: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 8,
  },
  catTop: { gap: 8 },
  catTitle: { flexDirection: "row", alignItems: "center", gap: 10 },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
});
