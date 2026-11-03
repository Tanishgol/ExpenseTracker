import { ThemedText } from "@/components/common/themed-text";
import { AppFont } from "@/constants/theme";
import { useAppColors } from "@/hooks/theme-preference";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { AppCard } from "./AppCard";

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
      <View style={styles.header}>
        <ThemedText
          style={[styles.label, { color: colors.muted }]}
          numberOfLines={1}
        >
          {label}
        </ThemedText>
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

      <ThemedText
        style={[styles.value, { color: colors.text }]}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.7}
      >
        {value}
      </ThemedText>

      {trend ? (
        <ThemedText
          style={[
            styles.trend,
            { color: positive ? colors.green : colors.red },
          ]}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.85}
        >
          {trend}
        </ThemedText>
      ) : null}
    </AppCard>
  );
}

const styles = StyleSheet.create({
  card: {
    minWidth: 0,
    paddingVertical: 16,
    paddingHorizontal: 16,
    borderRadius: 16,
    gap: 8,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  label: { flex: 1, minWidth: 0, fontSize: AppFont.labelSmall },
  iconWrap: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  value: {
    fontSize: 24,
    lineHeight: 30,
    fontWeight: "700",
  },
  trend: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "600",
  },
});
