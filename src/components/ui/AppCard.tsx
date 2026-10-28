import { View, StyleSheet, type StyleProp, type ViewStyle } from "react-native";
import { AppRadius, AppSpacing } from "@/constants/theme";
import { useAppColors } from "@/hooks/theme-preference";

export function AppCard({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const colors = useAppColors();
  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.bgCard,
          borderColor: colors.grid,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: AppRadius.card,
    padding: AppSpacing.s3,
    borderWidth: StyleSheet.hairlineWidth,
  },
});
