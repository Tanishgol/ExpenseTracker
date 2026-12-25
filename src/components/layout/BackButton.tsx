import { useAppColors } from "@/hooks/theme-preference";
import { Pressable, StyleSheet } from "react-native";
import Svg, { Path } from "react-native-svg";

export function BackButton({
  onPress,
  label = "Go back",
}: {
  onPress: () => void;
  label?: string;
}) {
  const colors = useAppColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={4}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: colors.bgInner,
          borderColor: colors.grid,
          opacity: pressed ? 0.72 : 1,
        },
      ]}
    >
      <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
        <Path
          d="M15 5 8 12l7 7"
          stroke={colors.accent}
          strokeWidth={2.2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 44,
    height: 44,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
});
