import { ThemedText } from "@/components/common/themed-text";
import { AppCard } from "@/components/ui/AppCard";
import { DatePickerField } from "@/components/forms/DatePickerField";
import { FormField } from "@/components/forms/FormField";
import { SelectMenu } from "@/components/forms/SelectMenu";
import { categoriesForType, type TransactionType } from "@/constants/categories";
import {
  APP_CURRENCY,
  AppSpacing,
  BottomTabInset,
} from "@/constants/theme";
import { useAppColors } from "@/hooks/theme-preference";
import { isValidISODate, todayISO } from "@/utils/dates";
import { parseAmount, sanitizeAmount } from "@/utils/money";
import { useProfile } from "@/store/profile";
import { useTransactions } from "@/store/transactions";
import { router, type Href } from "expo-router";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentRef,
} from "react";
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

type FormErrors = {
  title?: string;
  category?: string;
  amount?: string;
  date?: string;
};

type Notice = { kind: "success" | "error"; text: string };

const TYPE_OPTIONS = ["Expense", "Income"] as const;
type TypeLabel = (typeof TYPE_OPTIONS)[number];

const TITLE_MAX = 60;
const AMOUNT_MAX = 10;
const DESCRIPTION_MAX = 200;
const REDIRECT_DELAY_MS = 650;
const FOCUS_SCROLL_DELAY_MS = 120;
const FOCUS_SCROLL_OFFSET = 16;

export default function AddTransactionScreen() {
  const colors = useAppColors();
  const { addTransaction } = useTransactions();
  const { defaultTransactionType, ready: profileReady } = useProfile();
  const seededType = useRef(false);

  const [title, setTitle] = useState("");
  const [typeLabel, setTypeLabel] = useState<TypeLabel>("Expense");
  const [category, setCategory] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(todayISO());
  const [description, setDescription] = useState("");
  const [errors, setErrors] = useState<FormErrors>({});
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);

  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const amountRef = useRef<ComponentRef<typeof TextInput>>(null);
  const redirectTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const focusTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Positions used to scroll a field into view when it gets focus.
  const cardY = useRef(0);
  const fieldY = useRef<Record<string, number>>({});

  const type: TransactionType = typeLabel === "Income" ? "income" : "expense";
  const categoryOptions = useMemo(() => categoriesForType(type), [type]);

  useEffect(() => {
    if (!profileReady || seededType.current) return;
    setTypeLabel(defaultTransactionType === "income" ? "Income" : "Expense");
    seededType.current = true;
  }, [defaultTransactionType, profileReady]);

  // Clear pending timers if the screen unmounts first.
  useEffect(() => {
    return () => {
      if (redirectTimer.current) clearTimeout(redirectTimer.current);
      if (focusTimer.current) clearTimeout(focusTimer.current);
    };
  }, []);

  // Scroll to the banner once it has rendered (it sits just above the buttons).
  useEffect(() => {
    if (notice?.kind === "error") {
      scrollRef.current?.scrollToEnd({ animated: true });
    }
  }, [notice]);

  // Wait briefly so the keyboard has finished opening before scrolling.
  const scrollToField = (key: string) => {
    if (focusTimer.current) clearTimeout(focusTimer.current);
    focusTimer.current = setTimeout(() => {
      const y = cardY.current + (fieldY.current[key] ?? 0);
      scrollRef.current?.scrollTo({
        y: Math.max(0, y - FOCUS_SCROLL_OFFSET),
        animated: true,
      });
    }, FOCUS_SCROLL_DELAY_MS);
  };

  // Called on any edit: drop the banner and that field's error.
  const touch = (...fields: (keyof FormErrors)[]) => {
    setNotice((n) => (n ? null : n));
    if (fields.length === 0) return;
    setErrors((prev) => {
      if (!fields.some((f) => prev[f])) return prev;
      const next = { ...prev };
      fields.forEach((f) => delete next[f]);
      return next;
    });
  };

  const goBack = () => {
    if (router.canGoBack()) {
      router.back();
      return;
    }
    router.replace("/transaction" as Href);
  };

  const validate = (): FormErrors => {
    const next: FormErrors = {};
    if (!title.trim()) next.title = "Please enter a transaction title.";
    if (!category) next.category = "Please select a category.";
    if (parseAmount(amount) == null) {
      next.amount = "Enter an amount greater than zero.";
    }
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
    if (parsed == null) return;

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
      setNotice({ kind: "success", text: "Transaction added successfully." });
      redirectTimer.current = setTimeout(goBack, REDIRECT_DELAY_MS);
    } catch (error) {
      console.error("Failed to save transaction", error);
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
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
          <ScrollView
            ref={scrollRef}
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

            <View onLayout={(e) => (cardY.current = e.nativeEvent.layout.y)}>
              <AppCard style={styles.formCard}>
                <View
                  onLayout={(e) => {
                    fieldY.current.title = e.nativeEvent.layout.y;
                  }}
                >
                  <FormField label="Title" required error={errors.title}>
                    <TextInput
                      value={title}
                      onChangeText={(value) => {
                        setTitle(value);
                        touch("title");
                      }}
                      onFocus={() => scrollToField("title")}
                      placeholder="Enter transaction title"
                      placeholderTextColor={colors.muted}
                      maxLength={TITLE_MAX}
                      returnKeyType="next"
                      onSubmitEditing={() => amountRef.current?.focus()}
                      accessibilityLabel="Title"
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
                </View>

                <FormField label="Transaction Type" required>
                  <View style={styles.typeRow}>
                    {TYPE_OPTIONS.map((option) => {
                      const selected = typeLabel === option;
                      const isIncome = option === "Income";
                      const accent = isIncome ? colors.green : colors.red;
                      return (
                        <Pressable
                          key={option}
                          accessibilityRole="button"
                          accessibilityState={{ selected }}
                          onPress={() => {
                            setTypeLabel(option);
                            setCategory("");
                            touch("category");
                          }}
                          style={[
                            styles.typeChip,
                            {
                              borderColor: selected ? accent : colors.grid,
                              backgroundColor: selected
                                ? isIncome
                                  ? colors.incomeTint
                                  : colors.redTint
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
                    placeholder="Select a category"
                    options={categoryOptions}
                    onChange={(value) => {
                      setCategory(value);
                      touch("category");
                    }}
                    accessibilityLabel="Category"
                  />
                </FormField>

                <View
                  onLayout={(e) => {
                    fieldY.current.amount = e.nativeEvent.layout.y;
                  }}
                >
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
                      <ThemedText
                        style={[styles.currency, { color: colors.muted }]}
                      >
                        {APP_CURRENCY.symbol}
                      </ThemedText>
                      <TextInput
                        ref={amountRef}
                        value={amount}
                        onChangeText={(value) => {
                          setAmount(sanitizeAmount(value));
                          touch("amount");
                        }}
                        onFocus={() => scrollToField("amount")}
                        placeholder="Enter amount"
                        placeholderTextColor={colors.muted}
                        keyboardType="decimal-pad"
                        inputMode="decimal"
                        maxLength={AMOUNT_MAX}
                        returnKeyType="done"
                        accessibilityLabel="Amount"
                        style={[styles.amountInput, { color: colors.text }]}
                      />
                    </View>
                  </FormField>
                </View>

                <FormField label="Date" required error={errors.date}>
                  <DatePickerField
                    value={date}
                    onChange={(next) => {
                      setDate(next);
                      touch("date");
                    }}
                  />
                </FormField>

                <View
                  onLayout={(e) => {
                    fieldY.current.description = e.nativeEvent.layout.y;
                  }}
                >
                  <FormField label="Description">
                    <TextInput
                      value={description}
                      onChangeText={(value) => {
                        setDescription(value);
                        touch();
                      }}
                      onFocus={() => scrollToField("description")}
                      placeholder="Add a description (optional)"
                      placeholderTextColor={colors.muted}
                      maxLength={DESCRIPTION_MAX}
                      multiline
                      textAlignVertical="top"
                      accessibilityLabel="Description"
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
                </View>
              </AppCard>
            </View>

            {notice ? (
              <View
                accessibilityRole="alert"
                accessibilityLiveRegion="polite"
                style={[
                  styles.notice,
                  {
                    backgroundColor:
                      notice.kind === "success"
                        ? colors.incomeTint
                        : colors.redTint,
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