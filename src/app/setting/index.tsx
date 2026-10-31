import { PillButton, TextField } from "@/components/budget/shared";
import { ThemedText } from "@/components/themed-text";
import { AppCard } from "@/components/ui/AppCard";
import { FormField } from "@/components/ui/FormField";
import { FormSheet } from "@/components/ui/FormSheet";
import { APP_CURRENCY, AppSpacing, BottomTabInset } from "@/constants/theme";
import { useAppColors, useThemePreference } from "@/hooks/theme-preference";
import { useBudget } from "@/store/budget";
import { useProfile } from "@/store/profile";
import { type ThemePreference } from "@/store/settings";
import { type TransactionRecord, useTransactions } from "@/store/transactions";
import Constants from "expo-constants";
import { type ReactNode, useEffect, useRef, useState } from "react";
import {
  Alert,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Circle, Path } from "react-native-svg";

type Tone = "green" | "blue" | "orange" | "red" | "purple" | "muted";
type IconName =
  | "export"
  | "trash"
  | "flask"
  | "info"
  | "tag"
  | "database"
  | "rupee";

const THEMES: { key: ThemePreference; label: string }[] = [
  { key: "system", label: "System" },
  { key: "light", label: "Light" },
  { key: "dark", label: "Dark" },
];

// Fixed colors on purpose: each tile shows what that theme looks like.
const PREVIEW = {
  dark: { bg: "#0a0a0a", card: "#1c1c1e", line: "#3a3a3c", accent: "#22c55e" },
  light: { bg: "#f2f2f4", card: "#ffffff", line: "#d4d4d8", accent: "#16a34a" },
} as const;
type Palette = (typeof PREVIEW)[keyof typeof PREVIEW];

const plural = (n: number, one: string, many = `${one}s`) =>
  `${n} ${n === 1 ? one : many}`;

function getInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  const first = parts[0][0];
  const last = parts.length > 1 ? parts[parts.length - 1][0] : "";
  return (first + last).toUpperCase();
}

function csvCell(value: string | number) {
  let text = String(value);
  // Stop spreadsheets from treating user text as a formula.
  if (typeof value === "string" && /^[=+\-@]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function buildCsv(transactions: TransactionRecord[]) {
  const rows = [...transactions].sort(
    (a, b) =>
      a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt),
  );
  const lines = [
    "Date,Type,Category,Title,Amount,Description",
    ...rows.map((tx) =>
      [tx.date, tx.type, tx.category, tx.title, tx.amount, tx.description]
        .map(csvCell)
        .join(","),
    ),
  ];
  return lines.join("\n");
}

function confirmAction(
  title: string,
  message: string,
  confirmLabel: string,
  onConfirm: () => void,
) {
  if (typeof window !== "undefined" && typeof window.confirm === "function") {
    if (window.confirm(`${title}\n\n${message}`)) onConfirm();
    return;
  }
  Alert.alert(title, message, [
    { text: "Cancel", style: "cancel" },
    { text: confirmLabel, style: "destructive", onPress: onConfirm },
  ]);
}

export default function SettingScreen() {
  const colors = useAppColors();
  const { preference, setPreference } = useThemePreference();
  const profile = useProfile();
  const { transactions, clearAll, loadSample } = useTransactions();
  const {
    monthlyBudget,
    categoryLimits,
    goals,
    autocuts,
    clearBudgetData,
    loadSampleBudget,
  } = useBudget();

  const [notice, setNotice] = useState<string | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [draft, setDraft] = useState({
    name: profile.name,
    displayName: profile.displayName,
  });
  const [nameError, setNameError] = useState("");
  const noticeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (noticeTimer.current) clearTimeout(noticeTimer.current);
    };
  }, []);

  const notify = (text: string) => {
    setNotice(text);
    if (noticeTimer.current) clearTimeout(noticeTimer.current);
    noticeTimer.current = setTimeout(() => setNotice(null), 3200);
  };

  const version =
    Constants.expoConfig?.version ?? Constants.nativeAppVersion ?? "1.0.0";
  const txCount = transactions.length;
  const shortName =
    profile.displayName.trim() ||
    profile.name.trim().split(/\s+/)[0] ||
    "Set your name";
  const showFullName =
    profile.name.trim() !== "" && profile.name.trim() !== shortName;

  const openNameEditor = () => {
    setDraft({ name: profile.name, displayName: profile.displayName });
    setNameError("");
    setEditorOpen(true);
  };

  const saveName = () => {
    if (!draft.name.trim()) {
      setNameError("Enter your name.");
      return;
    }
    profile.updateProfile({
      name: draft.name.trim(),
      displayName: draft.displayName.trim(),
    });
    setEditorOpen(false);
    notify("Name updated.");
  };

  const shareText = async (title: string, message: string) => {
    try {
      const result = await Share.share({ title, message });
      if (result.action === Share.sharedAction) notify("Export shared.");
    } catch {
      notify("Could not open the share sheet.");
    }
  };

  const exportCsv = () => {
    setExportOpen(false);
    if (txCount === 0) {
      notify("No transactions to export.");
      return;
    }
    void shareText("ExpenseTracker transactions", buildCsv(transactions));
  };

  const exportJson = () => {
    setExportOpen(false);
    const backup = {
      app: "ExpenseTracker",
      appVersion: version,
      exportedAt: new Date().toISOString(),
      transactions,
      budget: { monthlyBudget, categoryLimits, goals, autocuts },
    };
    void shareText("ExpenseTracker data", JSON.stringify(backup, null, 2));
  };

  const clearTransactions = () => {
    confirmAction(
      "Clear all transactions?",
      `This removes ${plural(txCount, "transaction")}. It cannot be undone.`,
      "Clear",
      () => {
        clearAll();
        notify("Transactions cleared.");
      },
    );
  };

  const clearBudget = () => {
    confirmAction(
      "Clear budgets, goals and AutoCuts?",
      `This removes ${plural(goals.length, "goal")}, ${plural(autocuts.length, "AutoCut")} and your budget limits. It cannot be undone.`,
      "Clear",
      () => {
        clearBudgetData();
        notify("Budget data cleared.");
      },
    );
  };

  const clearEverything = () => {
    confirmAction(
      "Clear everything?",
      `This removes ${plural(txCount, "transaction")}, ${plural(goals.length, "goal")}, ${plural(autocuts.length, "AutoCut")} and your budget limits. It cannot be undone.`,
      "Clear everything",
      () => {
        clearAll();
        clearBudgetData();
        notify("All data cleared.");
      },
    );
  };

  const restoreSample = () => {
    confirmAction(
      "Load sample data?",
      "This replaces your current transactions, budgets, goals and AutoCuts with the built-in sample.",
      "Load sample",
      () => {
        loadSample();
        loadSampleBudget();
        notify("Sample data loaded.");
      },
    );
  };

  return (
    <View style={[styles.page, { backgroundColor: colors.bgApp }]}>
      <SafeAreaView edges={["left", "right"]} style={styles.safeArea}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.content}
        >
          <ThemedText style={[styles.title, { color: colors.text }]}>
            Settings
          </ThemedText>

          {/* Profile */}
          <AppCard style={styles.hero}>
            <View style={[styles.avatar, { backgroundColor: colors.green }]}>
              <ThemedText
                style={[styles.avatarText, { color: colors.onAccent }]}
              >
                {getInitials(profile.name)}
              </ThemedText>
            </View>
            <View style={styles.heroCopy}>
              <ThemedText
                style={[styles.heroName, { color: colors.text }]}
                numberOfLines={1}
              >
                {shortName}
              </ThemedText>
              {showFullName ? (
                <ThemedText
                  style={[styles.heroSub, { color: colors.muted }]}
                  numberOfLines={1}
                >
                  {profile.name}
                </ThemedText>
              ) : null}
            </View>
            <PillButton label="Edit" onPress={openNameEditor} />
          </AppCard>

          {/* Appearance */}
          <Group label="APPEARANCE">
            <View style={styles.themeBlock}>
              <View style={styles.themeRow}>
                {THEMES.map((item) => {
                  const selected = preference === item.key;
                  return (
                    <Pressable
                      key={item.key}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: selected }}
                      accessibilityLabel={`${item.label} theme`}
                      onPress={() => setPreference(item.key)}
                      style={[
                        styles.themeTile,
                        {
                          borderColor: selected ? colors.green : colors.grid,
                          backgroundColor: colors.bgInner,
                        },
                      ]}
                    >
                      <ThemePreview mode={item.key} />
                      <ThemedText
                        style={[
                          styles.themeLabel,
                          { color: selected ? colors.green : colors.muted },
                        ]}
                      >
                        {selected ? "✓ " : ""}
                        {item.label}
                      </ThemedText>
                    </Pressable>
                  );
                })}
              </View>
              <ThemedText style={[styles.themeHint, { color: colors.muted }]}>
                System follows your phone’s day and night setting.
              </ThemedText>
            </View>
          </Group>

          {/* Data */}
          <Group label="DATA">
            <SettingRow
              icon="database"
              tone="blue"
              title="Stored on this phone"
              hint={`${plural(txCount, "transaction")} · ${plural(goals.length, "goal")} · ${plural(autocuts.length, "AutoCut")}`}
            />
            <SettingRow
              icon="export"
              tone="green"
              title="Export data"
              hint="Share as CSV or JSON"
              onPress={() => setExportOpen(true)}
              last
            />
          </Group>

          {/* Danger zone */}
          <Group label="DANGER ZONE" danger>
            <SettingRow
              icon="trash"
              tone="red"
              title="Clear transactions"
              hint={
                txCount === 0
                  ? "Nothing to clear"
                  : `Remove ${plural(txCount, "transaction")}`
              }
              onPress={clearTransactions}
              disabled={txCount === 0}
              danger
            />
            <SettingRow
              icon="trash"
              tone="red"
              title="Clear budgets, goals and AutoCuts"
              hint="Keeps your transactions"
              onPress={clearBudget}
              danger
            />
            <SettingRow
              icon="trash"
              tone="red"
              title="Clear everything"
              hint="Start completely fresh"
              onPress={clearEverything}
              danger
              last
            />
          </Group>

          {/* Developer */}
          {__DEV__ ? (
            <Group label="DEVELOPER">
              <SettingRow
                icon="flask"
                tone="purple"
                title="Load sample data"
                hint="Replaces everything with the demo ledger"
                onPress={restoreSample}
                last
              />
            </Group>
          ) : null}

          {/* About */}
          <Group label="ABOUT">
            <SettingRow icon="info" title="App" value="ExpenseTracker" />
            <SettingRow icon="tag" title="Version" value={version} />
            <SettingRow
              icon="rupee"
              title="Currency"
              value={`${APP_CURRENCY.code} (${APP_CURRENCY.symbol})`}
            />
            <SettingRow
              icon="database"
              title="Data location"
              value="This phone only"
              last
            />
          </Group>
        </ScrollView>
      </SafeAreaView>

      {/* Toast: visible wherever you have scrolled to */}
      {notice ? (
        <View pointerEvents="none" style={styles.toast}>
          <View
            accessibilityRole="alert"
            accessibilityLiveRegion="polite"
            style={[
              styles.toastBox,
              { backgroundColor: colors.incomeTint, borderColor: colors.green },
            ]}
          >
            <ThemedText style={{ color: colors.green, fontWeight: "700" }}>
              {notice}
            </ThemedText>
          </View>
        </View>
      ) : null}

      <FormSheet
        visible={editorOpen}
        title="Edit name"
        onClose={() => setEditorOpen(false)}
      >
        <FormField label="Full name" required error={nameError}>
          <TextField
            value={draft.name}
            onChange={(value) => {
              setDraft((current) => ({ ...current, name: value }));
              setNameError("");
            }}
            placeholder="Your name"
            error={Boolean(nameError)}
          />
        </FormField>
        <FormField label="Display name">
          <TextField
            value={draft.displayName}
            onChange={(value) =>
              setDraft((current) => ({ ...current, displayName: value }))
            }
            placeholder="Shown on the dashboard"
          />
        </FormField>
        <ThemedText style={[styles.sheetHint, { color: colors.muted }]}>
          Leave the display name empty to use your first name.
        </ThemedText>
        <PillButton label="Save" tone="primary" onPress={saveName} />
      </FormSheet>

      <FormSheet
        visible={exportOpen}
        title="Export data"
        onClose={() => setExportOpen(false)}
      >
        <AppCard style={styles.card}>
          <SettingRow
            icon="export"
            tone="green"
            title="Transactions (CSV)"
            hint={`For spreadsheets · ${plural(txCount, "row")}`}
            onPress={exportCsv}
          />
          <SettingRow
            icon="export"
            tone="blue"
            title="Everything (JSON)"
            hint="Transactions, budget, goals and AutoCuts"
            onPress={exportJson}
            last
          />
        </AppCard>
        <ThemedText style={[styles.sheetHint, { color: colors.muted }]}>
          The data opens your phone’s share sheet as text. Pick Drive, email or
          Notes to keep a copy.
        </ThemedText>
      </FormSheet>
    </View>
  );
}

function Group({
  label,
  danger,
  children,
}: {
  label: string;
  danger?: boolean;
  children: ReactNode;
}) {
  const colors = useAppColors();
  return (
    <View style={styles.group}>
      <ThemedText
        style={[
          styles.sectionLabel,
          { color: danger ? colors.red : colors.muted },
        ]}
      >
        {label}
      </ThemedText>
      <AppCard style={styles.card}>{children}</AppCard>
    </View>
  );
}

function SettingRow({
  icon,
  tone = "muted",
  title,
  hint,
  value,
  onPress,
  danger,
  disabled,
  last,
}: {
  icon: IconName;
  tone?: Tone;
  title: string;
  hint?: string;
  value?: string;
  onPress?: () => void;
  danger?: boolean;
  disabled?: boolean;
  last?: boolean;
}) {
  const colors = useAppColors();
  const accent = {
    green: colors.green,
    blue: colors.blue,
    orange: colors.orange,
    red: colors.red,
    purple: colors.purple,
    muted: colors.muted,
  }[tone];
  const divider = last
    ? null
    : {
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: colors.grid,
      };
  const label = [title, value, hint].filter(Boolean).join(", ");

  const content = (
    <>
      <View style={[styles.iconTile, { backgroundColor: colors.bgInner }]}>
        <SettingIcon name={icon} color={accent} />
      </View>
      <View style={styles.rowCopy}>
        <ThemedText
          style={[
            styles.rowTitle,
            { color: danger ? colors.red : colors.text },
          ]}
          numberOfLines={1}
        >
          {title}
        </ThemedText>
        {hint ? (
          <ThemedText
            style={[styles.rowHint, { color: colors.muted }]}
            numberOfLines={2}
          >
            {hint}
          </ThemedText>
        ) : null}
      </View>
      {value ? (
        <ThemedText
          style={[styles.rowValue, { color: colors.muted }]}
          numberOfLines={1}
        >
          {value}
        </ThemedText>
      ) : null}
      {onPress && !disabled ? (
        <ThemedText style={[styles.chevron, { color: colors.muted }]}>
          ›
        </ThemedText>
      ) : null}
    </>
  );

  if (!onPress) {
    return (
      <View accessible accessibilityLabel={label} style={[styles.row, divider]}>
        {content}
      </View>
    );
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: Boolean(disabled) }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        divider,
        pressed && { backgroundColor: colors.bgInner },
        disabled && { opacity: 0.5 },
      ]}
    >
      {content}
    </Pressable>
  );
}

function SettingIcon({
  name,
  color,
  size = 18,
}: {
  name: IconName;
  color: string;
  size?: number;
}) {
  if (name === "rupee") {
    return (
      <ThemedText style={{ color, fontWeight: "800", fontSize: 16 }}>
        ₹
      </ThemedText>
    );
  }
  const stroke = {
    stroke: color,
    strokeWidth: 2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    fill: "none",
  };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      {name === "export" ? (
        <>
          <Path d="M12 15V4M12 4l-4 4M12 4l4 4" {...stroke} />
          <Path d="M5 14v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5" {...stroke} />
        </>
      ) : null}
      {name === "trash" ? (
        <Path
          d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13M10 11v6M14 11v6"
          {...stroke}
        />
      ) : null}
      {name === "flask" ? (
        <Path
          d="M9 3h6M10 3v6.2L4.6 19a2 2 0 0 0 1.8 3h11.2a2 2 0 0 0 1.8-3L14 9.2V3M7.5 15h9"
          {...stroke}
        />
      ) : null}
      {name === "info" ? (
        <>
          <Circle cx={12} cy={12} r={9} {...stroke} />
          <Path d="M12 11v5M12 8h.01" {...stroke} />
        </>
      ) : null}
      {name === "tag" ? (
        <>
          <Path
            d="M20.6 13.4l-7.2 7.2a2 2 0 0 1-2.8 0L3 13V4h9l8.6 8.6a2 2 0 0 1 0 2.8z"
            {...stroke}
          />
          <Circle cx={7.5} cy={8.5} r={1.2} {...stroke} />
        </>
      ) : null}
      {name === "database" ? (
        <Path
          d="M4 6c0 1.7 3.6 3 8 3s8-1.3 8-3-3.6-3-8-3-8 1.3-8 3zM4 6v6c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6"
          {...stroke}
        />
      ) : null}
    </Svg>
  );
}

function ThemePreview({ mode }: { mode: ThemePreference }) {
  const palettes: Palette[] =
    mode === "system"
      ? [PREVIEW.dark, PREVIEW.light]
      : [mode === "dark" ? PREVIEW.dark : PREVIEW.light];
  return (
    <View style={styles.preview}>
      {palettes.map((p, index) => (
        <View
          key={index}
          style={[styles.previewHalf, { backgroundColor: p.bg }]}
        >
          <View
            style={[
              styles.previewCard,
              { backgroundColor: p.card, borderColor: p.line },
            ]}
          >
            <View style={[styles.previewBar, { backgroundColor: p.accent }]} />
            <View style={[styles.previewLine, { backgroundColor: p.line }]} />
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  safeArea: { flex: 1 },
  content: {
    paddingHorizontal: AppSpacing.s4,
    paddingTop: AppSpacing.s3,
    paddingBottom: BottomTabInset + AppSpacing.s3,
    gap: 16,
    maxWidth: 720,
    width: "100%",
    alignSelf: "center",
  },
  title: { fontSize: 24, fontWeight: "700" },

  hero: {
    padding: 14,
    borderRadius: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { fontSize: 18, fontWeight: "800" },
  heroCopy: { flex: 1, minWidth: 0, gap: 2 },
  heroName: { fontSize: 18, lineHeight: 24, fontWeight: "700" },
  heroSub: { fontSize: 12, lineHeight: 16 },

  group: { gap: 6 },
  sectionLabel: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.6,
    paddingHorizontal: 4,
  },
  card: { padding: 0, borderRadius: 16, overflow: "hidden" },

  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    minHeight: 60,
  },
  iconTile: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  rowCopy: { flex: 1, minWidth: 0, gap: 1 },
  rowTitle: { fontSize: 15, lineHeight: 20, fontWeight: "600" },
  rowHint: { fontSize: 12, lineHeight: 16 },
  rowValue: { fontSize: 14, fontWeight: "600", maxWidth: "45%" },
  chevron: { fontSize: 22, lineHeight: 24 },

  themeBlock: { padding: 14, gap: 10 },
  themeRow: { flexDirection: "row", gap: 8 },
  themeTile: { flex: 1, borderWidth: 2, borderRadius: 14, padding: 8, gap: 8 },
  preview: {
    height: 56,
    borderRadius: 8,
    overflow: "hidden",
    flexDirection: "row",
  },
  previewHalf: { flex: 1, alignItems: "center", justifyContent: "center" },
  previewCard: {
    width: "72%",
    borderRadius: 6,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 5,
    gap: 4,
  },
  previewBar: { height: 5, width: "55%", borderRadius: 3 },
  previewLine: { height: 4, width: "85%", borderRadius: 2 },
  themeLabel: { textAlign: "center", fontSize: 13, fontWeight: "700" },
  themeHint: { fontSize: 12, lineHeight: 16 },

  sheetHint: { fontSize: 12, lineHeight: 16 },

  toast: {
    position: "absolute",
    left: AppSpacing.s4,
    right: AppSpacing.s4,
    bottom: BottomTabInset + AppSpacing.s3,
    alignItems: "center",
  },
  toastBox: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    maxWidth: 720,
    width: "100%",
  },
});