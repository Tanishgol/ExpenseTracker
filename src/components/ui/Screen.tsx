import { StyleSheet, View, type ViewProps } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ThemedText } from "@/components/themed-text";
import { AppSpacing } from "@/constants/theme";
import { useAppColors } from "@/hooks/theme-preference";

export function Screen({
  children,
  style,
  ...rest
}: ViewProps) {
  const colors = useAppColors();

  return (
    <View
      style={[styles.page, { backgroundColor: colors.bgApp }, style]}
      {...rest}
    >
      <SafeAreaView edges={["left", "right"]} style={styles.safeArea}>
        {children}
      </SafeAreaView>
    </View>
  );
}

export function ScreenTitle({
  title,
  subtitle,
}: {
  title: string;
  subtitle?: string;
}) {
  const colors = useAppColors();

  return (
    <View style={styles.heading}>
      <ThemedText style={[styles.title, { color: colors.text }]}>
        {title}
      </ThemedText>
      {subtitle ? (
        <ThemedText style={[styles.subtitle, { color: colors.muted }]}>
          {subtitle}
        </ThemedText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  safeArea: { flex: 1 },
  heading: {
    paddingHorizontal: AppSpacing.s4,
    paddingTop: AppSpacing.s3,
    paddingBottom: AppSpacing.s2,
    gap: 4,
  },
  title: { fontSize: 22, fontWeight: "700" },
  subtitle: { fontSize: 13 },
});
