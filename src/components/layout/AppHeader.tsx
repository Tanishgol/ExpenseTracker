import { ThemedText } from "@/components/common/themed-text";
import { useToast } from "@/components/ui/Toast";
import { useAppColors, useThemePreference } from "@/hooks/theme-preference";
import { useCurrency } from "@/hooks/use-currency";
import { useProfile } from "@/store/profile";
import { router, type Href } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useState } from "react";
import {
    Modal,
    Pressable,
    StyleSheet,
    TouchableOpacity,
    View,
    useWindowDimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const MENU_ITEMS = [
  { label: "Wallets", href: "/wallet" },
  { label: "Profile", href: "/setting/profile" },
  { label: "Categories", href: "/setting/category-information" },
  { label: "Settings", href: "/setting" },
] as const;

export function AppHeader() {
  const colors = useAppColors();
  const { symbol } = useCurrency();
  const { initials } = useProfile();
  const { scheme, setScheme } = useThemePreference();
  const toast = useToast();
  const [menuOpen, setMenuOpen] = useState(false);
  const { width } = useWindowDimensions();
  const compact = width < 380;

  return (
    <SafeAreaView
      edges={["top"]}
      style={[
        styles.safeArea,
        {
          backgroundColor: colors.bgApp,
          borderBottomColor: colors.grid,
        },
      ]}
    >
      <View style={[styles.bar, compact && styles.barCompact]}>
        <View style={styles.brand}>
          <View style={[styles.logo, { backgroundColor: colors.accent }]}>
            <ThemedText style={[styles.logoMark, { color: colors.accentText }]}>
              {symbol}
            </ThemedText>
          </View>
          <ThemedText
            style={[styles.brandName, { color: colors.text }]}
            numberOfLines={1}
          >
            ExpenseTracker
          </ThemedText>
        </View>

        <View style={styles.actions}>
          <TouchableOpacity
            style={[
              styles.toggleButton,
              { backgroundColor: colors.bgInner, borderColor: colors.grid, borderWidth: 1 },
            ]}
            onPress={() => {
              setScheme(scheme === "dark" ? "light" : "dark");
              toast.success("Theme updated.");
            }}
            accessibilityRole="button"
            accessibilityLabel={scheme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
          >
            <SymbolView
              name={
                scheme === "dark"
                  ? { ios: "sun.max", android: "wb_sunny", web: "wb_sunny" }
                  : { ios: "moon.fill", android: "dark_mode", web: "dark_mode" }
              }
              tintColor={scheme === "dark" ? colors.amber : colors.blue}
              size={18}
            />
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.avatar, { backgroundColor: colors.accent }]}
            onPress={() => setMenuOpen(true)}
            accessibilityRole="button"
            accessibilityLabel="Open profile menu"
          >
            <ThemedText style={[styles.avatarText, { color: colors.accentText }]}>
              {initials}
            </ThemedText>
          </TouchableOpacity>
        </View>
      </View>

      <Modal
        visible={menuOpen}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setMenuOpen(false)}
      >
        <View style={[styles.overlay, { backgroundColor: colors.overlay }]}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setMenuOpen(false)}
          />
          <View
            style={[
              styles.menu,
              {
                backgroundColor: colors.bgCard,
                borderColor: colors.grid,
              },
            ]}
          >
            {MENU_ITEMS.map((item) => (
              <TouchableOpacity
                key={item.href}
                style={styles.menuItem}
                onPress={() => {
                  const href = item.href;
                  setMenuOpen(false);
                  setTimeout(() => {
                    router.navigate(href as Href);
                  }, 50);
                }}
              >
                <ThemedText style={[styles.menuLabel, { color: colors.text }]}>
                  {item.label}
                </ThemedText>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    borderBottomWidth: 1,
    zIndex: 20,
  },
  bar: {
    minHeight: 56,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  barCompact: { paddingHorizontal: 12 },
  brand: { flexDirection: "row", alignItems: "center", gap: 10, flexShrink: 1 },
  logo: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  logoMark: { fontSize: 16, fontWeight: "800" },
  brandName: { fontSize: 16, fontWeight: "700", flexShrink: 1 },
  actions: { flexDirection: "row", alignItems: "center", gap: 10 },
  toggleButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { fontSize: 12, fontWeight: "800" },
  overlay: {
    flex: 1,
  },
  menu: {
    position: "absolute",
    top: 92,
    right: 16,
    minWidth: 180,
    borderRadius: 12,
    borderWidth: 1,
    overflow: "hidden",
  },
  menuItem: {
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  menuLabel: { fontSize: 15, fontWeight: "600" },
});
