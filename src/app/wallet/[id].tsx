import { ThemedText } from "@/components/common/themed-text";
import { CategoryIcon } from "@/components/ui/CategoryIcon";
import { useToast } from "@/components/ui/Toast";
import { WalletIcon } from "@/components/wallet/WalletIcon";
import { AppSpacing, BottomTabInset } from "@/constants/theme";
import { useAppColors } from "@/hooks/theme-preference";
import { useCurrency } from "@/hooks/use-currency";
import { useTransactions } from "@/store/transactions";
import { useWallets } from "@/store/wallets";
import { isTransfer, type TransactionRecord } from "@/types/transaction";
import { formatDisplayDate } from "@/utils/dates";
import {
  walletActivity,
  walletBalance,
  walletSubtitle,
  walletTypeLabel,
} from "@/utils/wallets";
import { router, useLocalSearchParams, type Href } from "expo-router";
import { memo, useCallback, useMemo } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function WalletDetailScreen() {
  const colors = useAppColors();
  const { format, code } = useCurrency();
  const { showToast } = useToast();
  const { transactions, removeTransaction } = useTransactions();
  const { wallets, transfers, archiveWallet, setDefaultWallet, removeTransfer } =
    useWallets();

  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const id = typeof params.id === "string" ? params.id : params.id?.[0];

  const wallet = useMemo(
    () => wallets.find((item) => item.id === id),
    [wallets, id],
  );

  const balance = useMemo(
    () => (wallet ? walletBalance(wallet, transactions, transfers) : 0),
    [wallet, transactions, transfers],
  );

  const activity = useMemo(
    () =>
      wallet
        ? walletActivity(wallet.id, transactions, transfers)
        : { added: 0, spent: 0 },
    [wallet, transactions, transfers],
  );

  const history = useMemo(
    () => (wallet ? transactions.filter((tx) => tx.walletId === wallet.id) : []),
    [wallet, transactions],
  );

  const created = useMemo(
    () => (wallet ? formatDisplayDate(wallet.createdAt.slice(0, 10)) : ""),
    [wallet],
  );

  const handleBack = useCallback(() => {
    router.back();
  }, []);

  const handleEditWallet = useCallback(() => {
    if (!wallet) return;
    router.push(
      `/wallet?edit=${encodeURIComponent(wallet.id)}&t=${Date.now()}` as Href,
    );
  }, [wallet]);

  const handleSetDefault = useCallback(() => {
    if (!wallet) return;
    setDefaultWallet(wallet.id);
    showToast("Default wallet updated.");
  }, [wallet, setDefaultWallet, showToast]);

  const handleToggleArchive = useCallback(() => {
    if (!wallet) return;
    archiveWallet(wallet.id, !wallet.archived);
    showToast(wallet.archived ? "Wallet restored." : "Wallet archived.");
  }, [wallet, archiveWallet, showToast]);

  const handleEditTransfer = useCallback((transferId: string) => {
    router.push(
      `/wallet?transfer=${encodeURIComponent(transferId)}&t=${Date.now()}` as Href,
    );
  }, []);

  const removeHistoryItem = useCallback(
    (txId: string, title: string, transferId?: string) => {
      if (transferId) {
        Alert.alert(
          "Delete this transfer?",
          "Both wallets will be updated.",
          [
            { text: "Cancel", style: "cancel" },
            {
              text: "Delete",
              style: "destructive",
              onPress: () => {
                removeTransfer(transferId);
                showToast("Transfer deleted.");
              },
            },
          ],
        );
        return;
      }

      Alert.alert(
        "Delete this transaction?",
        `Remove "${title}" from this wallet?`,
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Delete",
            style: "destructive",
            onPress: () => {
              removeTransaction(txId);
              showToast("Transaction deleted.");
            },
          },
        ],
      );
    },
    [removeTransfer, removeTransaction, showToast],
  );

  if (!wallet) {
    return (
      <View style={[styles.page, { backgroundColor: colors.bgApp }]}>
        <SafeAreaView edges={["left", "right"]} style={styles.safe}>
          <View style={styles.content}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Back to wallets"
              onPress={handleBack}
              hitSlop={8}
              style={({ pressed }) => [
                styles.backBtn,
                pressed && styles.pressed,
              ]}
            >
              <ThemedText style={[styles.backText, { color: colors.green }]}>
                ‹ Back
              </ThemedText>
            </Pressable>
            <View
              style={[
                styles.emptyCard,
                { backgroundColor: colors.bgCard, borderColor: colors.grid },
              ]}
            >
              <ThemedText style={{ color: colors.muted, textAlign: "center" }}>
                That wallet is no longer available.
              </ThemedText>
            </View>
          </View>
        </SafeAreaView>
      </View>
    );
  }

  return (
    <View style={[styles.page, { backgroundColor: colors.bgApp }]}>
      <SafeAreaView edges={["left", "right"]} style={styles.safe}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.content}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back to wallets"
            onPress={handleBack}
            hitSlop={8}
            style={({ pressed }) => [styles.backBtn, pressed && styles.pressed]}
          >
            <ThemedText style={[styles.backText, { color: colors.green }]}>
              ‹ Wallets
            </ThemedText>
          </Pressable>

          {/* Hero Card */}
          <View
            style={[
              styles.hero,
              { backgroundColor: colors.bgCard, borderColor: colors.grid },
            ]}
          >
            <View style={styles.heroHeader}>
              <View style={[styles.icon, { backgroundColor: wallet.color }]}>
                <WalletIcon type={wallet.type} color="#ffffff" size={22} />
              </View>
              <View style={styles.heroCopy}>
                <ThemedText
                  style={[styles.name, { color: colors.text }]}
                  numberOfLines={1}
                >
                  {wallet.name}
                </ThemedText>
                <ThemedText style={{ color: colors.muted }} numberOfLines={1}>
                  {walletSubtitle(wallet)}
                  {wallet.isDefault ? " · Default" : ""}
                  {wallet.archived ? " · Archived" : ""}
                </ThemedText>
              </View>
            </View>

            <View style={styles.balanceBlock}>
              <ThemedText
                style={[
                  styles.balance,
                  { color: balance < 0 ? colors.red : colors.text },
                ]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.75}
              >
                {format(balance)}
              </ThemedText>
              <ThemedText style={[styles.metaText, { color: colors.muted }]}>
                {wallet.currency === code
                  ? `Shown in ${code}`
                  : `Recorded in ${wallet.currency}. Shown in ${code} without conversion.`}
              </ThemedText>
            </View>

            {wallet.description ? (
              <ThemedText
                style={[
                  styles.description,
                  { color: colors.text, borderTopColor: colors.grid },
                ]}
              >
                {wallet.description}
              </ThemedText>
            ) : null}
          </View>

          {/* Stats Row */}
          <View style={styles.stats}>
            <Stat label="Opening" value={format(wallet.initialBalance)} />
            <Stat label="Added" value={format(activity.added)} />
            <Stat label="Spent" value={format(activity.spent)} />
          </View>
          <ThemedText style={[styles.metaText, { color: colors.muted }]}>
            Created {created}
          </ThemedText>

          {/* Actions */}
          <View style={styles.actions}>
            <Pressable
              accessibilityRole="button"
              onPress={handleEditWallet}
              style={({ pressed }) => [
                styles.action,
                { backgroundColor: colors.green },
                pressed && styles.pressedStrong,
              ]}
            >
              <ThemedText style={{ color: colors.onAccent, fontWeight: "700" }}>
                Edit wallet
              </ThemedText>
            </Pressable>
            {!wallet.isDefault && !wallet.archived ? (
              <Pressable
                accessibilityRole="button"
                onPress={handleSetDefault}
                style={({ pressed }) => [
                  styles.action,
                  { borderColor: colors.grid, backgroundColor: colors.bgCard },
                  pressed && styles.pressed,
                ]}
              >
                <ThemedText style={{ color: colors.text, fontWeight: "700" }}>
                  Set default
                </ThemedText>
              </Pressable>
            ) : null}
            <Pressable
              accessibilityRole="button"
              onPress={handleToggleArchive}
              style={({ pressed }) => [
                styles.action,
                { borderColor: colors.grid, backgroundColor: colors.bgCard },
                pressed && styles.pressed,
              ]}
            >
              <ThemedText style={{ color: colors.text, fontWeight: "700" }}>
                {wallet.archived ? "Restore" : "Archive"}
              </ThemedText>
            </Pressable>
          </View>

          {/* Activity */}
          <View style={styles.sectionHeader}>
            <ThemedText style={[styles.section, { color: colors.text }]}>
              Activity
            </ThemedText>
            {history.length > 0 ? (
              <ThemedText style={[styles.metaText, { color: colors.muted }]}>
                {history.length} {history.length === 1 ? "item" : "items"}
              </ThemedText>
            ) : null}
          </View>

          {history.length === 0 ? (
            <View
              style={[
                styles.emptyCard,
                { backgroundColor: colors.bgCard, borderColor: colors.grid },
              ]}
            >
              <ThemedText style={{ color: colors.muted, textAlign: "center" }}>
                No transactions for {walletTypeLabel(wallet)} yet.
              </ThemedText>
            </View>
          ) : (
            history.map((tx) => (
              <HistoryRow
                key={tx.id}
                tx={tx}
                formatAmount={format}
                onEditTransfer={handleEditTransfer}
                onDelete={removeHistoryItem}
              />
            ))
          )}
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

// --- Memoized Subcomponents ---

const Stat = memo(function Stat({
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
        styles.stat,
        { backgroundColor: colors.bgCard, borderColor: colors.grid },
      ]}
    >
      <ThemedText style={[styles.statLabel, { color: colors.muted }]}>
        {label.toUpperCase()}
      </ThemedText>
      <ThemedText
        style={[styles.statValue, { color: colors.text }]}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.75}
      >
        {value}
      </ThemedText>
    </View>
  );
});

const HistoryRow = memo(function HistoryRow({
  tx,
  formatAmount,
  onEditTransfer,
  onDelete,
}: {
  tx: TransactionRecord;
  formatAmount: (value: number) => string;
  onEditTransfer: (transferId: string) => void;
  onDelete: (txId: string, title: string, transferId?: string) => void;
}) {
  const colors = useAppColors();
  const transfer = isTransfer(tx);
  const incoming = tx.type === "income";
  const amountColor = transfer
    ? colors.blue
    : incoming
      ? colors.green
      : colors.red;
  const kindLabel = transfer ? "Transfer" : incoming ? "Income" : "Expense";

  return (
    <View
      style={[
        styles.row,
        { backgroundColor: colors.bgCard, borderColor: colors.grid },
      ]}
    >
      <CategoryIcon
        category={transfer ? "Transfer" : tx.category}
        incoming={incoming}
        shape="circle"
        size={16}
        boxSize={38}
      />
      <View style={styles.rowCopy}>
        <ThemedText
          style={{ color: colors.text, fontWeight: "700", fontSize: 15 }}
          numberOfLines={1}
        >
          {tx.title}
        </ThemedText>
        <ThemedText
          style={{ color: colors.muted, fontSize: 12 }}
          numberOfLines={1}
        >
          {kindLabel} · {formatDisplayDate(tx.date)}
        </ThemedText>
      </View>
      <View style={styles.rowSide}>
        <ThemedText style={[styles.rowAmount, { color: amountColor }]}>
          {incoming ? "+" : "-"}
          {formatAmount(tx.amount)}
        </ThemedText>
        <View style={styles.rowActions}>
          {transfer && tx.transferId ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Edit transfer ${tx.title}`}
              hitSlop={8}
              onPress={() => onEditTransfer(tx.transferId!)}
              style={({ pressed }) => pressed && styles.pressed}
            >
              <ThemedText
                style={{ color: colors.green, fontWeight: "700", fontSize: 12 }}
              >
                Edit
              </ThemedText>
            </Pressable>
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Delete ${tx.title}`}
            hitSlop={8}
            onPress={() => onDelete(tx.id, tx.title, tx.transferId)}
            style={({ pressed }) => pressed && styles.pressed}
          >
            <ThemedText
              style={{ color: colors.red, fontWeight: "700", fontSize: 12 }}
            >
              Delete
            </ThemedText>
          </Pressable>
        </View>
      </View>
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
  pressed: { opacity: 0.7 },
  pressedStrong: { opacity: 0.85 },
  backBtn: { alignSelf: "flex-start", paddingVertical: 4 },
  backText: { fontSize: 15, fontWeight: "700" },
  hero: {
    borderWidth: 1,
    borderRadius: 22,
    padding: 16,
    gap: 12,
  },
  heroHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  icon: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  heroCopy: { flex: 1, minWidth: 0, gap: 2 },
  name: { fontSize: 21, fontWeight: "800" },
  balanceBlock: { gap: 2 },
  balance: { fontSize: 32, lineHeight: 38, fontWeight: "800" },
  description: {
    fontSize: 14,
    lineHeight: 20,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  metaText: { fontSize: 12 },
  stats: { flexDirection: "row", gap: 8 },
  stat: {
    flex: 1,
    minWidth: 0,
    borderWidth: 1,
    borderRadius: 18,
    padding: 12,
    gap: 4,
  },
  statLabel: { fontSize: 10, fontWeight: "700", letterSpacing: 0.5 },
  statValue: { fontSize: 15, fontWeight: "800" },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  action: {
    minHeight: 44,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "transparent",
    paddingHorizontal: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    marginTop: 6,
  },
  section: { fontSize: 18, fontWeight: "800" },
  emptyCard: {
    borderWidth: 1,
    borderRadius: 18,
    paddingVertical: 24,
    paddingHorizontal: 16,
  },
  row: {
    borderWidth: 1,
    borderRadius: 18,
    padding: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  rowCopy: { flex: 1, minWidth: 0, gap: 2 },
  rowSide: { alignItems: "flex-end", gap: 4, flexShrink: 0 },
  rowAmount: { fontSize: 14, fontWeight: "800" },
  rowActions: { flexDirection: "row", alignItems: "center", gap: 12 },
});
