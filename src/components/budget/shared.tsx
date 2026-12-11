import { ThemedText } from "@/components/common/themed-text";
import { KeyboardField } from "@/components/forms/keyboard-scroll";
import { colorWithAlpha } from "@/constants/theme";
import { useAppColors } from "@/hooks/theme-preference";
import { budgetStatus, sanitizeAmount, type BudgetStatus } from "@/utils/money";
import {
    StyleSheet,
    TouchableOpacity,
    View,
    type TextInputProps,
} from "react-native";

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
        ? colorWithAlpha(colors.amber, 0.16)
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
      accessibilityRole="button"
      onPress={onPress}
      hitSlop={4}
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
    <KeyboardField
      value={value}
      onChangeText={(next) => onChange(sanitizeAmount(next))}
      placeholder={placeholder}
      placeholderTextColor={colors.muted}
      keyboardType="decimal-pad"
      inputMode="decimal"
      maxLength={12}
      accessibilityLabel={placeholder}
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

type TextKeyboard = "default" | "email" | "phone" | "number" | "url";

const TEXT_KEYBOARD: Record<TextKeyboard, Partial<TextInputProps>> = {
  default: {
    keyboardType: "default",
    autoCapitalize: "sentences",
    inputMode: "text",
  },
  email: {
    keyboardType: "email-address",
    autoCapitalize: "none",
    autoCorrect: false,
    inputMode: "email",
    autoComplete: "email",
    textContentType: "emailAddress",
  },
  phone: {
    keyboardType: "phone-pad",
    autoCapitalize: "none",
    autoCorrect: false,
    inputMode: "tel",
    autoComplete: "tel",
    textContentType: "telephoneNumber",
  },
  number: {
    keyboardType: "number-pad",
    autoCapitalize: "none",
    autoCorrect: false,
    inputMode: "numeric",
  },
  url: {
    keyboardType: "url",
    autoCapitalize: "none",
    autoCorrect: false,
    inputMode: "url",
    autoComplete: "url",
  },
};

export function TextField({
  value,
  onChange,
  placeholder,
  multiline,
  error,
  keyboard = "default",
  maxLength,
  autoCapitalize,
  returnKeyType,
  onSubmitEditing,
  accessibilityLabel,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  multiline?: boolean;
  error?: boolean;
  keyboard?: TextKeyboard;
  maxLength?: number;
  autoCapitalize?: TextInputProps["autoCapitalize"];
  secureTextEntry?: boolean;
  returnKeyType?: TextInputProps["returnKeyType"];
  onSubmitEditing?: TextInputProps["onSubmitEditing"];
  accessibilityLabel?: string;
}) {
  const colors = useAppColors();
  return (
    <KeyboardField
      value={value}
      onChangeText={onChange}
      placeholder={placeholder}
      placeholderTextColor={colors.muted}
      multiline={multiline}
      maxLength={maxLength}
      returnKeyType={returnKeyType ?? (multiline ? "default" : "done")}
      blurOnSubmit={!multiline}
      onSubmitEditing={onSubmitEditing}
      accessibilityLabel={accessibilityLabel ?? placeholder}
      textAlignVertical={multiline ? "top" : "center"}
      {...TEXT_KEYBOARD[keyboard]}
      autoCapitalize={autoCapitalize ?? TEXT_KEYBOARD[keyboard].autoCapitalize}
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
    minHeight: 40,
    paddingHorizontal: 10,
    paddingVertical: 8,
    alignItems: "center",
    justifyContent: "center",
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
