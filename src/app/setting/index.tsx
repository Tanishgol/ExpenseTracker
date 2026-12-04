import { TextField } from "@/components/budget/shared";
import { ThemedText } from "@/components/common/themed-text";
import { FormField } from "@/components/forms/FormField";
import { FormSheet } from "@/components/forms/FormSheet";
import { useToast } from "@/components/ui/Toast";
import {
  AppSpacing,
  BottomTabInset,
} from "@/constants/theme";
import { useAppColors } from "@/hooks/theme-preference";
import { useBudget } from "@/store/budget";
import { useProfile } from "@/store/profile";
import { useSettings, type AppLanguage } from "@/store/settings";
import { CURRENCIES, type CurrencyCode } from "@/utils/currency";
import { EMAIL_MAX, isValidEmail, NAME_MAX } from "@/utils/validation";
import { useTransactions, type TransactionRecord } from "@/store/transactions";
import { useWallets } from "@/store/wallets";
import Constants from "expo-constants";
import { useState, type ReactNode } from "react";
import {
  Alert,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";

const ACCOUNT_NAME = "Tanish Shailendrabhai Gol";
const ACCOUNT_EMAIL = "goltanish2@gmail.com";

const LANGUAGES: { id: AppLanguage; label: string }[] = [
  { id: "en-AU", label: "English (AU)" },
];

type Editor = "name" | "email" | "currency" | "language" | null;

function csvCell(value: string | number) {
  let text = String(value);
  if (typeof value === "string" && /^[=+\-@]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function buildCsv(
  transactions: TransactionRecord[],
  walletName: (id?: string) => string,
) {
  const rows = [...transactions].sort(
    (a, b) =>
      a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt),
  );
  return [
    "Date,Type,Category,Title,Amount,Payment,Wallet,Description",
    ...rows.map((tx) =>
      [
        tx.date,
        tx.type,
        tx.category,
        tx.title,
        tx.amount,
        tx.paymentMethod ?? "",
        walletName(tx.walletId),
        tx.description,
      ]
        .map(csvCell)
        .join(","),
    ),
  ].join("\n");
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
  const { showToast } = useToast();
  const profile = useProfile();
  const settings = useSettings();
  const { transactions, clearAll } = useTransactions();
  const { wallets, transfers, clearWallets } = useWallets();
  const { monthlyBudget, categoryLimits, goals, autocuts, clearBudgetData } =
    useBudget();

  const [editor, setEditor] = useState<Editor>(null);
  const [name, setName] = useState(
    profile.name || (settings.accountCleared ? "" : ACCOUNT_NAME),
  );
  const [email, setEmail] = useState(
    profile.email || (settings.accountCleared ? "" : ACCOUNT_EMAIL),
  );
  const [currency, setCurrency] = useState<CurrencyCode>(settings.currency);
  const [language, setLanguage] = useState<AppLanguage>(settings.language);
  const [applied, setApplied] = useState(false);
  const [nameError, setNameError] = useState("");
  const [emailError, setEmailError] = useState("");

  if (profile.ready && settings.ready && !applied) {
    const fallbackName = settings.accountCleared ? "" : ACCOUNT_NAME;
    const fallbackEmail = settings.accountCleared ? "" : ACCOUNT_EMAIL;
    setName(profile.name.trim() || fallbackName);
    setEmail(profile.email.trim() || fallbackEmail);
    setCurrency(settings.currency);
    setLanguage(settings.language);
    setApplied(true);
  }

  const notify = (text: string, kind: "success" | "error" = "success") => {
    showToast(text, kind);
  };

  const version =
    Constants.expoConfig?.version ?? Constants.nativeAppVersion ?? "1.0.0";
  const currencyLabel =
    CURRENCIES.find((item) => item.code === settings.currency)?.label ??
    "AUD ($)";
  const languageLabel =
    LANGUAGES.find((item) => item.id === language)?.label ?? "English (AU)";

  const shareText = async (title: string, message: string) => {
    try {
      const result = await Share.share({ title, message });
      if (result.action === Share.sharedAction) notify("Export shared.");
    } catch {
      notify("Could not open the share sheet.", "error");
    }
  };

  const exportCsv = () => {
    if (transactions.length === 0) {
      notify("No transactions to export.", "error");
      return;
    }
    void shareText(
      "ExpenseTracker transactions",
      buildCsv(transactions, (id) => wallets.find((wallet) => wallet.id === id)?.name ?? ""),
    );
  };

  const exportJson = () => {
    const backup = {
      app: "ExpenseTracker",
      appVersion: version,
      exportedAt: new Date().toISOString(),
      transactions,
      budget: { monthlyBudget, categoryLimits, goals, autocuts },
      wallets,
      transfers,
    };
    void shareText("ExpenseTracker data", JSON.stringify(backup, null, 2));
  };

  const saveChanges = () => {
    if (!name.trim()) {
      setNameError("Enter your full name.");
      setEditor("name");
      return;
    }
    if (name.trim().length > NAME_MAX) {
      setNameError(`Use ${NAME_MAX} characters or fewer.`);
      setEditor("name");
      return;
    }
    if (!isValidEmail(email)) {
      setEmailError("Enter a valid email address.");
      setEditor("email");
      return;
    }
    const trimmed = name.trim();
    const previousFirst = profile.name.trim().split(/\s+/)[0] ?? "";
    const nextFirst = trimmed.split(/\s+/)[0] ?? trimmed;
    const displayName =
      !profile.displayName.trim() || profile.displayName.trim() === previousFirst
        ? nextFirst
        : profile.displayName;
    profile.updateProfile({
      name: trimmed,
      displayName,
      email: email.trim(),
    });
    settings.updateSettings({ currency, language, accountCleared: false });
    notify("Changes saved.");
  };

  const deleteAccount = () => {
    confirmAction(
      "Delete account?",
      "This permanently deletes your transactions, wallets, budgets, goals, and AutoCuts. This cannot be undone.",
      "Delete account",
      () => {
        clearAll();
        clearBudgetData();
        clearWallets();
        profile.updateProfile({
          name: "",
          displayName: "",
          email: "",
          phone: "",
          city: "",
        });
        setName("");
        setEmail("");
        settings.updateSettings({ accountCleared: true });
        notify("Account data deleted.");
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

          <Section label="ACCOUNT SETTINGS">
            <AccountRow
              icon="user"
              tone={colors.green}
              label="FULL NAME"
              value={name.trim() || "Not set"}
              onPress={() => {
                setNameError("");
                setEditor("name");
              }}
            />
            <AccountRow
              icon="mail"
              tone={colors.blue}
              label="EMAIL ADDRESS"
              value={email.trim() || "Not set"}
              onPress={() => {
                setEmailError("");
                setEditor("email");
              }}
            />
            <AccountRow
              icon="currency"
              tone={colors.amber}
              label="PRIMARY CURRENCY"
              value={currencyLabel}
              onPress={() => setEditor("currency")}
            />
            <AccountRow
              icon="language"
              tone={colors.purple}
              label="APP LANGUAGE"
              value={languageLabel}
              onPress={() => setEditor("language")}
            />
            <Pressable
              accessibilityRole="button"
              onPress={saveChanges}
              style={[styles.save, { backgroundColor: colors.green }]}
            >
              <SaveIcon color={colors.onAccent} />
              <ThemedText style={[styles.saveText, { color: colors.onAccent }]}>
                Save Changes
              </ThemedText>
            </Pressable>
          </Section>

          <Section label="DATA CONTROL">
            <ThemedText style={[styles.blockLabel, { color: colors.text }]}>
              Export transactions
            </ThemedText>
            <View style={styles.exportRow}>
              <ExportButton
                title="Export as CSV"
                icon="sheet"
                tone={colors.green}
                onPress={exportCsv}
              />
              <ExportButton
                title="Export as JSON"
                icon="code"
                tone={colors.blue}
                onPress={exportJson}
              />
            </View>

            <View
              style={[
                styles.danger,
                { backgroundColor: colors.redTint, borderColor: colors.red },
              ]}
            >
              <View style={styles.dangerHead}>
                <WarningIcon color={colors.red} />
                <ThemedText style={[styles.dangerLabel, { color: colors.red }]}>
                  DANGER ZONE
                </ThemedText>
              </View>
              <Pressable
                accessibilityRole="button"
                onPress={deleteAccount}
                style={[styles.delete, { borderColor: colors.red }]}
              >
                <TrashIcon color={colors.red} />
                <ThemedText style={{ color: colors.red, fontWeight: "700" }}>
                  Delete Account
                </ThemedText>
              </Pressable>
            </View>
          </Section>
        </ScrollView>
      </SafeAreaView>

      <FormSheet
        visible={editor === "name"}
        title="Full name"
        onClose={() => setEditor(null)}
      >
        <FormField label="Full name" required error={nameError}>
          <TextField
            value={name}
            onChange={(value) => {
              setName(value);
              setNameError("");
            }}
            placeholder="Your name"
            error={Boolean(nameError)}
            autoCapitalize="words"
            maxLength={NAME_MAX}
            accessibilityLabel="Full name"
          />
        </FormField>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            if (!name.trim()) {
              setNameError("Enter your full name.");
              return;
            }
            if (name.trim().length > NAME_MAX) {
              setNameError(`Use ${NAME_MAX} characters or fewer.`);
              return;
            }
            setEditor(null);
          }}
          style={[styles.save, { backgroundColor: colors.green }]}
        >
          <ThemedText style={[styles.saveText, { color: colors.onAccent }]}>
            Done
          </ThemedText>
        </Pressable>
      </FormSheet>

      <FormSheet
        visible={editor === "email"}
        title="Email address"
        onClose={() => setEditor(null)}
      >
        <FormField label="Email address" required error={emailError}>
          <TextField
            value={email}
            onChange={(value) => {
              setEmail(value);
              setEmailError("");
            }}
            placeholder="you@email.com"
            error={Boolean(emailError)}
            keyboard="email"
            maxLength={EMAIL_MAX}
            accessibilityLabel="Email address"
          />
        </FormField>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            if (!isValidEmail(email)) {
              setEmailError("Enter a valid email address.");
              return;
            }
            setEditor(null);
          }}
          style={[styles.save, { backgroundColor: colors.green }]}
        >
          <ThemedText style={[styles.saveText, { color: colors.onAccent }]}>
            Done
          </ThemedText>
        </Pressable>
      </FormSheet>

      <FormSheet
        visible={editor === "currency"}
        title="Primary currency"
        onClose={() => setEditor(null)}
      >
        {CURRENCIES.map((item) => (
          <Choice
            key={item.code}
            label={item.label}
            selected={settings.currency === item.code}
            onPress={() => {
              setCurrency(item.code);
              settings.updateSettings({ currency: item.code });
              setEditor(null);
            }}
          />
        ))}
      </FormSheet>

      <FormSheet
        visible={editor === "language"}
        title="App language"
        onClose={() => setEditor(null)}
      >
        {LANGUAGES.map((item) => (
          <Choice
            key={item.id}
            label={item.label}
            selected={language === item.id}
            onPress={() => {
              setLanguage(item.id);
              setEditor(null);
            }}
          />
        ))}
      </FormSheet>
    </View>
  );
}

function Section({ label, children }: { label: string; children: ReactNode }) {
  const colors = useAppColors();
  return (
    <View style={styles.section}>
      <ThemedText style={[styles.sectionLabel, { color: colors.muted }]}>
        {label}
      </ThemedText>
      {children}
    </View>
  );
}

function AccountRow({
  icon,
  tone,
  label,
  value,
  onPress,
}: {
  icon: "user" | "mail" | "currency" | "language";
  tone: string;
  label: string;
  value: string;
  onPress: () => void;
}) {
  const colors = useAppColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}, ${value}`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.accountRow,
        {
          backgroundColor: pressed ? colors.bgInner : colors.bgCard,
          borderColor: colors.grid,
        },
      ]}
    >
      <View style={[styles.iconTile, { backgroundColor: `${tone}22` }]}>
        <RowIcon name={icon} color={tone} />
      </View>
      <View style={styles.accountCopy}>
        <ThemedText style={[styles.accountLabel, { color: colors.muted }]}>
          {label}
        </ThemedText>
        <ThemedText
          style={[styles.accountValue, { color: colors.text }]}
          numberOfLines={1}
        >
          {value}
        </ThemedText>
      </View>
      <ThemedText style={[styles.chevron, { color: colors.muted }]}>›</ThemedText>
    </Pressable>
  );
}

function ExportButton({
  title,
  icon,
  tone,
  onPress,
}: {
  title: string;
  icon: "sheet" | "code";
  tone: string;
  onPress: () => void;
}) {
  const colors = useAppColors();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.exportButton,
        {
          backgroundColor: pressed ? colors.bgInner : colors.bgCard,
          borderColor: colors.grid,
        },
      ]}
    >
      <View style={[styles.iconTile, { backgroundColor: `${tone}22` }]}>
        {icon === "sheet" ? (
          <SheetIcon color={tone} />
        ) : (
          <CodeIcon color={tone} />
        )}
      </View>
      <ThemedText style={[styles.exportTitle, { color: colors.text }]}>
        {title}
      </ThemedText>
      <DownloadIcon color={colors.muted} />
    </Pressable>
  );
}

function Choice({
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
      style={[
        styles.choice,
        {
          borderColor: selected ? colors.green : colors.grid,
          backgroundColor: selected ? colors.incomeTint : colors.bgInner,
        },
      ]}
    >
      <ThemedText
        style={{ color: selected ? colors.green : colors.text, fontWeight: "700" }}
      >
        {selected ? "✓ " : ""}
        {label}
      </ThemedText>
    </Pressable>
  );
}

function RowIcon({
  name,
  color,
}: {
  name: "user" | "mail" | "currency" | "language";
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
      {name === "user" ? (
        <>
          <Path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z" {...stroke} />
          <Path d="M4 20a8 8 0 0 1 16 0" {...stroke} />
        </>
      ) : null}
      {name === "mail" ? (
        <>
          <Path d="M4 6h16v12H4z" {...stroke} />
          <Path d="M4 7l8 6 8-6" {...stroke} />
        </>
      ) : null}
      {name === "currency" ? (
        <Path d="M12 3v18M16 7.5A3.5 3.5 0 0 0 12.5 6h-1A3.5 3.5 0 0 0 8 9.5 3.5 3.5 0 0 0 11.5 13h1A3.5 3.5 0 0 1 16 16.5 3.5 3.5 0 0 1 12.5 20h-1A3.5 3.5 0 0 1 8 16.5" {...stroke} />
      ) : null}
      {name === "language" ? (
        <>
          <Path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z" {...stroke} />
          <Path d="M3 12h18M12 3c2.5 2.8 3.8 5.8 3.8 9S14.5 18.2 12 21c-2.5-2.8-3.8-5.8-3.8-9S9.5 5.8 12 3z" {...stroke} />
        </>
      ) : null}
    </Svg>
  );
}

function SheetIcon({ color }: { color: string }) {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
      <Path
        d="M7 3h7l5 5v13a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z"
        stroke={color}
        strokeWidth={1.8}
        strokeLinejoin="round"
      />
      <Path d="M14 3v5h5M8 13h8M8 17h5" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
    </Svg>
  );
}

function CodeIcon({ color }: { color: string }) {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
      <Path
        d="M8 8 4 12l4 4M16 8l4 4-4 4M13 6l-2 12"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function DownloadIcon({ color }: { color: string }) {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 4v11M12 15l-4-4M12 15l4-4M5 20h14"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function SaveIcon({ color }: { color: string }) {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
      <Path
        d="M5 4h11l3 3v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z"
        stroke={color}
        strokeWidth={1.8}
        strokeLinejoin="round"
      />
      <Path d="M8 4v5h7M8 20v-6h8v6" stroke={color} strokeWidth={1.8} strokeLinejoin="round" />
    </Svg>
  );
}

function WarningIcon({ color }: { color: string }) {
  return (
    <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 4 2.5 20h19L12 4zM12 10v4M12 17h.01"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function TrashIcon({ color }: { color: string }) {
  return (
    <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
      <Path
        d="M4 7h16M9 7V5h6v2M7 7l1 13h8l1-13"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  safeArea: { flex: 1 },
  content: {
    paddingHorizontal: AppSpacing.s4,
    paddingTop: AppSpacing.s3,
    paddingBottom: BottomTabInset + AppSpacing.s4,
    gap: 22,
    maxWidth: 720,
    width: "100%",
    alignSelf: "center",
  },
  title: { fontSize: 28, fontWeight: "800" },
  section: { gap: 10 },
  sectionLabel: {
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 0.8,
  },
  accountRow: {
    minHeight: 72,
    borderWidth: 1,
    borderRadius: 22,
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
  accountCopy: { flex: 1, minWidth: 0, gap: 2 },
  accountLabel: { fontSize: 11, fontWeight: "700", letterSpacing: 0.6 },
  accountValue: { fontSize: 16, fontWeight: "700" },
  chevron: { fontSize: 22, fontWeight: "500" },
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
  blockLabel: { fontSize: 16, fontWeight: "700", marginTop: 4 },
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
  choice: {
    minHeight: 48,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    justifyContent: "center",
  },
});
