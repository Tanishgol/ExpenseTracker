import { type ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { ThemedText } from "@/components/common/themed-text";
import { useAppColors } from "@/hooks/theme-preference";

export function FormField({
  label,
  required,
  error,
  children,
}: {
  label: string;
  required?: boolean;
  error?: string;
  children: ReactNode;
}) {
  const colors = useAppColors();

  return (
    <View style={styles.field}>
      <ThemedText style={[styles.label, { color: colors.text }]}>
        {label}
        {required ? (
          <ThemedText style={{ color: colors.red }}> *</ThemedText>
        ) : null}
      </ThemedText>
      {children}
      {error ? (
        <ThemedText style={[styles.error, { color: colors.red }]}>
          {error}
        </ThemedText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 6 },
  label: { fontSize: 13, fontWeight: "700" },
  error: { fontSize: 12, fontWeight: "600" },
});
