import { useMemo, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { ThemedText } from "@/components/themed-text";
import { AppCard } from "@/components/ui/AppCard";
import { DatePickerField } from "@/components/ui/DatePickerField";
import { FormField } from "@/components/ui/FormField";
import { SelectMenu } from "@/components/ui/SelectMenu";
import { categoriesForType, type TransactionType } from "@/constants/categories";
import {
  APP_CURRENCY,
  AppSpacing,
  BottomTabInset,
} from "@/constants/theme";
import { useAppColors } from "@/hooks/theme-preference";
import { isValidISODate, todayISO } from "@/lib/dates";
import { useTransactions } from "@/store/transactions";

type FormErrors = {
  title?: string;
  type?: string;
  category?: string;
  amount?: string;
  date?: string;
};

const TYPE_OPTIONS = ["Expense", "Income"] as const;

function sanitizeAmount(value: string): string {
  const cleaned = value.replace(/[^\d.]/g, "");
  const [whole, ...rest] = cleaned.split(".");
  if (rest.length === 0) return whole;
  return `${whole}.${rest.join("").slice(0, 2)}`;
}

function parseAmount(value: string): number | null {
  if (!value.trim()) return null;
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount <= 0) return null;
  return Math.round(amount * 100) / 100;
}

export default function AddTransactionScreen() {
  const colors = useAppColors();
  const { addTransaction } = useTransactions();
  const [title, setTitle] = useState("");
  const [typeLabel, setTypeLabel] = useState<(typeof TYPE_OPTIONS)[number] | "">(
    "Expense",
  );
  const [category, setCategory] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(todayISO());
  const [description, setDescription] = useState("");
  const [errors, setErrors] = useState<FormErrors>({});
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{
    kind: "success" | "error";
    text: string;
  } | null>(null);

  const type: TransactionType | "" =
    typeLabel === "Income"
      ? "income"
      : typeLabel === "Expense"
        ? "expense"
        : "";
  const categoryOptions = useMemo(
    () => (type ? categoriesForType(type) : []),
    [type],
  );

  const goBack = () => {
    if (router.canGoBack()) {
      router.back();
      return;
    }
    router.replace("/transaction");
  };

  const validate = (): FormErrors => {
    const next: FormErrors = {};
    if (!title.trim()) next.title = "Please enter a transaction title.";
    if (!type) next.type = "Please choose Expense or Income.";
    if (!category) next.category = "Please select a category.";
    const parsed = parseAmount(amount);
    if (parsed == null) next.amount = "Enter an amount greater than zero.";
    if (!isValidISODate(date)) next.date = "Please choose a valid date.";
    return next;
  };

  const onSubmit = async () => {
    if (saving) return;
    const nextErrors = validate();
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      setNotice({
        kind: "error",
        text: "Please fix the highlighted fields and try again.",
      });
      return;
    }

    const parsed = parseAmount(amount);
    if (!type || parsed == null) return;

    setSaving(true);
    setNotice(null);
    try {
      await addTransaction({
        title: title.trim(),
        category,
        type,
        amount: parsed,
        date,
        description: description.trim(),
      });
      setNotice({
        kind: "success",
        text: "Transaction added successfully.",
      });
      setTimeout(goBack, 650);
    } catch {
      setNotice({
        kind: "error",
        text: "Could not save this transaction. Please try again.",
      });
      setSaving(false);
    }
  };

  return (
    <View style={[styles.page, { backgroundColor: colors.bgApp }]}>
      <SafeAreaView edges={["left", "right"]} style={styles.safeArea}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <ScrollView
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.heading}>
              <ThemedText style={[styles.title, { color: colors.text }]}>
                Add Transaction
              </ThemedText>
              <ThemedText style={[styles.subtitle, { color: colors.muted }]}>
                Record an expense or income. Fields marked * are required.
              </ThemedText>
            </View>

            {notice ? (
              <View
                style={[
                  styles.notice,
                  {
                    backgroundColor:
                      notice.kind === "success"
                        ? colors.incomeTint
                        : `${colors.red}22`,
                    borderColor:
                      notice.kind === "success" ? colors.green : colors.red,
                  },
                ]}
              >
                <ThemedText
                  style={{
                    color: notice.kind === "success" ? colors.green : colors.red,
                    fontWeight: "700",
                  }}
                >
                  {notice.text}
                </ThemedText>
              </View>
            ) : null}

            <AppCard style={styles.formCard}>
              <FormField label="Title" required error={errors.title}>
                <TextInput
                  value={title}
                  onChangeText={(value) => {
                    setTitle(value);
                    if (errors.title) setErrors((e) => ({ ...e, title: undefined }));
                  }}
                  placeholder="Enter transaction title"
                  placeholderTextColor={colors.muted}
                  style={[
                    styles.input,
                    {
                      color: colors.text,
                      backgroundColor: colors.bgInner,
                      borderColor: errors.title ? colors.red : colors.grid,
                    },
                  ]}
                />
              </FormField>

              <FormField
                label="Transaction Type"
                required
                error={errors.type}
              >
                <View style={styles.typeRow}>
                  {TYPE_OPTIONS.map((option) => {
                    const selected = typeLabel === option;
                    const accent =
                      option === "Income" ? colors.green : colors.red;
                    return (
                      <Pressable
                        key={option}
                        accessibilityRole="button"
                        accessibilityState={{ selected }}
                        onPress={() => {
                          setTypeLabel(option);
                          setCategory("");
                          setErrors((e) => ({
                            ...e,
                            type: undefined,
                            category: undefined,
                          }));
                        }}
                        style={[
                          styles.typeChip,
                          {
                            borderColor: selected ? accent : colors.grid,
                            backgroundColor: selected
                              ? `${accent}22`
                              : colors.bgInner,
                          },
                        ]}
                      >
                        <ThemedText
                          style={{
                            color: selected ? accent : colors.muted,
                            fontWeight: "700",
                          }}
                        >
                          {option}
                        </ThemedText>
                      </Pressable>
                    );
                  })}
                </View>
              </FormField>

              <FormField label="Category" required error={errors.category}>
                <SelectMenu
                  value={category}
                  placeholder={
                    type
                      ? "Select a category"
                      : "Choose a transaction type first"
                  }
                  options={categoryOptions}
                  onChange={(value) => {
                    setCategory(value);
                    setErrors((e) => ({ ...e, category: undefined }));
                  }}
                  accessibilityLabel="Category"
                />
              </FormField>

              <FormField label="Amount" required error={errors.amount}>
                <View
                  style={[
                    styles.amountWrap,
                    {
                      backgroundColor: colors.bgInner,
                      borderColor: errors.amount ? colors.red : colors.grid,
                    },
                  ]}
                >
                  <ThemedText style={[styles.currency, { color: colors.muted }]}>
                    {APP_CURRENCY.symbol}
                  </ThemedText>
                  <TextInput
                    value={amount}
                    onChangeText={(value) => {
                      setAmount(sanitizeAmount(value));
                      if (errors.amount) {
                        setErrors((e) => ({ ...e, amount: undefined }));
                      }
                    }}
                    placeholder="Enter amount"
                    placeholderTextColor={colors.muted}
                    keyboardType="decimal-pad"
                    inputMode="decimal"
                    style={[styles.amountInput, { color: colors.text }]}
                  />
                </View>
              </FormField>

              <FormField label="Date" required error={errors.date}>
                <DatePickerField
                  value={date}
                  onChange={(next) => {
                    setDate(next);
                    setErrors((e) => ({ ...e, date: undefined }));
                  }}
                />
              </FormField>

              <FormField label="Description">
                <TextInput
                  value={description}
                  onChangeText={setDescription}
                  placeholder="Add a description (optional)"
                  placeholderTextColor={colors.muted}
                  multiline
                  textAlignVertical="top"
                  style={[
                    styles.input,
                    styles.textarea,
                    {
                      color: colors.text,
                      backgroundColor: colors.bgInner,
                      borderColor: colors.grid,
                    },
                  ]}
                />
              </FormField>
            </AppCard>

            <View style={styles.actions}>
              <TouchableOpacity
                accessibilityRole="button"
                disabled={saving}
                onPress={onSubmit}
                style={[
                  styles.primary,
                  {
                    backgroundColor: colors.green,
                    opacity: saving ? 0.65 : 1,
                  },
                ]}
              >
                <ThemedText
                  style={[styles.primaryText, { color: colors.onAccent }]}
                >
                  {saving ? "Saving..." : "Add Transaction"}
                </ThemedText>
              </TouchableOpacity>
              <TouchableOpacity
                accessibilityRole="button"
                disabled={saving}
                onPress={goBack}
                style={[
                  styles.secondary,
                  { borderColor: colors.grid, backgroundColor: colors.bgCard },
                ]}
              >
                <ThemedText style={[styles.secondaryText, { color: colors.text }]}>
                  Cancel
                </ThemedText>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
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
    gap: 14,
    maxWidth: 720,
    width: "100%",
    alignSelf: "center",
  },
  heading: { gap: 4 },
  title: { fontSize: 24, fontWeight: "700" },
  subtitle: { fontSize: 13, lineHeight: 18 },
  notice: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  formCard: { padding: 16, gap: 16, borderRadius: 16 },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    fontSize: 15,
  },
  textarea: {
    minHeight: 110,
    paddingTop: 12,
    paddingBottom: 12,
  },
  typeRow: { flexDirection: "row", gap: 10 },
  typeChip: {
    flex: 1,
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  amountWrap: {
    minHeight: 48,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  currency: { fontSize: 16, fontWeight: "700" },
  amountInput: { flex: 1, fontSize: 15, paddingVertical: 12 },
  actions: { gap: 10 },
  primary: {
    minHeight: 50,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryText: { fontSize: 16, fontWeight: "700" },
  secondary: {
    minHeight: 50,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryText: { fontSize: 16, fontWeight: "700" },
});
