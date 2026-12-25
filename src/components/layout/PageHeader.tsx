import { ThemedText } from "@/components/common/themed-text";
import { BackButton } from "@/components/layout/BackButton";
import { useAppColors } from "@/hooks/theme-preference";
import { StyleSheet, View, type StyleProp, type TextStyle } from "react-native";

export function PageHeader({
  title,
  subtitle,
  titleStyle,
  subtitleStyle,
  onBack,
  backLabel = "Go back",
}: {
  title: string;
  subtitle?: string;
  titleStyle?: StyleProp<TextStyle>;
  subtitleStyle?: StyleProp<TextStyle>;
  onBack?: () => void;
  backLabel?: string;
}) {
  const colors = useAppColors();
  return (
    <View style={styles.row}>
      {onBack ? <BackButton label={backLabel} onPress={onBack} /> : null}
      <View style={styles.copy}>
        <ThemedText
          accessibilityRole="header"
          style={[styles.title, { color: colors.text }, titleStyle]}
        >
          {title}
        </ThemedText>
        {subtitle ? (
          <ThemedText
            style={[styles.subtitle, { color: colors.muted }, subtitleStyle]}
          >
            {subtitle}
          </ThemedText>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  copy: { flex: 1, minWidth: 0, gap: 4 },
  title: { fontSize: 28, fontWeight: "800" },
  subtitle: { fontSize: 13, lineHeight: 18 },
});
