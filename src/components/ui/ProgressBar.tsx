import { AppRadius } from "@/constants/theme";
import { useAppColors } from "@/hooks/theme-preference";
import { StyleSheet, View } from "react-native";

export function ProgressBar({
  percentage,
  color,
  height = 5,
}: {
  percentage: number;
  color: string;
  height?: number;
}) {
  const colors = useAppColors();
  const clamped = Math.min(Math.max(percentage, 0), 100);
  return (
    <View style={[styles.track, { height, backgroundColor: colors.track }]}>
      <View
        style={[styles.fill, { width: `${clamped}%`, backgroundColor: color }]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    borderRadius: AppRadius.pill,
    overflow: "hidden",
  },
  fill: { height: "100%", borderRadius: AppRadius.pill },
});

export default ProgressBar;
