import { ThemedText } from "@/components/common/themed-text";
import { DatePickerField } from "@/components/forms/DatePickerField";
import { KeyboardField, KeyboardScrollView } from "@/components/forms/keyboard-scroll";
import { CategoryIcon } from "@/components/ui/CategoryIcon";
import { useToast } from "@/components/ui/Toast";
import { categoriesForType, type TransactionType } from "@/constants/categories";
import { AppSpacing, BottomTabInset } from "@/constants/theme";
import { useAppColors } from "@/hooks/theme-preference";
import { useCurrency } from "@/hooks/use-currency";
import { useProfile } from "@/store/profile";
import { useTransactions } from "@/store/transactions";
import { useWallets } from "@/store/wallets";
import { isValidISODate, todayISO } from "@/utils/dates";
import { parseAmount, sanitizeAmount } from "@/utils/money";
import { isTransactionUuid } from "@/utils/transaction-id";
import { defaultWalletId } from "@/utils/wallets";
import { router, useLocalSearchParams, type Href } from "expo-router";
import {
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
    type ComponentRef,
} from "react";
import {
    Pressable,
    StyleSheet,
    TextInput,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

type FormErrors = {
  title?: string;
  category?: string;
  amount?: string;
  date?: string;
  wallet?: string;
};

const PAYMENT_METHODS = ["Card", "Cash", "Bank"] as const;
type PaymentMethod = (typeof PAYMENT_METHODS)[number];

const NOTE_MAX = 200;
const TITLE_MAX = 60;
const AMOUNT_MAX = 10;

export default function AddTransactionScreen() {
  const colors = useAppColors();
  const { code: currencyCode } = useCurrency();
  const { addTransaction, updateTransaction, transactions, ready } =
    useTransactions();
  const { wallets, ready: walletsReady } = useWallets();  
  const { showToast } = useToast();
  const { defaultTransactionType, ready: profileReady } = useProfile();
  const params = useLocalSearchParams<{ id?: string | string[]; edit?: string | string[] }>();
  const rawId = typeof params.id === "string" ? params.id : params.id?.[0];
  const editFlag = typeof params.edit === "string" ? params.edit : params.edit?.[0];
  // The Add tab keeps old query params. Edit mode is only an explicit edit=1.
  const editId = editFlag === "1" && rawId && isTransactionUuid(rawId) ? rawId : undefined;
  const submitting = useRef(false);
  const titleRef = useRef<ComponentRef<typeof TextInput>>(null);
  const noteRef = useRef<ComponentRef<typeof TextInput>>(null);

  const [type, setType] = useState<TransactionType>("expense");
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(todayISO());
  const [payment, setPayment] = useState<PaymentMethod>("Card");
  const [walletId, setWalletId] = useState("");
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<FormErrors>({});
  const [saving, setSaving] = useState(false);

  const categories = useMemo(() => categoriesForType(type), [type]);
  const amountColor = type === "income" ? colors.green : colors.red;
  const formKey = editId ?? `new:${defaultTransactionType}`;
  const [appliedKey, setAppliedKey] = useState<string | null>(null);
  const reportedMissing = useRef(false);

  const goBack = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
      return;
    }
    router.replace("/transaction" as Href);
  }, []);

  if (profileReady && ready && walletsReady && appliedKey !== formKey) {
    const activeWallets = wallets.filter((wallet) => !wallet.archived);
    const fallbackWallet = defaultWalletId(wallets);
    if (editId) {
      const existing = transactions.find((tx) => tx.id === editId);
      if (existing && !existing.transferId) {
        setAppliedKey(formKey);
        setType(existing.type);
        setTitle(existing.title);
        setCategory(existing.category);
        setAmount(String(existing.amount));
        setDate(existing.date);
        setPayment(
          existing.paymentMethod === "Cash" || existing.paymentMethod === "Bank"
            ? existing.paymentMethod
            : "Card",
        );
        setWalletId(
          activeWallets.some((wallet) => wallet.id === existing.walletId)
            ? existing.walletId ?? ""
            : fallbackWallet,
        );
        setNote(existing.description);
      }
    } else {
      setAppliedKey(formKey);
      setType(defaultTransactionType);
      setTitle("");
      setCategory("");
      setAmount("");
      setDate(todayISO());
      setPayment("Card");
      setWalletId(fallbackWallet);
      setNote("");
      setErrors({});
    }
  }

  useEffect(() => {
    if (!profileReady || !ready || !walletsReady || !editId || reportedMissing.current) {
      return;
    }
    const existing = transactions.find((tx) => tx.id === editId);
    if (!existing) {
      reportedMissing.current = true;
      showToast("That transaction is no longer available.", "error");
      goBack();
      return;
    }
    if (existing.transferId) {
      reportedMissing.current = true;
      showToast("Transfers are changed from Wallets.", "error");
      router.replace("/wallet" as Href);
    }
  }, [editId, goBack, profileReady, ready, showToast, transactions, walletsReady]);

  const clearError = (field: keyof FormErrors) => {
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const validate = (): FormErrors => {
    const next: FormErrors = {};
    if (!title.trim()) next.title = "Enter a title.";
    if (!category) next.category = "Choose a category.";
    if (parseAmount(amount) == null) next.amount = "Enter an amount greater than zero.";
    if (!isValidISODate(date)) next.date = "Choose a valid date.";
    const activeWallets = wallets.filter((wallet) => !wallet.archived);
    if (activeWallets.length > 0 && !activeWallets.some((wallet) => wallet.id === walletId)) {
      next.wallet = "Choose a wallet.";
    }
    return next;
  };

  const resetForm = () => {
    setType(defaultTransactionType);
    setTitle("");
    setCategory("");
    setAmount("");
    setDate(todayISO());
    setPayment("Card");
    setWalletId(defaultWalletId(wallets));
    setNote("");
    setErrors({});
  };

  const onSubmit = async () => {
    if (saving || submitting.current) return;
    const nextErrors = validate();
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      showToast("Please fix the highlighted fields and try again.", "error");
      return;
    }

    const parsed = parseAmount(amount);
    if (parsed == null) return;

    submitting.current = true;
    setSaving(true);
    const input = {
      title: title.trim(),
      category,
      type,
      amount: parsed,
      date,
      description: note.trim(),
      paymentMethod: payment,
      walletId: walletId || undefined,
    };
    try {
      if (editId) {
        updateTransaction(editId, input);
        showToast("Transaction updated.", "success");
      } else {
        await addTransaction(input);
        showToast("Transaction added successfully!", "success");
      }
      resetForm();
      router.setParams({ edit: "0", id: "" });
      goBack();
    } catch {
      showToast("Could not save this transaction. Please try again.", "error");
    } finally {
      submitting.current = false;
      setSaving(false);
    }
  };

  return (
    <View style={[styles.page, { backgroundColor: colors.bgApp }]}>
      <SafeAreaView edges={["left", "right"]} style={styles.safeArea}>
        <KeyboardScrollView
          style={styles.flex}
          padForKeyboard
          bottomOffset={88}
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
            <View style={styles.header}>
              <ThemedText style={[styles.title, { color: colors.text }]}>
                {editId ? "Edit transaction" : "Add transaction"}
              </ThemedText>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close"
                onPress={goBack}
                hitSlop={8}
                style={[styles.close, { backgroundColor: colors.bgInner }]}
              >
                <ThemedText style={{ color: colors.muted, fontSize: 18 }}>
                  ×
                </ThemedText>
              </Pressable>
            </View>

            <View style={[styles.segment, { backgroundColor: colors.bgInner }]}>
              {(["expense", "income"] as const).map((option) => {
                const selected = type === option;
                const label = option === "income" ? "Income" : "Expense";
                return (
                  <Pressable
                    key={option}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() => {
                      if (option === type) return;
                      setType(option);
                      setCategory("");
                      clearError("category");
                    }}
                    style={[
                      styles.segmentItem,
                      selected && { backgroundColor: colors.green },
                    ]}
                  >
                    <ThemedText
                      style={{
                        color: selected ? colors.onAccent : colors.muted,
                        fontWeight: "700",
                      }}
                    >
                      {label}
                    </ThemedText>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.amountBlock}>
              <ThemedText style={[styles.currencyCode, { color: amountColor }]}>
                {currencyCode}
              </ThemedText>
              <KeyboardField
                value={amount}
                onChangeText={(value) => {
                  setAmount(sanitizeAmount(value));
                  clearError("amount");
                }}
                placeholder="0.00"
                placeholderTextColor={colors.muted}
                keyboardType="decimal-pad"
                inputMode="decimal"
                maxLength={AMOUNT_MAX}
                accessibilityLabel="Amount"
                style={[styles.amountInput, { color: colors.text }]}
              />
              {errors.amount ? (
                <ThemedText style={[styles.error, { color: colors.red }]}>
                  {errors.amount}
                </ThemedText>
              ) : null}
            </View>

            <View style={styles.section}>
              <ThemedText style={[styles.sectionLabel, { color: colors.text }]}>
                Category
              </ThemedText>
              <View style={styles.categoryGrid}>
                {categories.map((name) => {
                  const selected = category === name;
                  return (
                    <Pressable
                      key={name}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      accessibilityLabel={name}
                      onPress={() => {
                        setCategory(name);
                        clearError("category");
                      }}
                      style={styles.categoryItem}
                    >
                      <View
                        style={
                          selected
                            ? [
                                styles.categorySelected,
                                { borderColor: colors.green },
                              ]
                            : undefined
                        }
                      >
                        <CategoryIcon
                          category={name}
                          shape="circle"
                          size={20}
                          boxSize={52}
                        />
                      </View>
                      <ThemedText
                        style={[
                          styles.categoryLabel,
                          { color: selected ? colors.text : colors.muted },
                        ]}
                        numberOfLines={2}
                      >
                        {name}
                      </ThemedText>
                    </Pressable>
                  );
                })}
              </View>
              {errors.category ? (
                <ThemedText style={[styles.error, { color: colors.red }]}>
                  {errors.category}
                </ThemedText>
              ) : null}
            </View>

            <View style={styles.section}>
              <ThemedText style={[styles.sectionLabel, { color: colors.text }]}>
                Title
              </ThemedText>
              <KeyboardField
                value={title}
                onChangeText={(value) => {
                  setTitle(value);
                  clearError("title");
                }}
                ref={titleRef}
                placeholder="What was this for?"
                placeholderTextColor={colors.muted}
                maxLength={TITLE_MAX}
                autoCapitalize="sentences"
                returnKeyType="next"
                blurOnSubmit={false}
                onSubmitEditing={() => noteRef.current?.focus()}
                accessibilityLabel="Title"
                style={[
                  styles.note,
                  {
                    color: colors.text,
                    backgroundColor: colors.bgInner,
                    borderColor: errors.title ? colors.red : colors.grid,
                  },
                ]}
              />
              {errors.title ? (
                <ThemedText style={[styles.error, { color: colors.red }]}>
                  {errors.title}
                </ThemedText>
              ) : null}
            </View>

            <DatePickerField
              presentation="row"
              value={date}
              onChange={(next) => {
                setDate(next);
                clearError("date");
              }}
            />
            {errors.date ? (
              <ThemedText style={[styles.error, { color: colors.red }]}>
                {errors.date}
              </ThemedText>
            ) : null}

            {wallets.some((wallet) => !wallet.archived) ? (
              <View style={styles.section}>
                <ThemedText style={[styles.sectionLabel, { color: colors.text }]}>
                  Wallet
                </ThemedText>
                <View style={styles.paymentRow}>
                  {wallets
                    .filter((wallet) => !wallet.archived)
                    .map((wallet) => {
                      const selected = walletId === wallet.id;
                      return (
                        <Pressable
                          key={wallet.id}
                          accessibilityRole="button"
                          accessibilityState={{ selected }}
                          onPress={() => {
                            setWalletId(wallet.id);
                            clearError("wallet");
                          }}
                          style={[
                            styles.paymentChip,
                            {
                              backgroundColor: selected
                                ? colors.green
                                : colors.bgInner,
                            },
                          ]}
                        >
                          <ThemedText
                            style={{
                              color: selected ? colors.onAccent : colors.text,
                              fontWeight: "700",
                            }}
                          >
                            {wallet.name}
                          </ThemedText>
                        </Pressable>
                      );
                    })}
                </View>
                {errors.wallet ? (
                  <ThemedText style={[styles.error, { color: colors.red }]}>
                    {errors.wallet}
                  </ThemedText>
                ) : null}
              </View>
            ) : null}

            <View style={styles.section}>
              <ThemedText style={[styles.sectionLabel, { color: colors.text }]}>
                Payment
              </ThemedText>
              <View style={styles.paymentRow}>
                {PAYMENT_METHODS.map((method) => {
                  const selected = payment === method;
                  return (
                    <Pressable
                      key={method}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      onPress={() => setPayment(method)}
                      style={[
                        styles.paymentChip,
                        {
                          backgroundColor: selected
                            ? colors.green
                            : colors.bgInner,
                        },
                      ]}
                    >
                      <ThemedText
                        style={{
                          color: selected ? colors.onAccent : colors.text,
                          fontWeight: "700",
                        }}
                      >
                        {method}
                      </ThemedText>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.section}>
              <ThemedText style={[styles.sectionLabel, { color: colors.text }]}>
                Note
              </ThemedText>
              <KeyboardField
                value={note}
                onChangeText={setNote}
                ref={noteRef}
                placeholder="Optional"
                placeholderTextColor={colors.muted}
                maxLength={NOTE_MAX}
                returnKeyType="done"
                accessibilityLabel="Note"
                style={[
                  styles.note,
                  {
                    color: colors.text,
                    backgroundColor: colors.bgInner,
                    borderColor: colors.grid,
                  },
                ]}
              />
            </View>

            <Pressable
              accessibilityRole="button"
              disabled={saving}
              onPress={onSubmit}
              style={[
                styles.save,
                { backgroundColor: colors.accent, opacity: saving ? 0.65 : 1 },
              ]}
            >
              <ThemedText style={[styles.saveText, { color: colors.accentText }]}>
                {saving
                  ? "Saving..."
                  : editId
                    ? "Save changes"
                    : "Save transaction"}
              </ThemedText>
            </Pressable>
        </KeyboardScrollView>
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
    gap: 18,
    maxWidth: 720,
    width: "100%",
    alignSelf: "center",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  title: { fontSize: 22, fontWeight: "700" },
  close: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  segment: {
    flexDirection: "row",
    borderRadius: 14,
    padding: 4,
    gap: 4,
  },
  segmentItem: {
    flex: 1,
    minHeight: 44,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  amountBlock: { alignItems: "center", gap: 2, paddingVertical: 8 },
  currencyCode: { fontSize: 13, fontWeight: "700", letterSpacing: 0.4 },
  amountInput: {
    minWidth: 140,
    textAlign: "center",
    fontSize: 40,
    lineHeight: 48,
    fontWeight: "800",
    paddingVertical: 0,
  },
  section: { gap: 12 },
  sectionLabel: { fontSize: 16, fontWeight: "700" },
  categoryGrid: { flexDirection: "row", flexWrap: "wrap" },
  categoryItem: {
    width: "25%",
    alignItems: "center",
    gap: 6,
    marginBottom: 14,
  },
  categorySelected: {
    borderWidth: 2,
    borderRadius: 999,
    padding: 2,
  },
  categoryLabel: { fontSize: 12, textAlign: "center" },
  paymentRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  paymentChip: {
    minHeight: 36,
    borderRadius: 999,
    paddingHorizontal: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  note: {
    minHeight: 48,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    fontSize: 15,
  },
  error: { fontSize: 12, fontWeight: "600" },
  save: {
    minHeight: 52,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 8,
  },
  saveText: { fontSize: 16, fontWeight: "700" },
});
