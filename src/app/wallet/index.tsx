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
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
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

// --- Screen ---

export default function WalletsScreen() {
  const colors = useAppColors();
  const { format, code } = useCurrency();
  const toast = useToast();
  const { showToast } = toast;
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
    updateTransfer,
    transferReviewIds,
  } = useWallets();

  const [sheet, setSheet] = useState<Sheet>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<WalletDraft>(() => EMPTY_DRAFT(code));
  const [opening, setOpening] = useState("");
  const [formError, setFormError] = useState("");

  const [fromId, setFromId] = useState("");
  const [toId, setToId] = useState("");
  const [transferAmount, setTransferAmount] = useState("");
  const [transferDate, setTransferDate] = useState(todayISO());
  const [transferNote, setTransferNote] = useState("");
  const [transferError, setTransferError] = useState("");
  const [editingTransferId, setEditingTransferId] = useState<string | null>(
    null,
  );
  const [transferSaving, setTransferSaving] = useState(false);

  const transferSaveLock = useRef(false);
  const consumedEditRef = useRef<string | null>(null);

  const params = useLocalSearchParams<{
    edit?: string | string[];
    transfer?: string | string[];
    t?: string | string[];
  }>();
  const editToken = typeof params.t === "string" ? params.t : params.t?.[0];
  const editParam =
    typeof params.edit === "string" ? params.edit : params.edit?.[0];
  const transferParam =
    typeof params.transfer === "string" ? params.transfer : params.transfer?.[0];

  // Hydrate edit sheets cleanly in useEffect instead of during render
  useEffect(() => {
    if (!editToken || editToken === consumedEditRef.current) return;

    if (editParam) {
      const wallet = wallets.find((item) => item.id === editParam);
      if (wallet) {
        consumedEditRef.current = editToken;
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
      return;
    }

    if (transferParam) {
      const transfer = transfers.find((item) => item.id === transferParam);
      if (transfer) {
        consumedEditRef.current = editToken;
        setEditingTransferId(transfer.id);
        setFromId(transfer.fromWalletId);
        setToId(transfer.toWalletId);
        setTransferAmount(String(transfer.amount));
        setTransferDate(transfer.date);
        setTransferNote(transfer.note);
        setTransferError("");
        setSheet("transfer");
      }
    }
  }, [editParam, editToken, transferParam, transfers, wallets]);

  useEffect(() => {
    if (sheet !== "transfer") transferSaveLock.current = false;
  }, [sheet]);

  const { summary, active, archived } = useMemo(
    () => ({
      summary: summarizeWallets(wallets, transactions, transfers),
      active: wallets.filter((wallet) => !wallet.archived),
      archived: wallets.filter((wallet) => wallet.archived),
    }),
    [wallets, transactions, transfers],
  );

  const transferPreview = useMemo(() => {
    if (!fromId || !toId || fromId === toId) return null;
    const source = wallets.find((wallet) => wallet.id === fromId);
    const target = wallets.find((wallet) => wallet.id === toId);
    if (!source || !target) return null;
    const editing = transfers.find((item) => item.id === editingTransferId);
    const restored =
      editing && editing.fromWalletId === source.id ? editing.amount : 0;
    const available =
      walletBalance(source, transactions, transfers) + restored;
    return `${source.name} → ${target.name} · Available ${format(available)}`;
  }, [
    editingTransferId,
    format,
    fromId,
    toId,
    transactions,
    transfers,
    wallets,
  ]);

  const openCreate = useCallback(() => {
    setEditingId(null);
    setDraft(EMPTY_DRAFT(code));
    setOpening("");
    setFormError("");
    setSheet("wallet");
  }, [code]);

  const openEdit = useCallback((wallet: WalletRecord) => {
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
  }, []);

  const openTransfer = useCallback(() => {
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
    setEditingTransferId(null);
    transferSaveLock.current = false;
    setTransferSaving(false);
    setSheet("transfer");
  }, [active, showToast, wallets]);

  const closeTransferSheet = useCallback(() => {
    setSheet(null);
    setEditingTransferId(null);
  }, []);

  const saveWallet = useCallback(() => {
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
  }, [addWallet, draft, editingId, opening, showToast, updateWallet]);

  const saveTransfer = useCallback(() => {
    if (transferSaveLock.current) return;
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
    transferSaveLock.current = true;
    setTransferSaving(true);
    try {
      const payload = {
        fromWalletId: fromId,
        toWalletId: toId,
        amount: roundMoney(amount),
        date: transferDate,
        note: transferNote,
      };
      if (editingTransferId) updateTransfer(editingTransferId, payload);
      else createTransfer(payload);
      setSheet(null);
      setEditingTransferId(null);
      showToast(editingTransferId ? "Transfer updated." : "Transfer saved.");
    } catch (error) {
      transferSaveLock.current = false;
      const message =
        error instanceof Error
          ? error.message
          : "Could not save this transfer.";
      setTransferError(message);
      if (message.includes("higher than the source wallet balance")) {
        toast.warning("Insufficient wallet balance.");
      } else {
        toast.error("Could not save this transfer.");
      }
    } finally {
      setTransferSaving(false);
    }
  }, [
    createTransfer,
    editingTransferId,
    fromId,
    showToast,
    toast,
    toId,
    transferAmount,
    transferDate,
    transferNote,
    updateTransfer,
  ]);

  const requestDelete = useCallback(
    (wallet: WalletRecord) => {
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
    },
    [archiveWallet, deleteWallet, showToast, transactions, transfers],
  );

  const openWalletDetail = useCallback((id: string) => {
    router.push(`/wallet/${id}` as Href);
  }, []);

  const unarchiveWallet = useCallback(
    (id: string) => {
      archiveWallet(id, false);
      showToast("Wallet restored.");
    },
    [archiveWallet, showToast],
  );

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
                style={({ pressed }) => [
                  styles.headerButton,
                  { borderColor: colors.grid },
                  pressed && styles.pressed,
                ]}
              >
                <TransferIcon color={colors.text} />
                <ThemedText style={{ color: colors.text, fontWeight: "700" }}>
                  Transfer
                </ThemedText>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={openCreate}
                style={({ pressed }) => [
                  styles.headerButton,
                  { backgroundColor: colors.green },
                  pressed && styles.pressedStrong,
                ]}
              >
                <ThemedText
                  style={{ color: colors.onAccent, fontWeight: "700" }}
                >
                  Add wallet
                </ThemedText>
              </Pressable>
            </View>
          </View>

          <View style={styles.summaryGrid}>
            <SummaryTile label="Total money" value={format(summary.total)} />
            <SummaryTile label="Cash" value={format(summary.cash)} />
            <SummaryTile label="Bank" value={format(summary.bank)} />
            <SummaryTile label="Cards" value={format(summary.cards)} />
          </View>

          <ThemedText style={[styles.meta, { color: colors.muted }]}>
            {summary.activeCount} active{" "}
            {summary.activeCount === 1 ? "wallet" : "wallets"}
          </ThemedText>

          {transferReviewIds.length > 0 ? (
            <ThemedText style={[styles.warningText, { color: colors.red }]}>
              {transferReviewIds.length === 1
                ? "One transfer does not match its transactions. It was left unchanged for review."
                : `${transferReviewIds.length} transfers do not match their transactions. They were left unchanged for review.`}
            </ThemedText>
          ) : null}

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
                onOpen={() => openWalletDetail(wallet.id)}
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
                  onOpen={() => openWalletDetail(wallet.id)}
                  onEdit={() => openEdit(wallet)}
                  onDelete={() => requestDelete(wallet)}
                  onUnarchive={() => unarchiveWallet(wallet.id)}
                />
              ))}
            </View>
          ) : null}
        </ScrollView>
      </SafeAreaView>

      {/* Wallet Create / Edit Sheet */}
      <FormSheet
        visible={sheet === "wallet"}
        title={editingId ? "Edit wallet" : "Add wallet"}
        onClose={() => setSheet(null)}
      >
        <FormField
          label="Wallet name"
          required
          error={formError && !draft.name.trim() ? formError : ""}
        >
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

        <ThemedText style={[styles.fieldLabel, { color: colors.text }]}>
          Wallet type
        </ThemedText>
        <View style={styles.choiceWrap}>
          {WALLET_TYPES.map((item) => {
            const selected = draft.type === item.id;
            return (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                onPress={() =>
                  setDraft((current) => ({ ...current, type: item.id }))
                }
                style={({ pressed }) => [
                  styles.choice,
                  {
                    borderColor: selected ? colors.green : colors.grid,
                    backgroundColor: selected
                      ? colors.incomeTint
                      : colors.bgInner,
                  },
                  pressed && styles.pressed,
                ]}
              >
                <WalletIcon
                  type={item.id}
                  color={selected ? colors.green : colors.muted}
                />
                <ThemedText
                  style={{
                    color: selected ? colors.green : colors.text,
                    fontWeight: "700",
                  }}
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

        <ThemedText style={[styles.fieldLabel, { color: colors.text }]}>
          Currency
        </ThemedText>
        <View style={styles.choiceWrap}>
          {CURRENCIES.map((item) => {
            const selected = draft.currency === item.code;
            return (
              <Pressable
                key={item.code}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                onPress={() =>
                  setDraft((current) => ({ ...current, currency: item.code }))
                }
                style={({ pressed }) => [
                  styles.choice,
                  {
                    borderColor: selected ? colors.green : colors.grid,
                    backgroundColor: selected
                      ? colors.incomeTint
                      : colors.bgInner,
                  },
                  pressed && styles.pressed,
                ]}
              >
                <ThemedText
                  style={{
                    color: selected ? colors.green : colors.text,
                    fontWeight: "700",
                  }}
                >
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

        <ThemedText style={[styles.fieldLabel, { color: colors.text }]}>
          Color
        </ThemedText>
        <View style={styles.colors}>
          {WALLET_COLOR_CHOICES.map((color) => {
            const selected = draft.color === color;
            return (
              <Pressable
                key={color}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                accessibilityLabel={`Color ${color}`}
                onPress={() => setDraft((current) => ({ ...current, color }))}
                style={({ pressed }) => [
                  styles.swatchRing,
                  { borderColor: selected ? colors.text : "transparent" },
                  pressed && styles.pressed,
                ]}
              >
                <View style={[styles.swatch, { backgroundColor: color }]} />
              </Pressable>
            );
          })}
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
            style={({ pressed }) => [
              styles.formButton,
              { borderColor: colors.grid },
              pressed && styles.pressed,
            ]}
          >
            <ThemedText style={{ color: colors.text, fontWeight: "700" }}>
              Cancel
            </ThemedText>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={saveWallet}
            style={({ pressed }) => [
              styles.formButton,
              { backgroundColor: colors.green },
              pressed && styles.pressedStrong,
            ]}
          >
            <ThemedText style={{ color: colors.onAccent, fontWeight: "700" }}>
              Save wallet
            </ThemedText>
          </Pressable>
        </View>
      </FormSheet>

      {/* Transfer Create / Edit Sheet */}
      <FormSheet
        visible={sheet === "transfer"}
        title={editingTransferId ? "Edit transfer" : "Transfer money"}
        onClose={closeTransferSheet}
      >
        <ThemedText style={[styles.fieldLabel, { color: colors.text }]}>
          From wallet
        </ThemedText>
        <WalletPicker
          wallets={active}
          selectedId={fromId}
          onSelect={setFromId}
        />

        <ThemedText style={[styles.fieldLabel, { color: colors.text }]}>
          To wallet
        </ThemedText>
        <WalletPicker wallets={active} selectedId={toId} onSelect={setToId} />

        {transferPreview ? (
          <ThemedText style={[styles.meta, { color: colors.muted }]}>
            {transferPreview}
          </ThemedText>
        ) : null}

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
            onPress={closeTransferSheet}
            style={({ pressed }) => [
              styles.formButton,
              { borderColor: colors.grid },
              pressed && styles.pressed,
            ]}
          >
            <ThemedText style={{ color: colors.text, fontWeight: "700" }}>
              Cancel
            </ThemedText>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{
              disabled: transferSaving,
              busy: transferSaving,
            }}
            onPress={saveTransfer}
            disabled={transferSaving}
            style={({ pressed }) => [
              styles.formButton,
              {
                backgroundColor: colors.green,
                opacity: transferSaving ? 0.6 : pressed ? 0.85 : 1,
              },
            ]}
          >
            <ThemedText style={{ color: colors.onAccent, fontWeight: "700" }}>
              {transferSaving
                ? "Saving…"
                : editingTransferId
                  ? "Save transfer"
                  : "Transfer"}
            </ThemedText>
          </Pressable>
        </View>
      </FormSheet>
    </View>
  );
}

// --- Memoized Subcomponents ---

const SummaryTile = memo(function SummaryTile({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  const colors = useAppColors();
  return (
    <View
      style={[
        styles.tile,
        { backgroundColor: colors.bgCard, borderColor: colors.grid },
      ]}
    >
      <ThemedText style={[styles.tileLabel, { color: colors.muted }]}>
        {label.toUpperCase()}
      </ThemedText>
      <ThemedText
        style={[styles.tileValue, { color: colors.text }]}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.75}
      >
        {value}
      </ThemedText>
    </View>
  );
});

const WalletCard = memo(function WalletCard({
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
        <ThemedText
          style={[styles.cardName, { color: colors.text }]}
          numberOfLines={1}
        >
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
          style={[
            styles.balance,
            { color: balance < 0 ? colors.red : colors.text },
          ]}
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
});

const TextAction = memo(function TextAction({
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
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      hitSlop={6}
      style={({ pressed }) => pressed && styles.pressed}
    >
      <ThemedText
        style={{
          color: danger ? colors.red : colors.green,
          fontWeight: "700",
          fontSize: 13,
        }}
      >
        {label}
      </ThemedText>
    </Pressable>
  );
});

const WalletPicker = memo(function WalletPicker({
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
            accessibilityState={{ selected }}
            onPress={() => onSelect(wallet.id)}
            style={({ pressed }) => [
              styles.choice,
              {
                borderColor: selected ? colors.green : colors.grid,
                backgroundColor: selected ? colors.incomeTint : colors.bgInner,
              },
              pressed && styles.pressed,
            ]}
          >
            <ThemedText
              style={{
                color: selected ? colors.green : colors.text,
                fontWeight: "700",
              }}
            >
              {wallet.name}
            </ThemedText>
          </Pressable>
        );
      })}
    </View>
  );
});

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
  pressed: { opacity: 0.72 },
  pressedStrong: { opacity: 0.85 },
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
    flexBasis: "47%",
    borderWidth: 1,
    borderRadius: 22,
    padding: 14,
    gap: 4,
  },
  tileLabel: { fontSize: 11, fontWeight: "700", letterSpacing: 0.6 },
  tileValue: { fontSize: 18, fontWeight: "800" },
  meta: { fontSize: 13 },
  warningText: { fontSize: 13, lineHeight: 18 },
  empty: { fontSize: 15, lineHeight: 22, paddingVertical: 12 },
  section: { gap: 10, marginTop: 8 },
  sectionLabel: { fontSize: 12, fontWeight: "700", letterSpacing: 0.8 },
  fieldLabel: { fontWeight: "700" },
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
  balance: { fontWeight: "800", flexShrink: 0 },
  cardActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    justifyContent: "flex-end",
  },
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
  colors: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  swatchRing: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  swatch: { width: 26, height: 26, borderRadius: 13 },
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
