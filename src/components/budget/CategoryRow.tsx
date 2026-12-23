import { ThemedText } from "@/components/common/themed-text";
import { CategoryIcon } from "@/components/ui/CategoryIcon";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { colorWithAlpha, getBudgetColor } from "@/constants/theme";
import { useAppColors } from "@/hooks/theme-preference";
import { useCurrency } from "@/hooks/use-currency";
import { memo } from "react";
import { Pressable, StyleSheet, View } from "react-native";

const NEAR_LIMIT = 80;

export const CategoryRow = memo(function CategoryRow({
  name,
  spent,
  limit,
  last,
  mask,
  onPress,
}: {
  name: string;
  spent: number;
  limit: number;
  last?: boolean;
  mask?: boolean;
  onPress?: () => void;
}) {
  const colors = useAppColors();
  const formatINR = useCurrency().format;

  const noLimit = limit <= 0;
  const percent = noLimit ? 0 : (spent / limit) * 100;
  const tone = getBudgetColor(percent);
  const over = !noLimit && spent > limit;
  const near = !noLimit && !over && percent >= NEAR_LIMIT;
  const money = (v: number) => (mask ? "••••••" : formatINR(v));

  let right = noLimit
    ? `${money(spent)} spent`
    : `${money(limit - spent)} left`;
  let rightColor: string = colors.text;

  if (over) {
    right = `${money(spent - limit)} over`;
    rightColor = colors.red;
  } else if (near) {
    rightColor = tone;
  }

  const flag = over ? "Over limit" : near ? "Near limit" : null;
  const flagColor = over ? colors.red : tone;

  return (
    <Pressable
      disabled={!onPress}
      accessibilityRole={onPress ? "button" : "text"}
      accessibilityLabel={
        noLimit
          ? `${name}, ${right}, no limit set`
          : `${name}, ${Math.round(percent)} percent used, ${right}`
      }
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        !last && {
          borderBottomWidth: StyleSheet.hairlineWidth,
          borderBottomColor: colors.grid,
        },
        onPress && pressed && styles.pressed,
      ]}
    >
      <View style={styles.top}>
        <CategoryIcon category={name} size={14} boxSize={32} />
        <View style={styles.nameWrap}>
          <ThemedText
            style={[styles.nameText, { color: colors.text }]}
            numberOfLines={1}
          >
            {name}
          </ThemedText>
          {flag ? (
            <View
              style={[
                styles.flagBadge,
                { backgroundColor: colorWithAlpha(flagColor, 0.18) },
              ]}
            >
              <ThemedText style={[styles.flag, { color: colors.text }]}>
                {flag}
              </ThemedText>
            </View>
          ) : null}
        </View>
        <ThemedText style={[styles.right, { color: rightColor }]}>
          {right}
        </ThemedText>
      </View>

      {!noLimit ? (
        <ProgressBar percentage={percent} color={tone} height={6} />
      ) : null}
    </Pressable>
  );
});

const styles = StyleSheet.create({
  row: { paddingVertical: 12, gap: 8 },
  pressed: { opacity: 0.72 },
  top: { flexDirection: "row", alignItems: "center", gap: 10 },
  nameWrap: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 6,
  },
  nameText: {
    fontWeight: "700",
    fontSize: 14,
  },
  flagBadge: {
    borderRadius: 999,
    paddingHorizontal: 7,
    paddingVertical: 2,
    flexShrink: 0,
  },
  flag: {
    fontSize: 10,
    lineHeight: 13,
    fontWeight: "700",
  },
  right: {
    fontSize: 14,
    fontWeight: "700",
    flexShrink: 0,
  },
});
