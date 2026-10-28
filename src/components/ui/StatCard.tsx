import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { ThemedText } from "@/components/themed-text";
import { AppCard } from "./AppCard";
import { AppFont } from "@/constants/theme";
import { useAppColors } from "@/hooks/theme-preference";

export function StatCard({
  label,
  value,
  trend,
  positive,
  icon,
  iconColor,
  style,
}: {
  label: string;
  value: string;
  trend?: string;
  positive?: boolean;
  icon?: React.ReactNode;
  iconColor?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const colors = useAppColors();

  return (
    <AppCard style={[styles.card, style]}>
      <View style={styles.row}>
        <View style={styles.copy}>
          <ThemedText style={[styles.label, { color: colors.muted }]}>
            {label}
          </ThemedText>
          <ThemedText style={[styles.value, { color: colors.text }]}>
            {value}
          </ThemedText>
          {trend ? (
            <ThemedText
              style={[
                styles.trend,
                { color: positive ? colors.green : colors.red },
              ]}
            >
              {trend}
            </ThemedText>
          ) : null}
        </View>
        {icon ? (
          <View
            style={[
              styles.iconWrap,
              { backgroundColor: iconColor ?? colors.purple },
            ]}
          >
            {icon}
          </View>
        ) : null}
      </View>
    </AppCard>
  );
}

const styles = StyleSheet.create({
  card: {
    minWidth: 0,
    paddingVertical: 18,
    paddingHorizontal: 16,
    borderRadius: 16,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  copy: { flex: 1, minWidth: 0, gap: 6 },
  label: { fontSize: AppFont.labelSmall },
  value: {
    fontSize: 24,
    fontWeight: "700",
  },
  trend: { fontSize: 12, fontWeight: "600" },
  iconWrap: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
  },
});
