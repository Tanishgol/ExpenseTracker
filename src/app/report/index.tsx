import { StyleSheet, View } from "react-native";
import { ThemedText } from "@/components/themed-text";
import { useAppColors } from "@/hooks/theme-preference";

export default function ReportScreen() {
  const colors = useAppColors();

  return (
    <View style={[styles.page, { backgroundColor: colors.bgApp }]}>
      <ThemedText style={[styles.title, { color: colors.text }]}>
        Reports
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  title: { fontSize: 18, fontWeight: "600" },
});
