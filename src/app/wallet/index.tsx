import { AmountField, TextField } from "@/components/budget/shared";
import { ThemedText } from "@/components/common/themed-text";
import { DatePickerField } from "@/components/forms/DatePickerField";
import { FormField } from "@/components/forms/FormField";
import { FormSheet } from "@/components/forms/FormSheet";
import { useToast } from "@/components/ui/Toast";
import { TransferIcon, WalletIcon } from "@/components/wallet/WalletIcon";
import { AppSpacing, BottomTabInset } from "@/constants/theme";
import { useAppColors } from "@/hooks/theme-preference";
import { useCurrency } from "@/hooks/use-currency";
import { useTransactions } from "@/store/transactions";
import { useWallets } from "@/store/wallets";
import {
    WALLET_COLOR_CHOICES,
    WALLET_TYPES,
    type WalletDraft,
    type WalletRecord,
} from "@/types/wallet";
import { CURRENCIES, type CurrencyCode } from "@/utils/currency";
import { isValidISODate, todayISO } from "@/utils/dates";
import { roundMoney } from "@/utils/money";
import { NAME_MAX, NOTE_MAX } from "@/utils/validation";
import {
    defaultWalletId,
    summarizeWallets,
    walletBalance,
    walletHasHistory,
    walletSubtitle,
} from "@/utils/wallets";
import { router, useLocalSearchParams, type Href } from "expo-router";
import { useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

type Sheet = "wallet" | "transfer" | null;

const EMPTY_DRAFT = (currency: CurrencyCode): WalletDraft => ({
  name: "",
  type: "cash",
  customType: "",
  initialBalance: 0,
  currency,
  description: "",
  color: WALLET_COLOR_CHOICES[0],
  nickname: "",
  lastFour: "",
});

function parseOpening(value: string): number | null {
  if (!value.trim()) return 0;
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount < 0) return null;
  return roundMoney(amount);
}

export default function WalletsScreen() {
  const colors = useAppColors();
  const { format, code } = useCurrency();
  const { showToast } = useToast();
  const { transactions } = useTransactions();
  const {
    wallets,
    transfers,
    addWallet,
    updateWallet,
    deleteWallet,
    archiveWallet,
    setDefaultWallet,
    createTransfer,
  } = useWallets();

  const [sheet, setSheet] = useState<Sheet>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<WalletDraft>(EMPTY_DRAFT(code));
  const [opening, setOpening] = useState("");
  const [formError, setFormError] = useState("");
  const [fromId, setFromId] = useState("");
  const [toId, setToId] = useState("");
  const [transferAmount, setTransferAmount] = useState("");
  const [transferDate, setTransferDate] = useState(todayISO());
  const [transferNote, setTransferNote] = useState("");
  const [transferError, setTransferError] = useState("");
  const params = useLocalSearchParams<{ edit?: string | string[]; t?: string | string[] }>();
  const editToken = typeof params.t === "string" ? params.t : params.t?.[0];
  const editParam = typeof params.edit === "string" ? params.edit : params.edit?.[0];
  const [consumedEdit, setConsumedEdit] = useState<string | null>(null);

  if (editToken && editParam && editToken !== consumedEdit) {
    const wallet = wallets.find((item) => item.id === editParam);
    if (wallet) {
      setConsumedEdit(editToken);
      setEditingId(wallet.id);
      setDraft({
        name: wallet.name,
        type: wallet.type,
        customType: wallet.customType,
        initialBalance: wallet.initialBalance,
        currency: wallet.currency,
        description: wallet.description,
        color: wallet.color,
        nickname: wallet.nickname,
        lastFour: wallet.lastFour,
      });
      setOpening(wallet.initialBalance ? String(wallet.initialBalance) : "");
      setFormError("");
      setSheet("wallet");
    }
  }

  const summary = summarizeWallets(wallets, transactions, transfers);
  const active = wallets.filter((wallet) => !wallet.archived);
  const archived = wallets.filter((wallet) => wallet.archived);
  const money = (value: number) => format(value);

  const openCreate = () => {
    setEditingId(null);
    setDraft(EMPTY_DRAFT(code));
    setOpening("");
    setFormError("");
    setSheet("wallet");
  };

  const openEdit = (wallet: WalletRecord) => {
    setEditingId(wallet.id);
    setDraft({
      name: wallet.name,
      type: wallet.type,
      customType: wallet.customType,
      initialBalance: wallet.initialBalance,
      currency: wallet.currency,
      description: wallet.description,
      color: wallet.color,
      nickname: wallet.nickname,
      lastFour: wallet.lastFour,
    });
    setOpening(wallet.initialBalance ? String(wallet.initialBalance) : "");
    setFormError("");
    setSheet("wallet");
  };

  const openTransfer = () => {
    if (active.length < 2) {
      showToast("Add at least two active wallets to transfer.", "error");
      return;
    }
    const source = defaultWalletId(wallets);
    const other = active.find((wallet) => wallet.id !== source)?.id ?? "";
    setFromId(source);
    setToId(other);
    setTransferAmount("");
    setTransferDate(todayISO());
    setTransferNote("");
    setTransferError("");
    setSheet("transfer");
  };

  const saveWallet = () => {
    if (!draft.name.trim()) {
      setFormError("Enter a wallet name.");
      return;
    }
    if (draft.type === "other" && !draft.customType.trim()) {
      setFormError("Enter a name for this wallet type.");
      return;
    }
    const initialBalance = parseOpening(opening);
    if (initialBalance == null) {
      setFormError("Enter an opening balance of zero or more.");
      return;
    }
    if (draft.lastFour && !/^\d{4}$/.test(draft.lastFour)) {
      setFormError("Last four digits must be exactly four numbers.");
      return;
    }
    const next = {
      ...draft,
      name: draft.name.trim(),
      customType: draft.customType.trim(),
      description: draft.description.trim(),
      nickname: draft.nickname.trim(),
      initialBalance,
    };
    if (editingId) updateWallet(editingId, next);
    else addWallet(next);
    setSheet(null);
    showToast(editingId ? "Wallet updated." : "Wallet saved.");
  };

  const saveTransfer = () => {
    const amount = Number(transferAmount);
    if (!fromId || !toId) {
      setTransferError("Choose both wallets.");
      return;
    }
    if (fromId === toId) {
      setTransferError("Choose two different wallets.");
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      setTransferError("Enter an amount greater than zero.");
      return;
    }
    if (!isValidISODate(transferDate)) {
      setTransferError("Choose a valid date.");
      return;
    }
    try {
      createTransfer({
        fromWalletId: fromId,
        toWalletId: toId,
        amount: roundMoney(amount),
        date: transferDate,
        note: transferNote,
      });
      setSheet(null);
      showToast("Transfer saved.");
    } catch (error) {
      setTransferError(
        error instanceof Error ? error.message : "Could not save this transfer.",
      );
    }
  };

  const requestDelete = (wallet: WalletRecord) => {
    const balance = walletBalance(wallet, transactions, transfers);
    const linked = walletHasHistory(wallet.id, transactions, transfers);
    if (balance !== 0 || linked) {
      Alert.alert(
        "Archive this wallet?",
        "This wallet still has a balance or transactions. Archive it to hide it without deleting that history.",
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Archive",
            onPress: () => {
              archiveWallet(wallet.id, true);
              showToast("Wallet archived.");
            },
          },
        ],
      );
      return;
    }
    Alert.alert(
      "Delete wallet?",
      `${wallet.name} has no balance and no transactions.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => {
            deleteWallet(wallet.id);
            showToast("Wallet deleted.");
          },
        },
      ],
    );
  };

  return (
    <View style={[styles.page, { backgroundColor: colors.bgApp }]}>
      <SafeAreaView edges={["left", "right"]} style={styles.safe}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.content}
        >
          <View style={styles.header}>
            <ThemedText style={[styles.title, { color: colors.text }]}>
              Wallets
            </ThemedText>
            <View style={styles.headerActions}>
              <Pressable
                accessibilityRole="button"
                onPress={openTransfer}
                style={[styles.headerButton, { borderColor: colors.grid }]}
              >
                <TransferIcon color={colors.text} />
                <ThemedText style={{ color: colors.text, fontWeight: "700" }}>
                  Transfer
                </ThemedText>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={openCreate}
                style={[styles.headerButton, { backgroundColor: colors.green }]}
              >
                <ThemedText style={{ color: colors.onAccent, fontWeight: "700" }}>
                  Add wallet
                </ThemedText>
              </Pressable>
            </View>
          </View>

          <View style={styles.summaryGrid}>
            <SummaryTile label="Total money" value={money(summary.total)} />
            <SummaryTile label="Cash" value={money(summary.cash)} />
            <SummaryTile label="Bank" value={money(summary.bank)} />
            <SummaryTile label="Cards" value={money(summary.cards)} />
          </View>
          <ThemedText style={{ color: colors.muted }}>
            {summary.activeCount} active{" "}
            {summary.activeCount === 1 ? "wallet" : "wallets"}
          </ThemedText>

          {active.length === 0 ? (
            <ThemedText style={[styles.empty, { color: colors.muted }]}>
              No wallets yet. Add a cash wallet, bank account, or card to track
              where your money is kept.
            </ThemedText>
          ) : (
            active.map((wallet) => (
              <WalletCard
                key={wallet.id}
                wallet={wallet}
                balance={walletBalance(wallet, transactions, transfers)}
                displayCode={code}
                onOpen={() => router.push(`/wallet/${wallet.id}` as Href)}
                onEdit={() => openEdit(wallet)}
                onDelete={() => requestDelete(wallet)}
                onDefault={() => setDefaultWallet(wallet.id)}
              />
            ))
          )}

          {archived.length > 0 ? (
            <View style={styles.section}>
              <ThemedText style={[styles.sectionLabel, { color: colors.muted }]}>
                ARCHIVED
              </ThemedText>
              {archived.map((wallet) => (
                <WalletCard
                  key={wallet.id}
                  wallet={wallet}
                  balance={walletBalance(wallet, transactions, transfers)}
                  displayCode={code}
                  onOpen={() => router.push(`/wallet/${wallet.id}` as Href)}
                  onEdit={() => openEdit(wallet)}
                  onDelete={() => requestDelete(wallet)}
                  onUnarchive={() => {
                    archiveWallet(wallet.id, false);
                    showToast("Wallet restored.");
                  }}
                />
              ))}
            </View>
          ) : null}
        </ScrollView>
      </SafeAreaView>

      <FormSheet
        visible={sheet === "wallet"}
        title={editingId ? "Edit wallet" : "Add wallet"}
        onClose={() => setSheet(null)}
      >
        <FormField label="Wallet name" required error={formError && !draft.name.trim() ? formError : ""}>
          <TextField
            value={draft.name}
            onChange={(name) => {
              setDraft((current) => ({ ...current, name }));
              setFormError("");
            }}
            placeholder="Commonwealth Bank"
            error={Boolean(formError) && !draft.name.trim()}
            autoCapitalize="words"
            maxLength={NAME_MAX}
            accessibilityLabel="Wallet name"
          />
        </FormField>
        <ThemedText style={{ color: colors.text, fontWeight: "700" }}>
          Wallet type
        </ThemedText>
        <View style={styles.choiceWrap}>
          {WALLET_TYPES.map((item) => {
            const selected = draft.type === item.id;
            return (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                onPress={() =>
                  setDraft((current) => ({ ...current, type: item.id }))
                }
                style={[
                  styles.choice,
                  {
                    borderColor: selected ? colors.green : colors.grid,
                    backgroundColor: selected ? colors.incomeTint : colors.bgInner,
                  },
                ]}
              >
                <WalletIcon type={item.id} color={selected ? colors.green : colors.muted} />
                <ThemedText
                  style={{ color: selected ? colors.green : colors.text, fontWeight: "700" }}
                >
                  {item.label}
                </ThemedText>
              </Pressable>
            );
          })}
        </View>
        {draft.type === "other" ? (
          <FormField label="Custom type" required>
            <TextField
              value={draft.customType}
              onChange={(customType) =>
                setDraft((current) => ({ ...current, customType }))
              }
              placeholder="PayPal, crypto, or another store"
              autoCapitalize="words"
              maxLength={NAME_MAX}
              accessibilityLabel="Custom wallet type"
            />
          </FormField>
        ) : null}
        <FormField label="Opening balance">
          <AmountField
            value={opening}
            onChange={setOpening}
            placeholder="0.00"
            error={formError === "Enter an opening balance of zero or more."}
          />
        </FormField>
        <ThemedText style={{ color: colors.text, fontWeight: "700" }}>
          Currency
        </ThemedText>
        <View style={styles.choiceWrap}>
          {CURRENCIES.map((item) => {
            const selected = draft.currency === item.code;
            return (
              <Pressable
                key={item.code}
                accessibilityRole="button"
                onPress={() =>
                  setDraft((current) => ({ ...current, currency: item.code }))
                }
                style={[
                  styles.choice,
                  {
                    borderColor: selected ? colors.green : colors.grid,
                    backgroundColor: selected ? colors.incomeTint : colors.bgInner,
                  },
                ]}
              >
                <ThemedText style={{ color: colors.text, fontWeight: "700" }}>
                  {item.label}
                </ThemedText>
              </Pressable>
            );
          })}
        </View>
        <FormField label="Description">
          <TextField
            value={draft.description}
            onChange={(description) =>
              setDraft((current) => ({ ...current, description }))
            }
            placeholder="Optional"
            maxLength={NOTE_MAX}
            accessibilityLabel="Wallet description"
          />
        </FormField>
        <ThemedText style={{ color: colors.text, fontWeight: "700" }}>
          Color
        </ThemedText>
        <View style={styles.colors}>
          {WALLET_COLOR_CHOICES.map((color) => (
            <Pressable
              key={color}
              accessibilityRole="button"
              accessibilityLabel={`Color ${color}`}
              onPress={() => setDraft((current) => ({ ...current, color }))}
              style={[
                styles.swatch,
                { backgroundColor: color },
                draft.color === color && { borderColor: colors.text },
              ]}
            />
          ))}
        </View>
        <FormField label="Account nickname">
          <TextField
            value={draft.nickname}
            onChange={(nickname) =>
              setDraft((current) => ({ ...current, nickname }))
            }
            placeholder="Everyday spending"
            autoCapitalize="words"
            maxLength={NAME_MAX}
            accessibilityLabel="Account nickname"
          />
        </FormField>
        <FormField label="Last four digits">
          <TextField
            value={draft.lastFour}
            onChange={(lastFour) =>
              setDraft((current) => ({
                ...current,
                lastFour: lastFour.replace(/\D/g, "").slice(0, 4),
              }))
            }
            placeholder="1234"
            keyboard="number"
            maxLength={4}
            accessibilityLabel="Last four digits"
          />
        </FormField>
        {formError && draft.name.trim() ? (
          <ThemedText style={{ color: colors.red }}>{formError}</ThemedText>
        ) : null}
        <View style={styles.formActions}>
          <Pressable
            accessibilityRole="button"
            onPress={() => setSheet(null)}
            style={[styles.formButton, { borderColor: colors.grid }]}
          >
            <ThemedText style={{ color: colors.text, fontWeight: "700" }}>
              Cancel
            </ThemedText>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={saveWallet}
            style={[styles.formButton, { backgroundColor: colors.green }]}
          >
            <ThemedText style={{ color: colors.onAccent, fontWeight: "700" }}>
              Save wallet
            </ThemedText>
          </Pressable>
        </View>
      </FormSheet>

      <FormSheet
        visible={sheet === "transfer"}
        title="Transfer money"
        onClose={() => setSheet(null)}
      >
        <ThemedText style={{ color: colors.text, fontWeight: "700" }}>
          From wallet
        </ThemedText>
        <WalletPicker
          wallets={active}
          selectedId={fromId}
          onSelect={setFromId}
        />
        <ThemedText style={{ color: colors.text, fontWeight: "700" }}>
          To wallet
        </ThemedText>
        <WalletPicker wallets={active} selectedId={toId} onSelect={setToId} />
        <FormField label="Amount" required>
          <AmountField
            value={transferAmount}
            onChange={setTransferAmount}
            placeholder="0.00"
          />
        </FormField>
        <DatePickerField value={transferDate} onChange={setTransferDate} />
        <FormField label="Note">
          <TextField
            value={transferNote}
            onChange={setTransferNote}
            placeholder="Optional"
            maxLength={NOTE_MAX}
            accessibilityLabel="Transfer note"
          />
        </FormField>
        {transferError ? (
          <ThemedText style={{ color: colors.red }}>{transferError}</ThemedText>
        ) : null}
        <View style={styles.formActions}>
          <Pressable
            accessibilityRole="button"
            onPress={() => setSheet(null)}
            style={[styles.formButton, { borderColor: colors.grid }]}
          >
            <ThemedText style={{ color: colors.text, fontWeight: "700" }}>
              Cancel
            </ThemedText>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={saveTransfer}
            style={[styles.formButton, { backgroundColor: colors.green }]}
          >
            <ThemedText style={{ color: colors.onAccent, fontWeight: "700" }}>
              Transfer
            </ThemedText>
          </Pressable>
        </View>
      </FormSheet>
    </View>
  );
}

function SummaryTile({ label, value }: { label: string; value: string }) {
  const colors = useAppColors();
  return (
    <View
      style={[styles.tile, { backgroundColor: colors.bgCard, borderColor: colors.grid }]}
    >
      <ThemedText style={[styles.tileLabel, { color: colors.muted }]}>
        {label.toUpperCase()}
      </ThemedText>
      <ThemedText style={[styles.tileValue, { color: colors.text }]} numberOfLines={1}>
        {value}
      </ThemedText>
    </View>
  );
}

function WalletCard({
  wallet,
  balance,
  displayCode,
  onOpen,
  onEdit,
  onDelete,
  onDefault,
  onUnarchive,
}: {
  wallet: WalletRecord;
  balance: number;
  displayCode: string;
  onOpen: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onDefault?: () => void;
  onUnarchive?: () => void;
}) {
  const colors = useAppColors();
  const { format } = useCurrency();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${wallet.name}, ${format(balance)}`}
      onPress={onOpen}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: pressed ? colors.bgInner : colors.bgCard,
          borderColor: colors.grid,
        },
      ]}
    >
      <View style={[styles.icon, { backgroundColor: wallet.color }]}>
        <WalletIcon type={wallet.type} color="#ffffff" />
      </View>
      <View style={styles.cardCopy}>
        <ThemedText style={[styles.cardName, { color: colors.text }]} numberOfLines={1}>
          {wallet.name}
          {wallet.isDefault ? " · Default" : ""}
        </ThemedText>
        <ThemedText style={{ color: colors.muted }} numberOfLines={1}>
          {walletSubtitle(wallet)}
        </ThemedText>
        {wallet.currency !== displayCode ? (
          <ThemedText style={{ color: colors.muted, fontSize: 12 }}>
            Recorded in {wallet.currency}. Not converted.
          </ThemedText>
        ) : null}
      </View>
      <View style={styles.cardSide}>
        <ThemedText
          style={{ color: balance < 0 ? colors.red : colors.text, fontWeight: "800" }}
        >
          {format(balance)}
        </ThemedText>
        <View style={styles.cardActions}>
          <TextAction label="Edit" onPress={onEdit} />
          {onDefault && !wallet.isDefault ? (
            <TextAction label="Default" onPress={onDefault} />
          ) : null}
          {onUnarchive ? (
            <TextAction label="Restore" onPress={onUnarchive} />
          ) : (
            <TextAction label="Delete" onPress={onDelete} danger />
          )}
        </View>
      </View>
    </Pressable>
  );
}

function TextAction({
  label,
  onPress,
  danger,
}: {
  label: string;
  onPress: () => void;
  danger?: boolean;
}) {
  const colors = useAppColors();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} hitSlop={6}>
      <ThemedText style={{ color: danger ? colors.red : colors.green, fontWeight: "700" }}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

function WalletPicker({
  wallets,
  selectedId,
  onSelect,
}: {
  wallets: WalletRecord[];
  selectedId: string;
  onSelect: (id: string) => void;
}) {
  const colors = useAppColors();
  return (
    <View style={styles.choiceWrap}>
      {wallets.map((wallet) => {
        const selected = wallet.id === selectedId;
        return (
          <Pressable
            key={wallet.id}
            accessibilityRole="button"
            onPress={() => onSelect(wallet.id)}
            style={[
              styles.choice,
              {
                borderColor: selected ? colors.green : colors.grid,
                backgroundColor: selected ? colors.incomeTint : colors.bgInner,
              },
            ]}
          >
            <ThemedText style={{ color: colors.text, fontWeight: "700" }}>
              {wallet.name}
            </ThemedText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  safe: { flex: 1 },
  content: {
    paddingHorizontal: AppSpacing.s4,
    paddingTop: AppSpacing.s3,
    paddingBottom: BottomTabInset + AppSpacing.s4,
    gap: 12,
    maxWidth: 720,
    width: "100%",
    alignSelf: "center",
  },
  header: { gap: 12 },
  title: { fontSize: 28, fontWeight: "800" },
  headerActions: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  headerButton: {
    minHeight: 42,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "transparent",
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  summaryGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  tile: {
    flexGrow: 1,
    flexBasis: 150,
    borderWidth: 1,
    borderRadius: 22,
    padding: 14,
    gap: 4,
  },
  tileLabel: { fontSize: 11, fontWeight: "700", letterSpacing: 0.6 },
  tileValue: { fontSize: 18, fontWeight: "800" },
  empty: { fontSize: 15, lineHeight: 22 },
  section: { gap: 10, marginTop: 8 },
  sectionLabel: { fontSize: 12, fontWeight: "700", letterSpacing: 0.8 },
  card: {
    borderWidth: 1,
    borderRadius: 22,
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  icon: {
    width: 44,
    height: 44,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  cardCopy: { flex: 1, minWidth: 0, gap: 2 },
  cardName: { fontSize: 16, fontWeight: "800" },
  cardSide: { alignItems: "flex-end", gap: 6, maxWidth: "42%" },
  cardActions: { flexDirection: "row", flexWrap: "wrap", gap: 10, justifyContent: "flex-end" },
  choiceWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  choice: {
    borderWidth: 1,
    borderRadius: 14,
    minHeight: 42,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  colors: { flexDirection: "row", gap: 10 },
  swatch: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, borderColor: "transparent" },
  formActions: { flexDirection: "row", gap: 8 },
  formButton: {
    flex: 1,
    minHeight: 48,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "transparent",
    alignItems: "center",
    justifyContent: "center",
  },
});
