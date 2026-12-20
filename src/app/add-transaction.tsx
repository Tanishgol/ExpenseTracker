import { ThemedText } from "@/components/common/themed-text";
import { DatePickerField } from "@/components/forms/DatePickerField";
import {
  KeyboardField,
  KeyboardScrollView,
} from "@/components/forms/keyboard-scroll";
import { CategoryIcon } from "@/components/ui/CategoryIcon";
import { useToast } from "@/components/ui/Toast";
import {
  categoriesForType,
  getCategoryColor,
  type TransactionType,
} from "@/constants/categories";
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
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentRef,
} from "react";
import { Animated, Pressable, StyleSheet, TextInput, View } from "react-native";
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

// --- Memoized Subcomponents ---

const TypeToggle = memo(function TypeToggle({
  value,
  onChange,
}: {
  value: TransactionType;
  onChange: (next: TransactionType) => void;
}) {
  const colors = useAppColors();
  const [trackWidth, setTrackWidth] = useState(0);
  const progress = useRef(
    new Animated.Value(value === "income" ? 1 : 0),
  ).current;

  useEffect(() => {
    Animated.spring(progress, {
      toValue: value === "income" ? 1 : 0,
      useNativeDriver: false, // required for backgroundColor interpolation
      damping: 18,
      stiffness: 180,
      mass: 0.8,
    }).start();
  }, [progress, value]);

  const pillWidth = Math.max(0, (trackWidth - 8) / 2);

  const translateX = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [0, pillWidth],
  });

  const pillColor = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [colors.red, colors.green],
  });

  return (
    <View
      onLayout={(e) => setTrackWidth(e.nativeEvent.layout.width)}
      style={[toggleStyles.track, { backgroundColor: colors.bgInner }]}
    >
      {pillWidth > 0 ? (
        <Animated.View
          pointerEvents="none"
          style={[
            toggleStyles.pill,
            {
              width: pillWidth,
              backgroundColor: pillColor,
              transform: [{ translateX }],
            },
          ]}
        />
      ) : null}

      {(["expense", "income"] as const).map((option) => {
        const selected = value === option;
        return (
          <Pressable
            key={option}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            onPress={() => {
              if (option !== value) onChange(option);
            }}
            style={toggleStyles.item}
          >
            <ThemedText
              style={[
                toggleStyles.label,
                { color: selected ? colors.onAccent : colors.muted },
              ]}
            >
              {option === "expense" ? "Expense" : "Income"}
            </ThemedText>
          </Pressable>
        );
      })}
    </View>
  );
});

const CategoryOption = memo(function CategoryOption({
  name,
  selected,
  onSelect,
}: {
  name: string;
  selected: boolean;
  onSelect: (name: string) => void;
}) {
  const colors = useAppColors();
  const categoryColor = getCategoryColor(name, colors.green);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={name}
      onPress={() => onSelect(name)}
      style={({ pressed }) => [
        styles.categoryItem,
        { opacity: pressed ? 0.72 : 1 },
      ]}
    >
      <View
        style={[
          styles.categoryRing,
          { borderColor: selected ? categoryColor : "transparent" },
        ]}
      >
        <CategoryIcon category={name} shape="circle" size={20} boxSize={52} />
      </View>
      <ThemedText
        style={[
          styles.categoryLabel,
          {
            color: selected ? colors.text : colors.muted,
            fontWeight: selected ? "700" : "500",
          },
        ]}
        numberOfLines={2}
      >
        {name}
      </ThemedText>
    </Pressable>
  );
});

const ChoiceChip = memo(function ChoiceChip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  const colors = useAppColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        {
          backgroundColor: selected ? colors.green : colors.bgInner,
          opacity: pressed ? 0.78 : 1,
        },
      ]}
    >
      <ThemedText
        style={{
          color: selected ? colors.onAccent : colors.text,
          fontWeight: "700",
          fontSize: 13,
        }}
      >
        {label}
      </ThemedText>
    </Pressable>
  );
});

// --- Screen ---

export default function AddTransactionScreen() {
  const colors = useAppColors();
  const { code: currencyCode } = useCurrency();
  const { addTransaction, updateTransaction, transactions, ready } =
    useTransactions();
  const { wallets, ready: walletsReady } = useWallets();
  const { showToast } = useToast();
  const { defaultTransactionType, ready: profileReady } = useProfile();

  const params = useLocalSearchParams<{
    id?: string | string[];
    edit?: string | string[];
  }>();
  const rawId = typeof params.id === "string" ? params.id : params.id?.[0];
  const editFlag =
    typeof params.edit === "string" ? params.edit : params.edit?.[0];
  // The Add tab keeps old query params. Edit mode is only an explicit edit=1.
  const editId =
    editFlag === "1" && rawId && isTransactionUuid(rawId) ? rawId : undefined;

  const submitting = useRef(false);
  const reportedMissing = useRef(false);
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

  const formKey = editId ?? `new:${defaultTransactionType}`;
  const appliedKeyRef = useRef<string | null>(null);

  const activeWallets = useMemo(
    () => wallets.filter((wallet) => !wallet.archived),
    [wallets],
  );
  const categories = useMemo(() => categoriesForType(type), [type]);
  const amountColor = type === "income" ? colors.green : colors.red;

  const goBack = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
      return;
    }
    router.replace("/transaction" as Href);
  }, []);

  useEffect(() => {
    if (
      !profileReady ||
      !ready ||
      !walletsReady ||
      appliedKeyRef.current === formKey
    ) {
      return;
    }

    const fallbackWallet = defaultWalletId(wallets);

    if (editId) {
      const existing = transactions.find((tx) => tx.id === editId);
      if (!existing) {
        if (!reportedMissing.current) {
          reportedMissing.current = true;
          showToast("That transaction is no longer available.", "error");
          goBack();
        }
        return;
      }
      if (existing.transferId) {
        if (!reportedMissing.current) {
          reportedMissing.current = true;
          showToast("Transfers are changed from Wallets.", "error");
          router.replace("/wallet" as Href);
        }
        return;
      }

      appliedKeyRef.current = formKey;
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
      setErrors({});
    } else {
      appliedKeyRef.current = formKey;
      reportedMissing.current = false;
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
  }, [
    activeWallets,
    defaultTransactionType,
    editId,
    formKey,
    goBack,
    profileReady,
    ready,
    showToast,
    transactions,
    wallets,
    walletsReady,
  ]);

  const clearError = useCallback((field: keyof FormErrors) => {
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }, []);

  const handleSelectCategory = useCallback(
    (name: string) => {
      setCategory(name);
      clearError("category");
    },
    [clearError],
  );

  const handleTypeChange = useCallback(
    (next: TransactionType) => {
      setType(next);
      setCategory("");
      clearError("category");
    },
    [clearError],
  );

  const validate = useCallback((): FormErrors => {
    const next: FormErrors = {};
    if (!title.trim()) next.title = "Enter a title.";
    if (!category) next.category = "Choose a category.";
    if (parseAmount(amount) == null) {
      next.amount = "Enter an amount greater than zero.";
    }
    if (!isValidISODate(date)) next.date = "Choose a valid date.";
    if (
      activeWallets.length > 0 &&
      !activeWallets.some((wallet) => wallet.id === walletId)
    ) {
      next.wallet = "Choose a wallet.";
    }
    return next;
  }, [activeWallets, amount, category, date, title, walletId]);

  const resetForm = useCallback(() => {
    setType(defaultTransactionType);
    setTitle("");
    setCategory("");
    setAmount("");
    setDate(todayISO());
    setPayment("Card");
    setWalletId(defaultWalletId(wallets));
    setNote("");
    setErrors({});
  }, [defaultTransactionType, wallets]);

  const onSubmit = useCallback(async () => {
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
  }, [
    addTransaction,
    amount,
    category,
    date,
    editId,
    goBack,
    note,
    payment,
    resetForm,
    saving,
    showToast,
    title,
    type,
    updateTransaction,
    validate,
    walletId,
  ]);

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
          {/* Header */}
          <View style={styles.header}>
            <ThemedText style={[styles.title, { color: colors.text }]}>
              {editId ? "Edit transaction" : "Add transaction"}
            </ThemedText>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close"
              onPress={goBack}
              hitSlop={8}
              style={({ pressed }) => [
                styles.close,
                {
                  backgroundColor: colors.bgInner,
                  opacity: pressed ? 0.65 : 1,
                },
              ]}
            >
              <ThemedText style={{ color: colors.muted, fontSize: 18 }}>
                ×
              </ThemedText>
            </Pressable>
          </View>

          {/* Animated Expense / Income Toggle */}
          <TypeToggle value={type} onChange={handleTypeChange} />

          {/* Amount Input */}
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
              style={[
                styles.amountInput,
                {
                  color: colors.text,
                  borderBottomColor: errors.amount ? colors.red : colors.grid,
                },
              ]}
            />
            {errors.amount ? (
              <ThemedText
                style={[styles.error, styles.centeredError, { color: colors.red }]}
              >
                {errors.amount}
              </ThemedText>
            ) : null}
          </View>

          {/* Category Grid */}
          <View style={styles.section}>
            <ThemedText style={[styles.sectionLabel, { color: colors.text }]}>
              Category
            </ThemedText>
            <View style={styles.categoryGrid}>
              {categories.map((name) => (
                <CategoryOption
                  key={name}
                  name={name}
                  selected={category === name}
                  onSelect={handleSelectCategory}
                />
              ))}
            </View>
            {errors.category ? (
              <ThemedText style={[styles.error, { color: colors.red }]}>
                {errors.category}
              </ThemedText>
            ) : null}
          </View>

          {/* Title */}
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
                styles.input,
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

          {/* Date */}
          <View style={styles.sectionTight}>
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
          </View>

          {/* Wallet */}
          {activeWallets.length > 0 ? (
            <View style={styles.section}>
              <ThemedText style={[styles.sectionLabel, { color: colors.text }]}>
                Wallet
              </ThemedText>
              <View style={styles.chipRow}>
                {activeWallets.map((wallet) => (
                  <ChoiceChip
                    key={wallet.id}
                    label={wallet.name}
                    selected={walletId === wallet.id}
                    onPress={() => {
                      setWalletId(wallet.id);
                      clearError("wallet");
                    }}
                  />
                ))}
              </View>
              {errors.wallet ? (
                <ThemedText style={[styles.error, { color: colors.red }]}>
                  {errors.wallet}
                </ThemedText>
              ) : null}
            </View>
          ) : null}

          {/* Payment Method */}
          <View style={styles.section}>
            <ThemedText style={[styles.sectionLabel, { color: colors.text }]}>
              Payment
            </ThemedText>
            <View style={styles.chipRow}>
              {PAYMENT_METHODS.map((method) => (
                <ChoiceChip
                  key={method}
                  label={method}
                  selected={payment === method}
                  onPress={() => setPayment(method)}
                />
              ))}
            </View>
          </View>

          {/* Note */}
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
                styles.input,
                {
                  color: colors.text,
                  backgroundColor: colors.bgInner,
                  borderColor: colors.grid,
                },
              ]}
            />
          </View>

          {/* Submit */}
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: saving, busy: saving }}
            disabled={saving}
            onPress={onSubmit}
            style={({ pressed }) => [
              styles.save,
              {
                backgroundColor: colors.accent,
                opacity: saving ? 0.6 : pressed ? 0.86 : 1,
                transform: [{ scale: pressed && !saving ? 0.99 : 1 }],
              },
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

const toggleStyles = StyleSheet.create({
  track: {
    flexDirection: "row",
    borderRadius: 14,
    padding: 4,
    position: "relative",
  },
  pill: {
    position: "absolute",
    top: 4,
    bottom: 4,
    left: 4,
    borderRadius: 11,
  },
  item: {
    flex: 1,
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 1,
  },
  label: {
    fontSize: 15,
    fontWeight: "700",
  },
});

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
  amountBlock: {
    alignItems: "center",
    gap: 4,
    paddingVertical: 8,
  },
  currencyCode: { fontSize: 13, fontWeight: "700", letterSpacing: 0.4 },
  amountInput: {
    minWidth: 160,
    textAlign: "center",
    fontSize: 40,
    lineHeight: 48,
    fontWeight: "800",
    paddingVertical: 4,
    borderBottomWidth: 1.5,
  },
  section: { gap: 10 },
  sectionTight: { gap: 6 },
  sectionLabel: { fontSize: 15, fontWeight: "700" },
  categoryGrid: { flexDirection: "row", flexWrap: "wrap" },
  categoryItem: {
    width: "25%",
    alignItems: "center",
    gap: 6,
    marginBottom: 14,
  },
  categoryRing: {
    borderWidth: 2,
    borderRadius: 999,
    padding: 2,
  },
  categoryLabel: { fontSize: 12, textAlign: "center" },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    minHeight: 36,
    borderRadius: 999,
    paddingHorizontal: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    fontSize: 15,
  },
  error: { fontSize: 12, fontWeight: "600" },
  centeredError: { textAlign: "center" },
  save: {
    minHeight: 52,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 8,
  },
  saveText: { fontSize: 16, fontWeight: "700" },
});
