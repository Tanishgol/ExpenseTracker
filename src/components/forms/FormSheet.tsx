import { type ReactNode } from "react";
import { Modal, Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ThemedText } from "@/components/common/themed-text";
import {
  KeyboardScrollView,
  useKeyboardInset,
} from "@/components/forms/keyboard-scroll";
import { useAppColors } from "@/hooks/theme-preference";

export function FormSheet({
  visible,
  title,
  onClose,
  children,
  footer,
  scroll = true,
}: {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  scroll?: boolean;
}) {
  const colors = useAppColors();
  const insets = useSafeAreaInsets();
  const keyboard = useKeyboardInset();
  const bottomPad = Math.max(28, insets.bottom + 12);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View
        style={[
          styles.overlay,
          { backgroundColor: colors.overlay, paddingBottom: keyboard },
        ]}
      >
        <Pressable
          accessibilityLabel="Close"
          style={StyleSheet.absoluteFill}
          onPress={onClose}
        />
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: colors.bgApp,
              borderColor: colors.grid,
              paddingBottom: footer ? 12 : 0,
            },
          ]}
        >
          <ThemedText style={[styles.title, { color: colors.text }]}>
            {title}
          </ThemedText>
          {scroll ? (
            <KeyboardScrollView
              style={styles.scroll}
              bottomOffset={footer ? bottomPad + 56 : bottomPad}
              contentContainerStyle={[styles.body, { paddingBottom: bottomPad }]}
            >
              {children}
            </KeyboardScrollView>
          ) : (
            <View style={[styles.body, styles.unscrolled]}>{children}</View>
          )}
          {footer ? (
            <View style={[styles.footer, { paddingBottom: bottomPad }]}>
              {footer}
            </View>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: "flex-end" },
  scroll: { flexGrow: 0, flexShrink: 1 },
  sheet: {
    maxHeight: "88%",
    flexShrink: 1,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderWidth: 1,
    paddingTop: 16,
  },
  title: {
    fontSize: 18,
    fontWeight: "700",
    paddingHorizontal: 16,
    marginBottom: 8,
  },
  body: { paddingHorizontal: 16, gap: 12 },
  unscrolled: { flexShrink: 1 },
  footer: { paddingHorizontal: 16, paddingTop: 8 },
});
