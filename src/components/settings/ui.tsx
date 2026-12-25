import { ThemedText } from "@/components/common/themed-text";
import { PageHeader } from "@/components/layout/PageHeader";
import { AppSpacing, BottomTabInset } from "@/constants/theme";
import { useAppColors } from "@/hooks/theme-preference";
import { router, type Href } from "expo-router";
import { memo, type ReactNode } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";

export function SettingsScreen({
  title,
  subtitle,
  back,
  children,
}: {
  title: string;
  subtitle?: string;
  back?: boolean;
  children: ReactNode;
}) {
  const colors = useAppColors();
  return (
    <View style={[styles.page, { backgroundColor: colors.bgApp }]}>
      <SafeAreaView edges={["left", "right"]} style={styles.page}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.content}
        >
          <PageHeader
            title={title}
            subtitle={subtitle}
            backLabel="Back to settings"
            onBack={
              back
                ? () => {
                    if (router.canGoBack()) router.back();
                    else router.replace("/setting" as Href);
                  }
                : undefined
            }
          />
          {children}
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

export const SettingsSection = memo(function SettingsSection({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  const colors = useAppColors();
  return (
    <View style={styles.section}>
      <ThemedText style={[styles.sectionLabel, { color: colors.muted }]}>
        {label}
      </ThemedText>
      {children}
    </View>
  );
});

export const SettingsGroup = memo(function SettingsGroup({
  children,
}: {
  children: ReactNode;
}) {
  const colors = useAppColors();
  return (
    <View
      style={[
        styles.group,
        { backgroundColor: colors.bgCard, borderColor: colors.grid },
      ]}
    >
      {children}
    </View>
  );
});

export const SettingsNavRow = memo(function SettingsNavRow({
  title,
  description,
  icon,
  tone,
  last,
  onPress,
}: {
  title: string;
  description: string;
  icon: ReactNode;
  tone: string;
  last?: boolean;
  onPress: () => void;
}) {
  const colors = useAppColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${description}`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.navRow,
        !last && {
          borderBottomWidth: StyleSheet.hairlineWidth,
          borderBottomColor: colors.grid,
        },
        pressed && { backgroundColor: colors.bgInner },
      ]}
    >
      <View style={[styles.iconTile, { backgroundColor: `${tone}22` }]}>
        {icon}
      </View>
      <View style={styles.navCopy}>
        <ThemedText style={[styles.navTitle, { color: colors.text }]}>
          {title}
        </ThemedText>
        <ThemedText style={[styles.navHint, { color: colors.muted }]}>
          {description}
        </ThemedText>
      </View>
      <ThemedText style={[styles.chevron, { color: colors.muted }]}>›</ThemedText>
    </Pressable>
  );
});

export const Choice = memo(function Choice({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  const colors = useAppColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.choice,
        {
          borderColor: selected ? colors.accent : colors.grid,
          backgroundColor: selected ? `${colors.accent}22` : colors.bgInner,
        },
        pressed && styles.pressed,
      ]}
    >
      <ThemedText
        style={{
          color: selected ? colors.accent : colors.text,
          fontWeight: "700",
        }}
      >
        {selected ? "✓ " : ""}
        {label}
      </ThemedText>
    </Pressable>
  );
});

export function SettingsIcon({
  name,
  color,
}: {
  name:
    | "appearance"
    | "display"
    | "regional"
    | "wallet"
    | "transactions"
    | "backup"
    | "about";
  color: string;
}) {
  const stroke = {
    stroke: color,
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    fill: "none",
  };
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24">
      {name === "appearance" ? (
        <>
          <Path d="M12 4v2M12 18v2M4 12h2M18 12h2M6.3 6.3l1.4 1.4M16.3 16.3l1.4 1.4M6.3 17.7l1.4-1.4M16.3 7.7l1.4-1.4" {...stroke} />
          <Path d="M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8z" {...stroke} />
        </>
      ) : null}
      {name === "display" ? (
        <>
          <Path d="M4 6h16v10H4z" {...stroke} />
          <Path d="M8 20h8" {...stroke} />
        </>
      ) : null}
      {name === "regional" ? (
        <>
          <Path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z" {...stroke} />
          <Path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" {...stroke} />
        </>
      ) : null}
      {name === "wallet" ? (
        <>
          <Path d="M4 7h16v12H4z" {...stroke} />
          <Path d="M4 7l2-3h10l2 3" {...stroke} />
          <Path d="M16 13h2" {...stroke} />
        </>
      ) : null}
      {name === "transactions" ? (
        <>
          <Path d="M7 7h10M7 12h10M7 17h6" {...stroke} />
        </>
      ) : null}
      {name === "backup" ? (
        <>
          <Path d="M12 4v10M12 14l-4-4M12 14l4-4" {...stroke} />
          <Path d="M5 20h14" {...stroke} />
        </>
      ) : null}
      {name === "about" ? (
        <>
          <Path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z" {...stroke} />
          <Path d="M12 11v5M12 8h.01" {...stroke} />
        </>
      ) : null}
    </Svg>
  );
}

export const settingsStyles = StyleSheet.create({
  helper: { fontSize: 13, lineHeight: 18 },
  blockLabel: { fontSize: 16, fontWeight: "700", marginTop: 4 },
  save: {
    minHeight: 52,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 8,
    marginTop: 4,
  },
  saveText: { fontSize: 16, fontWeight: "700" },
  pressed: { opacity: 0.72 },
  pressedStrong: { opacity: 0.85 },
  choiceWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  colors: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  swatchRing: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  swatch: { width: 28, height: 28, borderRadius: 14 },
  infoCard: {
    borderWidth: 1,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 4,
  },
  statusRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingVertical: 10,
  },
  statusLabel: { fontSize: 13, fontWeight: "600" },
  statusValue: {
    flex: 1,
    fontSize: 13,
    fontWeight: "700",
    textAlign: "right",
  },
  divider: { height: StyleSheet.hairlineWidth },
  importPreview: {
    borderWidth: 1,
    borderRadius: 18,
    padding: 14,
    gap: 10,
  },
  exportRow: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  exportButton: {
    flexGrow: 1,
    flexBasis: 160,
    minHeight: 72,
    borderWidth: 1,
    borderRadius: 22,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  exportTitle: { flex: 1, fontSize: 14, fontWeight: "700" },
  danger: {
    borderWidth: 1,
    borderRadius: 22,
    padding: 14,
    gap: 12,
    marginTop: 8,
  },
  dangerHead: { flexDirection: "row", alignItems: "center", gap: 8 },
  dangerLabel: { fontSize: 12, fontWeight: "800", letterSpacing: 0.7 },
  delete: {
    minHeight: 48,
    borderWidth: 1,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 8,
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: "center",
    padding: 20,
  },
  modalCard: {
    borderWidth: 1,
    borderRadius: 18,
    padding: 18,
    gap: 12,
  },
  modalCancel: { paddingVertical: 8 },
  iconTile: {
    width: 40,
    height: 40,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
});

const styles = StyleSheet.create({
  page: { flex: 1 },
  content: {
    paddingHorizontal: AppSpacing.s4,
    paddingTop: AppSpacing.s3,
    paddingBottom: BottomTabInset + AppSpacing.s4,
    gap: 16,
    maxWidth: 720,
    width: "100%",
    alignSelf: "center",
  },
  section: { gap: 8 },
  sectionLabel: { fontSize: 12, fontWeight: "700", letterSpacing: 0.8 },
  group: { borderWidth: 1, borderRadius: 18, overflow: "hidden" },
  navRow: {
    minHeight: 64,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  iconTile: {
    width: 40,
    height: 40,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  navCopy: { flex: 1, minWidth: 0, gap: 2 },
  navTitle: { fontSize: 16, fontWeight: "700" },
  navHint: { fontSize: 13, lineHeight: 18 },
  chevron: { fontSize: 22, fontWeight: "500" },
  choice: {
    minHeight: 48,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    justifyContent: "center",
  },
  pressed: { opacity: 0.72 },
});
