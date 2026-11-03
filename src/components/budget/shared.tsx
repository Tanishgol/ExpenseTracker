import { StyleSheet, TextInput, TouchableOpacity, View } from "react-native";
import { ThemedText } from "@/components/common/themed-text";
import { useAppColors } from "@/hooks/theme-preference";
import { budgetStatus, type BudgetStatus } from "@/utils/money";

export function StatusChip({ percent }: { percent: number }) {
  const colors = useAppColors();
  const status: BudgetStatus = budgetStatus(percent);
  const tone =
    status === "Overspending"
      ? colors.red
      : status === "Watch Your Spending"
        ? colors.amber
        : colors.green;
  const tint =
    status === "Overspending"
      ? colors.redTint
      : status === "Watch Your Spending"
        ? colors.incomeTint
        : colors.incomeTint;

  return (
    <View style={[styles.chip, { backgroundColor: tint, borderColor: tone }]}>
      <ThemedText style={[styles.chipText, { color: tone }]}>{status}</ThemedText>
    </View>
  );
}

export function PillButton({
  label,
  onPress,
  tone = "neutral",
}: {
  label: string;
  onPress: () => void;
  tone?: "neutral" | "primary" | "danger";
}) {
  const colors = useAppColors();
  const background =
    tone === "primary"
      ? colors.green
      : tone === "danger"
        ? colors.red
        : colors.bgInner;
  const color = tone === "neutral" ? colors.text : colors.onAccent;
  const border = tone === "neutral" ? colors.grid : background;

  return (
    <TouchableOpacity
      onPress={onPress}
      style={[styles.pill, { backgroundColor: background, borderColor: border }]}
    >
      <ThemedText style={[styles.pillText, { color }]}>{label}</ThemedText>
    </TouchableOpacity>
  );
}

export function AmountField({
  value,
  onChange,
  placeholder,
  error,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  error?: boolean;
}) {
  const colors = useAppColors();
  return (
    <TextInput
      value={value}
      onChangeText={onChange}
      placeholder={placeholder}
      placeholderTextColor={colors.muted}
      keyboardType="decimal-pad"
      inputMode="decimal"
      style={[
        styles.input,
        {
          color: colors.text,
          backgroundColor: colors.bgInner,
          borderColor: error ? colors.red : colors.grid,
        },
      ]}
    />
  );
}

export function TextField({
  value,
  onChange,
  placeholder,
  multiline,
  error,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  multiline?: boolean;
  error?: boolean;
}) {
  const colors = useAppColors();
  return (
    <TextInput
      value={value}
      onChangeText={onChange}
      placeholder={placeholder}
      placeholderTextColor={colors.muted}
      multiline={multiline}
      textAlignVertical={multiline ? "top" : "center"}
      style={[
        styles.input,
        multiline && styles.textarea,
        {
          color: colors.text,
          backgroundColor: colors.bgInner,
          borderColor: error ? colors.red : colors.grid,
        },
      ]}
    />
  );
}

export function Notice({
  kind,
  text,
}: {
  kind: "success" | "error";
  text: string;
}) {
  const colors = useAppColors();
  return (
    <View
      style={[
        styles.notice,
        {
          backgroundColor: kind === "success" ? colors.incomeTint : colors.redTint,
          borderColor: kind === "success" ? colors.green : colors.red,
        },
      ]}
    >
      <ThemedText
        style={{
          color: kind === "success" ? colors.green : colors.red,
          fontWeight: "700",
        }}
      >
        {text}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    alignSelf: "flex-start",
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  chipText: { fontSize: 11, fontWeight: "700" },
  pill: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  pillText: { fontSize: 12, fontWeight: "700" },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    fontSize: 15,
  },
  textarea: { minHeight: 96, paddingTop: 12 },
  notice: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
});
