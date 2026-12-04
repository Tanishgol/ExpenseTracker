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
import { router, type Href } from "expo-router";
import Svg, { Circle, Path } from "react-native-svg";
import { ThemedText } from "@/components/common/themed-text";
import { useAppColors, useThemePreference } from "@/hooks/theme-preference";
import { useCurrency } from "@/hooks/use-currency";
import { useProfile } from "@/store/profile";

const MENU_ITEMS = [
  { label: "Wallets", href: "/wallet" },
  { label: "Profile", href: "/setting/profile" },
  { label: "Categories", href: "/setting/category-information" },
  { label: "Settings", href: "/setting" },
] as const;

function SunIcon({ color }: { color: string }) {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
      <Circle cx="12" cy="12" r="4" stroke={color} strokeWidth={1.8} />
      <Path
        d="M12 3v2.2M12 18.8V21M4.2 12H2M22 12h-2.2M5.6 5.6l1.6 1.6M16.8 16.8l1.6 1.6M18.4 5.6l-1.6 1.6M7.2 16.8l-1.6 1.6"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
      />
    </Svg>
  );
}

function MoonIcon({ color }: { color: string }) {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
      <Path
        d="M20 14.5A8.5 8.5 0 1 1 9.5 4 7 7 0 0 0 20 14.5z"
        stroke={color}
        strokeWidth={1.8}
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function AppHeader() {
  const colors = useAppColors();
  const { symbol } = useCurrency();
  const { initials } = useProfile();
  const { preference, setScheme } = useThemePreference();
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
          <View style={[styles.logo, { backgroundColor: colors.green }]}>
            <ThemedText style={[styles.logoMark, { color: colors.onAccent }]}>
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
          <View
            style={[
              styles.toggle,
              { backgroundColor: colors.bgInner, borderColor: colors.grid },
            ]}
          >
            <TouchableOpacity
              style={[
                styles.toggleButton,
                preference === "light" && { backgroundColor: colors.bgCard },
              ]}
              onPress={() => setScheme("light")}
              accessibilityRole="button"
              accessibilityLabel="Switch to light mode"
            >
              <SunIcon
                color={preference === "light" ? colors.amber : colors.muted}
              />
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.toggleButton,
                preference === "dark" && { backgroundColor: colors.bgCard },
              ]}
              onPress={() => setScheme("dark")}
              accessibilityRole="button"
              accessibilityLabel="Switch to dark mode"
            >
              <MoonIcon
                color={preference === "dark" ? colors.blue : colors.muted}
              />
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={[styles.avatar, { backgroundColor: colors.green }]}
            onPress={() => setMenuOpen(true)}
            accessibilityRole="button"
            accessibilityLabel="Open profile menu"
          >
            <ThemedText style={[styles.avatarText, { color: colors.onAccent }]}>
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
  toggle: {
    flexDirection: "row",
    borderRadius: 999,
    borderWidth: 1,
    padding: 3,
    gap: 2,
  },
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
