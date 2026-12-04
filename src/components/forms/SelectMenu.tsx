import { useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import Svg, { Path } from "react-native-svg";
import { ThemedText } from "@/components/common/themed-text";
import { useAppColors } from "@/hooks/theme-preference";

export function SelectMenu({
  value,
  placeholder,
  options,
  onChange,
  accessibilityLabel,
}: {
  value: string;
  placeholder: string;
  options: readonly string[];
  onChange: (value: string) => void;
  accessibilityLabel: string;
}) {
  const colors = useAppColors();
  const [open, setOpen] = useState(false);

  return (
    <>
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        onPress={() => setOpen(true)}
        style={[
          styles.trigger,
          {
            backgroundColor: colors.bgInner,
            borderColor: colors.grid,
          },
        ]}
      >
        <ThemedText
          style={{ color: value ? colors.text : colors.muted, flex: 1 }}
          numberOfLines={1}
        >
          {value || placeholder}
        </ThemedText>
        <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
          <Path
            d="M6 9l6 6 6-6"
            stroke={colors.muted}
            strokeWidth={1.8}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      </TouchableOpacity>

      <Modal
        visible={open}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setOpen(false)}
      >
        <View style={[styles.overlay, { backgroundColor: colors.overlay }]}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setOpen(false)}
          />
          <View
            style={[
              styles.sheet,
              { backgroundColor: colors.bgCard, borderColor: colors.grid },
            ]}
          >
            <ThemedText style={[styles.sheetTitle, { color: colors.text }]}>
              {accessibilityLabel}
            </ThemedText>
            <ScrollView style={styles.optionList}>
              {options.map((option) => {
                const selected = option === value;
                return (
                  <TouchableOpacity
                    key={option}
                    onPress={() => {
                      onChange(option);
                      setOpen(false);
                    }}
                    style={[
                      styles.option,
                      selected && { backgroundColor: colors.bgInner },
                    ]}
                  >
                    <ThemedText
                      style={{
                        color: selected ? colors.green : colors.text,
                        fontWeight: selected ? "700" : "500",
                      }}
                    >
                      {option}
                    </ThemedText>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  trigger: {
    minHeight: 48,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  overlay: {
    flex: 1,
    justifyContent: "center",
    padding: 24,
  },
  sheet: {
    maxHeight: "70%",
    borderRadius: 16,
    borderWidth: 1,
    overflow: "hidden",
  },
  sheetTitle: {
    fontSize: 16,
    fontWeight: "700",
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 8,
  },
  optionList: { paddingBottom: 8 },
  option: {
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
});
