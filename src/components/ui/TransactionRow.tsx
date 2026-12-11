import { View, StyleSheet } from "react-native";
import { ThemedText } from "@/components/common/themed-text";
import { CategoryIcon } from "@/components/ui/CategoryIcon";
import { getCategoryColor } from "@/constants/theme";
import { useCurrency } from "@/hooks/use-currency";
import { useAppColors } from "@/hooks/theme-preference";
import type { TransactionItem } from "@/types/transaction";

export type { TransactionItem };

export function TransactionRow({
  tx,
  variant = "compact",
}: {
  tx: TransactionItem;
  variant?: "compact" | "card";
}) {
  const colors = useAppColors();
  const formatINR = useCurrency().format;
  const isIncome = tx.amount > 0;
  const transfer = tx.category === "Transfer";
  const accent = getCategoryColor(transfer ? "Transfer" : tx.category, colors);
  const amountLabel = `${isIncome ? "+" : "-"}${formatINR(Math.abs(tx.amount))}`;
  const amountColor = transfer ? colors.blue : isIncome ? colors.green : colors.red;

  if (variant === "card") {
    return (
      <View
        style={[
          styles.card,
          {
            backgroundColor: isIncome ? colors.incomeTint : colors.bgInner,
            borderColor: colors.grid,
            borderLeftColor: amountColor,
          },
        ]}
      >
        <View style={styles.cardTop}>
          <View style={styles.cardTitleRow}>
            <CategoryIcon category={tx.category} incoming={isIncome} size={18} boxSize={40} />
            <View style={styles.cardCopy}>
              <ThemedText
                style={[styles.cardName, { color: colors.text }]}
                numberOfLines={2}
              >
                {tx.name}
              </ThemedText>
              {tx.description ? (
                <ThemedText
                  style={[styles.description, { color: colors.muted }]}
                  numberOfLines={2}
                >
                  {tx.description}
                </ThemedText>
              ) : null}
            </View>
          </View>
          <ThemedText style={[styles.cardAmount, { color: amountColor }]}>
            {amountLabel}
          </ThemedText>
        </View>
        <View style={styles.cardMeta}>
          <ThemedText style={[styles.date, { color: colors.muted }]}>
            {tx.date}
          </ThemedText>
          <View style={[styles.badge, { borderColor: `${accent}66` }]}>
            <ThemedText style={[styles.badgeText, { color: accent }]}>
              {tx.category.toUpperCase()}
            </ThemedText>
          </View>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.row}>
      <View style={styles.left}>
        <CategoryIcon category={tx.category} incoming={isIncome} size={16} boxSize={32} />
        <View style={styles.compactCopy}>
          <ThemedText
            style={[styles.name, { color: colors.text }]}
            numberOfLines={1}
          >
            {tx.name}
          </ThemedText>
          <ThemedText style={[styles.meta, { color: colors.muted }]}>
            {tx.category} · {tx.date}
          </ThemedText>
        </View>
      </View>
      <ThemedText style={{ color: amountColor, fontWeight: "700" }}>
        {amountLabel}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 8,
    gap: 12,
  },
  left: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    flex: 1,
    minWidth: 0,
  },
  compactCopy: { flex: 1, minWidth: 0 },
  name: { fontSize: 14, fontWeight: "600" },
  meta: { fontSize: 12, marginTop: 2 },
  card: {
    borderRadius: 14,
    padding: 14,
    borderLeftWidth: 3,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 10,
  },
  cardTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 12,
  },
  cardTitleRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    flex: 1,
    minWidth: 0,
  },
  cardCopy: { flex: 1, minWidth: 0, gap: 4 },
  cardName: { fontSize: 14, fontWeight: "700" },
  cardAmount: { fontSize: 14, fontWeight: "700", marginTop: 2 },
  description: { fontSize: 12, lineHeight: 16 },
  cardMeta: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingLeft: 52,
  },
  date: { fontSize: 11 },
  badge: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  badgeText: { fontSize: 10, fontWeight: "700", letterSpacing: 0.4 },
});
