import { ThemedText } from "@/components/common/themed-text";
import { useToast } from "@/components/ui/Toast";
import { WalletIcon } from "@/components/wallet/WalletIcon";
import { AppSpacing, BottomTabInset } from "@/constants/theme";
import { useAppColors } from "@/hooks/theme-preference";
import { useCurrency } from "@/hooks/use-currency";
import { useTransactions } from "@/store/transactions";
import { useWallets } from "@/store/wallets";
import { isTransfer } from "@/types/transaction";
import { formatDisplayDate } from "@/utils/dates";
import {
    walletActivity,
    walletBalance,
    walletSubtitle,
    walletTypeLabel,
} from "@/utils/wallets";
import { router, useLocalSearchParams, type Href } from "expo-router";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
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
  const wallet = wallets.find((item) => item.id === id);

  if (!wallet) {
    return (
      <View style={[styles.page, { backgroundColor: colors.bgApp }]}>
        <SafeAreaView edges={["left", "right"]} style={styles.safe}>
          <View style={styles.content}>
            <Pressable accessibilityRole="button" onPress={() => router.back()}>
              <ThemedText style={{ color: colors.green, fontWeight: "700" }}>
                Back
              </ThemedText>
            </Pressable>
            <ThemedText style={{ color: colors.muted }}>
              That wallet is no longer available.
            </ThemedText>
          </View>
        </SafeAreaView>
      </View>
    );
  }

  const balance = walletBalance(wallet, transactions, transfers);
  const activity = walletActivity(wallet.id, transactions, transfers);
  const history = transactions.filter((tx) => tx.walletId === wallet.id);
  const created = formatDisplayDate(wallet.createdAt.slice(0, 10));

  const removeHistoryItem = (txId: string, transferId?: string) => {
    if (transferId) {
      removeTransfer(transferId);
      showToast("Transfer deleted.");
      return;
    }
    removeTransaction(txId);
    showToast("Transaction deleted.");
  };

  return (
    <View style={[styles.page, { backgroundColor: colors.bgApp }]}>
      <SafeAreaView edges={["left", "right"]} style={styles.safe}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.content}
        >
          <Pressable accessibilityRole="button" onPress={() => router.back()}>
            <ThemedText style={{ color: colors.green, fontWeight: "700" }}>
              Wallets
            </ThemedText>
          </Pressable>

          <View
            style={[
              styles.hero,
              { backgroundColor: colors.bgCard, borderColor: colors.grid },
            ]}
          >
            <View style={[styles.icon, { backgroundColor: wallet.color }]}>
              <WalletIcon type={wallet.type} color="#ffffff" size={22} />
            </View>
            <View style={styles.heroCopy}>
              <ThemedText style={[styles.name, { color: colors.text }]}>
                {wallet.name}
              </ThemedText>
              <ThemedText style={{ color: colors.muted }}>
                {walletSubtitle(wallet)}
                {wallet.isDefault ? " · Default" : ""}
              </ThemedText>
            </View>
          </View>

          <ThemedText style={[styles.balance, { color: balance < 0 ? colors.red : colors.text }]}>
            {format(balance)}
          </ThemedText>
          <ThemedText style={{ color: colors.muted }}>
            {wallet.currency === code
              ? `Shown in ${code}`
              : `Recorded in ${wallet.currency}. Shown in ${code} without conversion.`}
          </ThemedText>
          {wallet.description ? (
            <ThemedText style={{ color: colors.text }}>{wallet.description}</ThemedText>
          ) : null}

          <View style={styles.stats}>
            <Stat label="Opening" value={format(wallet.initialBalance)} />
            <Stat label="Added" value={format(activity.added)} />
            <Stat label="Spent" value={format(activity.spent)} />
          </View>
          <ThemedText style={{ color: colors.muted }}>Created {created}</ThemedText>

          <View style={styles.actions}>
            <Pressable
              accessibilityRole="button"
              onPress={() =>
                router.push(
                  `/wallet?edit=${encodeURIComponent(wallet.id)}&t=${Date.now()}` as Href,
                )
              }
              style={[styles.action, { backgroundColor: colors.green }]}
            >
              <ThemedText style={{ color: colors.onAccent, fontWeight: "700" }}>
                Edit wallet
              </ThemedText>
            </Pressable>
            {!wallet.isDefault && !wallet.archived ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  setDefaultWallet(wallet.id);
                  showToast("Default wallet updated.");
                }}
                style={[styles.action, { borderColor: colors.grid }]}
              >
                <ThemedText style={{ color: colors.text, fontWeight: "700" }}>
                  Set default
                </ThemedText>
              </Pressable>
            ) : null}
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                archiveWallet(wallet.id, !wallet.archived);
                showToast(wallet.archived ? "Wallet restored." : "Wallet archived.");
              }}
              style={[styles.action, { borderColor: colors.grid }]}
            >
              <ThemedText style={{ color: colors.text, fontWeight: "700" }}>
                {wallet.archived ? "Restore" : "Archive"}
              </ThemedText>
            </Pressable>
          </View>

          <ThemedText style={[styles.section, { color: colors.text }]}>
            Activity
          </ThemedText>
          {history.length === 0 ? (
            <ThemedText style={{ color: colors.muted }}>
              No transactions for {walletTypeLabel(wallet)} yet.
            </ThemedText>
          ) : (
            history.map((tx) => {
              const transfer = isTransfer(tx);
              const incoming = tx.type === "income";
              return (
                <View
                  key={tx.id}
                  style={[
                    styles.row,
                    { backgroundColor: colors.bgCard, borderColor: colors.grid },
                  ]}
                >
                  <View style={styles.rowCopy}>
                    <ThemedText style={{ color: colors.text, fontWeight: "700" }}>
                      {tx.title}
                    </ThemedText>
                    <ThemedText style={{ color: colors.muted }}>
                      {isTransfer(tx) ? "Transfer" : tx.type === "income" ? "Income" : "Expense"}
                      {" · "}
                      {formatDisplayDate(tx.date)}
                    </ThemedText>
                  </View>
                  <View style={styles.rowSide}>
                    <ThemedText
                      style={{
                        color: transfer ? colors.blue : incoming ? colors.green : colors.red,
                        fontWeight: "800",
                      }}
                    >
                      {incoming ? "+" : "-"}
                      {format(tx.amount)}
                    </ThemedText>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => removeHistoryItem(tx.id, tx.transferId)}
                    >
                      <ThemedText style={{ color: colors.red, fontWeight: "700" }}>
                        Delete
                      </ThemedText>
                    </Pressable>
                  </View>
                </View>
              );
            })
          )}
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  const colors = useAppColors();
  return (
    <View
      style={[styles.stat, { backgroundColor: colors.bgCard, borderColor: colors.grid }]}
    >
      <ThemedText style={[styles.statLabel, { color: colors.muted }]}>
        {label.toUpperCase()}
      </ThemedText>
      <ThemedText style={{ color: colors.text, fontWeight: "800" }} numberOfLines={1}>
        {value}
      </ThemedText>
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
  hero: {
    borderWidth: 1,
    borderRadius: 22,
    padding: 14,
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
  name: { fontSize: 22, fontWeight: "800" },
  balance: { fontSize: 32, fontWeight: "800" },
  stats: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  stat: {
    flexGrow: 1,
    flexBasis: 110,
    borderWidth: 1,
    borderRadius: 18,
    padding: 12,
    gap: 4,
  },
  statLabel: { fontSize: 11, fontWeight: "700", letterSpacing: 0.5 },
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
  section: { fontSize: 18, fontWeight: "800", marginTop: 8 },
  row: {
    borderWidth: 1,
    borderRadius: 18,
    padding: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  rowCopy: { flex: 1, minWidth: 0, gap: 2 },
  rowSide: { alignItems: "flex-end", gap: 6 },
});
