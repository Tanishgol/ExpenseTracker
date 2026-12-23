import { TextField } from "@/components/budget/shared";
import { ThemedText } from "@/components/common/themed-text";
import { FormField } from "@/components/forms/FormField";
import { FormSheet } from "@/components/forms/FormSheet";
import { useToast } from "@/components/ui/Toast";
import { AppSpacing, BottomTabInset } from "@/constants/theme";
import { useAppColors } from "@/hooks/theme-preference";
import {
  chooseExpenseTrackerFolder,
  saveAutomaticBackup,
  saveCsvExport,
  saveManualBackup,
} from "@/services/storage/public-backup";
import {
  pickJsonText,
  readRecoveryBackup,
  shareTextFile,
  writeRecoveryBackup,
} from "@/services/storage/share-file";
import { useBudget } from "@/store/budget";
import { useProfile } from "@/store/profile";
import { useSettings } from "@/store/settings";
import { useTransactions } from "@/store/transactions";
import { useWallets } from "@/store/wallets";
import {
  mergeBackup,
  parseBackup,
  snapshotBackup,
  transactionsToCsv,
  type BackupData,
} from "@/utils/backup";
import {
  backupDue,
  csvExportName,
  localDay,
  manualBackupName,
  nextBackupAt,
  stampedBackupName,
} from "@/utils/backup-files";
import { CURRENCIES, type CurrencyCode } from "@/utils/currency";
import { formatDisplayDate, toISODate } from "@/utils/dates";
import { EMAIL_MAX, isValidEmail, NAME_MAX } from "@/utils/validation";
import Constants from "expo-constants";
import * as Crypto from "expo-crypto";
import { memo, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  Alert,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";

type Editor = "name" | "email" | "currency" | null;

const DELETE_CODE_SHA256 =
  "3922d8ddcfc0c1e25e55989705786197eff65bbcb460590863b23562ac0dc79c";

const ACCENT_CHOICES = [
  "#16a34a",
  "#2563eb",
  "#7c3aed",
  "#d97706",
  "#ea580c",
  "#0f766e",
  "#be185d",
] as const;

export default function SettingScreen() {
  const colors = useAppColors();
  const { showToast } = useToast();
  const profile = useProfile();
  const settings = useSettings();
  const { transactions, clearAll, replaceTransactions } = useTransactions();
  const { wallets, transfers, clearWallets, replaceWallets, setDefaultWallet } =
    useWallets();
  const {
    monthlyBudget,
    categoryLimits,
    monthPlans,
    goals,
    autocuts,
    clearBudgetData,
    replaceBudget,
  } = useBudget();

  const [editor, setEditor] = useState<Editor>(null);
  const [name, setName] = useState(profile.name);
  const [email, setEmail] = useState(profile.email);
  const [currency, setCurrency] = useState<CurrencyCode>(settings.currency);
  const [nameError, setNameError] = useState("");
  const [emailError, setEmailError] = useState("");
  const [pendingImport, setPendingImport] = useState<BackupData | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteCode, setDeleteCode] = useState("");
  const [deleteError, setDeleteError] = useState("");
  const [backupNote, setBackupNote] = useState("");
  const [currencyQuery, setCurrencyQuery] = useState("");
  const [accentDraft, setAccentDraft] = useState(settings.accent);

  const hydratedRef = useRef(false);

  // Hydrate drafts cleanly in useEffect instead of during render
  useEffect(() => {
    if (!profile.ready || !settings.ready || hydratedRef.current) return;
    hydratedRef.current = true;
    setName(profile.name.trim());
    setEmail(profile.email.trim());
    setCurrency(settings.currency);
    setAccentDraft(settings.accent);
  }, [
    profile.ready,
    profile.name,
    profile.email,
    settings.ready,
    settings.currency,
    settings.accent,
  ]);

  const notify = useCallback(
    (text: string, kind: "success" | "error" = "success") => {
      showToast(text, kind);
    },
    [showToast],
  );

  const version =
    Constants.expoConfig?.version ?? Constants.nativeAppVersion ?? "1.0.0";

  const currencyLabel = useMemo(
    () =>
      CURRENCIES.find((item) => item.code === settings.currency)?.label ??
      "AUD ($)",
    [settings.currency],
  );

  const activeWallets = useMemo(
    () => wallets.filter((wallet) => !wallet.archived),
    [wallets],
  );

  const filteredCurrencies = useMemo(() => {
    const needle = currencyQuery.trim().toLowerCase();
    if (!needle) return CURRENCIES;
    return CURRENCIES.filter((item) =>
      `${item.code} ${item.symbol} ${item.label}`.toLowerCase().includes(needle),
    );
  }, [currencyQuery]);

  const openCurrencyEditor = useCallback(() => {
    setCurrencyQuery("");
    setEditor("currency");
  }, []);

  const currentBackup = (): BackupData =>
    snapshotBackup({
      appVersion: version,
      transactions,
      wallets,
      transfers,
      budget: { monthlyBudget, categoryLimits, monthPlans, goals, autocuts },
      settings: {
        currency: settings.currency,
        themePreference: settings.themePreference,
        accent: settings.accent || undefined,
        dateFormat: settings.dateFormat,
        decimals: settings.decimals,
        groupDigits: settings.groupDigits,
      },
      profile: {
        name: profile.name,
        displayName: profile.displayName,
        email: profile.email,
        phone: profile.phone,
        city: profile.city,
        hideBalances: profile.hideBalances,
        defaultTransactionType: profile.defaultTransactionType,
      },
    });

  const shareFile = async (
    filename: string,
    contents: string,
    mimeType: string,
  ) => {
    try {
      await shareTextFile(filename, contents, mimeType);
      notify("Export ready to share.");
    } catch {
      notify("Could not create the export file.", "error");
    }
  };

  const csvText = () => {
    const names = new Map(wallets.map((wallet) => [wallet.id, wallet.name]));
    return transactionsToCsv(
      transactions,
      (id) => (id ? (names.get(id) ?? "") : ""),
      settings.currency,
    );
  };

  const chooseFolder = async () => {
    try {
      const uri = await chooseExpenseTrackerFolder();
      if (!uri) return;
      settings.updateSettings({ backupFolderUri: uri, lastBackupError: "" });
      notify("Documents/ExpenseTracker is ready. Open it in My Files.");
    } catch (error) {
      notify(
        error instanceof Error ? error.message : "Could not create the folder.",
        "error",
      );
    }
  };

  const exportCsv = () => {
    if (transactions.length === 0) {
      notify("No transactions to export.", "error");
      return;
    }
    const filename = csvExportName();
    const contents = csvText();
    if (Platform.OS !== "android") {
      void shareFile(filename, contents, "text/csv");
      return;
    }
    if (!settings.backupFolderUri) {
      notify("Choose the Documents folder first.", "error");
      return;
    }
    const write = (overwrite: boolean) => {
      void saveCsvExport(settings.backupFolderUri, filename, contents, overwrite)
        .then((result) => {
          if (result === "exists") {
            Alert.alert(
              "Replace this CSV?",
              `${filename} is already in Documents/ExpenseTracker.`,
              [
                { text: "Cancel", style: "cancel" },
                { text: "Replace", onPress: () => write(true) },
              ],
            );
            return;
          }
          notify(`Saved ${filename} in Documents/ExpenseTracker.`);
        })
        .catch((error: unknown) => {
          notify(
            error instanceof Error
              ? error.message
              : "Could not save the CSV file.",
            "error",
          );
        });
    };
    write(false);
  };

  const exportJson = () => {
    const filename = manualBackupName();
    const backup = currentBackup();
    if (Platform.OS !== "android") {
      void shareFile(filename, JSON.stringify(backup), "application/json");
      return;
    }
    if (!settings.backupFolderUri) {
      notify("Choose the Documents folder first.", "error");
      return;
    }
    void saveManualBackup(settings.backupFolderUri, backup, filename)
      .then((result) => {
        if (result.status === "exists") {
          notify(
            "That backup name already exists. Try again in a minute.",
            "error",
          );
          return;
        }
        notify("JSON export saved in Documents/ExpenseTracker/Backups.");
      })
      .catch((error: unknown) => {
        notify(
          error instanceof Error
            ? error.message
            : "Could not save the JSON backup.",
          "error",
        );
      });
  };

  const backupWhen = (iso: string) => {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return "None";
    const hours = String(date.getHours()).padStart(2, "0");
    const minutes = String(date.getMinutes()).padStart(2, "0");
    return `${formatDisplayDate(toISODate(date))} ${hours}:${minutes}`;
  };

  const markBackupSaved = () => {
    settings.updateSettings({
      lastBackupAt: new Date().toISOString(),
      lastBackupOn: localDay(),
      lastBackupError: "",
    });
  };

  const enableAutomatic = async () => {
    if (settings.automaticBackup) {
      settings.updateSettings({ automaticBackup: false });
      notify("Automatic backup is off.");
      return;
    }
    if (!settings.backupFolderUri) {
      try {
        const uri = await chooseExpenseTrackerFolder();
        if (!uri) {
          notify(
            "Android will not open Documents until you allow it once. Automatic backup stays off.",
            "error",
          );
          return;
        }
        settings.updateSettings({
          automaticBackup: true,
          backupFolderUri: uri,
          lastBackupError: "",
        });
        notify("Automatic backup is on.");
      } catch (error) {
        notify(
          error instanceof Error
            ? error.message
            : "Could not use the Documents folder.",
          "error",
        );
      }
      return;
    }
    settings.updateSettings({ automaticBackup: true, lastBackupError: "" });
    notify("Automatic backup is on.");
  };

  const backupNow = () => {
    if (!settings.backupFolderUri) {
      notify("Allow the Documents folder once before backing up.", "error");
      return;
    }
    setBackupNote("");
    void saveAutomaticBackup(
      settings.backupFolderUri,
      currentBackup(),
      stampedBackupName(),
    )
      .then((result) => {
        if (result.status !== "written" && result.status !== "exists") return;
        markBackupSaved();
        notify(
          result.status === "exists"
            ? "A backup from this minute is already saved."
            : "Backup saved.",
        );
      })
      .catch((error: unknown) => {
        const message =
          error instanceof Error ? error.message : "Could not save the backup.";
        settings.updateSettings({ lastBackupError: message });
        setBackupNote(message);
        notify(message, "error");
      });
  };

  const startImport = async () => {
    try {
      const text = await pickJsonText();
      if (!text) return;
      const parsed = parseBackup(text);
      if ("error" in parsed) {
        notify(parsed.error, "error");
        return;
      }
      setPendingImport(parsed.backup);
    } catch {
      notify("Could not read that file.", "error");
    }
  };

  const applyBackup = (backup: BackupData, nextCurrency: CurrencyCode | null) => {
    replaceTransactions(backup.transactions);
    replaceWallets(backup.wallets, backup.transfers);
    replaceBudget(backup.budget);
    if (!nextCurrency) return;
    settings.updateSettings({
      currency: nextCurrency,
      ...(backup.settings.themePreference
        ? { themePreference: backup.settings.themePreference }
        : {}),
      ...(backup.settings.accent !== undefined
        ? { accent: backup.settings.accent }
        : {}),
      ...(backup.settings.dateFormat
        ? { dateFormat: backup.settings.dateFormat }
        : {}),
      ...(backup.settings.decimals
        ? { decimals: backup.settings.decimals }
        : {}),
      ...(backup.settings.groupDigits !== undefined
        ? { groupDigits: backup.settings.groupDigits }
        : {}),
    });
    if (backup.profile) profile.updateProfile(backup.profile);
  };

  const applyImport = async (mode: "replace" | "merge") => {
    const incoming = pendingImport;
    if (!incoming) return;
    const previous = currentBackup();
    try {
      await writeRecoveryBackup(JSON.stringify(previous));
    } catch {
      notify(
        "Import stopped because the current data could not be backed up.",
        "error",
      );
      return;
    }
    const next =
      mode === "merge" ? mergeBackup(previous, incoming).backup : incoming;
    try {
      applyBackup(next, mode === "replace" ? next.settings.currency : null);
    } catch {
      applyBackup(previous, previous.settings.currency);
      notify(
        "Import failed and your previous records were put back.",
        "error",
      );
      return;
    }
    setPendingImport(null);
    notify(
      mode === "merge"
        ? "Imported records were added. Existing records were kept. Restore last backup can undo this."
        : "Imported data replaced the current records. Restore last backup can undo this.",
    );
  };

  const restoreRecovery = async () => {
    try {
      const text = await readRecoveryBackup();
      if (!text) {
        notify("No recovery backup is saved yet.", "error");
        return;
      }
      const parsed = parseBackup(text);
      if ("error" in parsed) {
        notify(parsed.error, "error");
        return;
      }
      applyBackup(parsed.backup, parsed.backup.settings.currency);
      notify("Restored the copy saved before the last import.");
    } catch {
      notify("Could not restore the recovery backup.", "error");
    }
  };

  const saveChanges = useCallback(() => {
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
      !profile.displayName.trim() ||
      profile.displayName.trim() === previousFirst
        ? nextFirst
        : profile.displayName;
    profile.updateProfile({
      name: trimmed,
      displayName,
      email: email.trim(),
    });
    settings.updateSettings({ currency });
    notify("Changes saved.");
  }, [currency, email, name, notify, profile, settings]);

  const finishDelete = () => {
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
    setDeleteOpen(false);
    setDeleteCode("");
    notify("Account data deleted.");
  };

  const submitDeleteCode = async () => {
    const trimmedCode = deleteCode.trim();
    if (!trimmedCode) {
      setDeleteError("Enter the confirmation code.");
      return;
    }
    try {
      const digest = await Crypto.digestStringAsync(
        Crypto.CryptoDigestAlgorithm.SHA256,
        trimmedCode,
      );
      if (digest !== DELETE_CODE_SHA256) {
        setDeleteError("That code is not correct. Nothing was deleted.");
        return;
      }
    } catch {
      setDeleteError("Could not verify the code right now.");
      return;
    }
    Alert.alert(
      "Delete everything?",
      "This permanently deletes your transactions, wallets, budgets, goals, and AutoCuts.",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Delete account", style: "destructive", onPress: finishDelete },
      ],
    );
  };

  const nextBackupLabel = !settings.automaticBackup
    ? "Off"
    : !settings.backupFolderUri
      ? "Allow Documents once"
      : backupDue(settings.lastBackupAt)
        ? "Due now, while the app is open"
        : `About ${backupWhen(nextBackupAt(settings.lastBackupAt).toISOString())}`;

  return (
    <View style={[styles.page, { backgroundColor: colors.bgApp }]}>
      <SafeAreaView edges={["left", "right"]} style={styles.safeArea}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.content}
        >
          <View style={styles.headerBlock}>
            <ThemedText style={[styles.title, { color: colors.text }]}>
              Settings
            </ThemedText>
            <ThemedText style={[styles.subtitle, { color: colors.muted }]}>
              Account, appearance, regional format, and backups
            </ThemedText>
          </View>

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
              onPress={openCurrencyEditor}
            />
            <Pressable
              accessibilityRole="button"
              onPress={saveChanges}
              style={({ pressed }) => [
                styles.save,
                { backgroundColor: colors.green },
                pressed && styles.pressedStrong,
              ]}
            >
              <SaveIcon color={colors.onAccent} />
              <ThemedText style={[styles.saveText, { color: colors.onAccent }]}>
                Save Changes
              </ThemedText>
            </Pressable>
          </Section>

          <Section label="APPEARANCE">
            <ThemedText style={[styles.helper, { color: colors.muted }]}>
              Light and dark stay on the sun and moon button in the header.
            </ThemedText>
            <ThemedText style={[styles.blockLabel, { color: colors.text }]}>
              Accent colour
            </ThemedText>
            <View style={styles.colors}>
              {ACCENT_CHOICES.map((color) => {
                const selected = (settings.accent || colors.green) === color;
                return (
                  <Pressable
                    key={color}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    accessibilityLabel={`Accent ${color}`}
                    onPress={() => {
                      setAccentDraft(color);
                      settings.updateSettings({ accent: color });
                    }}
                    style={({ pressed }) => [
                      styles.swatchRing,
                      { borderColor: selected ? colors.text : "transparent" },
                      pressed && styles.pressed,
                    ]}
                  >
                    <View style={[styles.swatch, { backgroundColor: color }]} />
                  </Pressable>
                );
              })}
            </View>
            <TextField
              value={accentDraft}
              onChange={setAccentDraft}
              placeholder="#16a34a"
              autoCapitalize="none"
              maxLength={7}
              accessibilityLabel="Custom accent colour"
            />
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                if (!/^#[0-9a-fA-F]{6}$/.test(accentDraft)) {
                  notify("Enter a colour like #16a34a.", "error");
                  return;
                }
                settings.updateSettings({ accent: accentDraft });
                notify("Accent colour saved.");
              }}
              style={({ pressed }) => [
                styles.save,
                { backgroundColor: colors.accent },
                pressed && styles.pressedStrong,
              ]}
            >
              <ThemedText
                style={[styles.saveText, { color: colors.accentText }]}
              >
                Use this colour
              </ThemedText>
            </Pressable>
          </Section>

          <Section label="DISPLAY">
            <ThemedText style={[styles.helper, { color: colors.muted }]}>
              Hidden amounts use the same mask on the dashboard, reports, and
              wallets.
            </ThemedText>
            <Pressable
              accessibilityRole="button"
              onPress={() =>
                profile.updateProfile({ hideBalances: !profile.hideBalances })
              }
              style={({ pressed }) => [
                styles.save,
                { backgroundColor: colors.bgInner, borderColor: colors.grid, borderWidth: 1 },
                pressed && styles.pressed,
              ]}
            >
              <ThemedText style={[styles.saveText, { color: colors.text }]}>
                {profile.hideBalances ? "Show balances" : "Hide balances"}
              </ThemedText>
            </Pressable>
            <ThemedText style={[styles.blockLabel, { color: colors.text }]}>
              Decimals
            </ThemedText>
            <View style={styles.choiceWrap}>
              {(
                [
                  ["auto", "Automatic"],
                  ["always", "Always 2"],
                  ["never", "Whole numbers"],
                ] as const
              ).map(([id, label]) => (
                <Choice
                  key={id}
                  label={label}
                  selected={settings.decimals === id}
                  onPress={() => settings.updateSettings({ decimals: id })}
                />
              ))}
            </View>
            <Choice
              label={
                settings.groupDigits
                  ? "Grouped numbers (1,234)"
                  : "Plain numbers (1234)"
              }
              selected={settings.groupDigits}
              onPress={() =>
                settings.updateSettings({ groupDigits: !settings.groupDigits })
              }
            />
          </Section>

          <Section label="REGIONAL">
            <ThemedText style={[styles.helper, { color: colors.muted }]}>
              Currency changes how amounts are labelled. Existing amounts are
              not converted.
            </ThemedText>
            <AccountRow
              icon="currency"
              tone={colors.amber}
              label="CURRENCY"
              value={currencyLabel}
              onPress={openCurrencyEditor}
            />
            <ThemedText style={[styles.blockLabel, { color: colors.text }]}>
              Date format
            </ThemedText>
            <View style={styles.choiceWrap}>
              {(
                [
                  ["DMY", "DD/MM/YYYY"],
                  ["MDY", "MM/DD/YYYY"],
                  ["ISO", "YYYY-MM-DD"],
                ] as const
              ).map(([id, label]) => (
                <Choice
                  key={id}
                  label={label}
                  selected={settings.dateFormat === id}
                  onPress={() => settings.updateSettings({ dateFormat: id })}
                />
              ))}
            </View>
          </Section>

          <Section label="WALLETS AND TRANSACTIONS">
            <ThemedText style={[styles.helper, { color: colors.muted }]}>
              The default wallet is used for a new transaction. Older
              transactions keep their wallet.
            </ThemedText>
            {activeWallets.length === 0 ? (
              <ThemedText style={{ color: colors.muted }}>
                Add a wallet before choosing a default.
              </ThemedText>
            ) : (
              <View style={styles.choiceWrap}>
                {activeWallets.map((wallet) => (
                  <Choice
                    key={wallet.id}
                    label={wallet.name}
                    selected={wallet.isDefault}
                    onPress={() => {
                      setDefaultWallet(wallet.id);
                      notify(`${wallet.name} is the default wallet.`);
                    }}
                  />
                ))}
              </View>
            )}
            <ThemedText style={[styles.blockLabel, { color: colors.text }]}>
              Default type
            </ThemedText>
            <View style={styles.choiceWrap}>
              <Choice
                label="Expense"
                selected={profile.defaultTransactionType === "expense"}
                onPress={() =>
                  profile.updateProfile({ defaultTransactionType: "expense" })
                }
              />
              <Choice
                label="Income"
                selected={profile.defaultTransactionType === "income"}
                onPress={() =>
                  profile.updateProfile({ defaultTransactionType: "income" })
                }
              />
            </View>
          </Section>

          <Section label="BACKUPS">
            <ThemedText style={[styles.helper, { color: colors.muted }]}>
              Files stay in Documents/ExpenseTracker/Backups. Android cannot
              open Documents until you allow it once. A new backup is due about
              every 12 hours. That time is an estimate: Android may wait until
              the app is open.
            </ThemedText>
            <Pressable
              accessibilityRole="button"
              onPress={() => void enableAutomatic()}
              style={({ pressed }) => [
                styles.save,
                {
                  backgroundColor: settings.automaticBackup
                    ? colors.accent
                    : colors.bgInner,
                  borderWidth: settings.automaticBackup ? 0 : 1,
                  borderColor: colors.grid,
                },
                pressed && styles.pressed,
              ]}
            >
              <ThemedText
                style={[
                  styles.saveText,
                  {
                    color: settings.automaticBackup
                      ? colors.accentText
                      : colors.text,
                  },
                ]}
              >
                {settings.automaticBackup
                  ? "Automatic backup on"
                  : "Automatic backup off"}
              </ThemedText>
            </Pressable>

            <View
              style={[
                styles.infoCard,
                { backgroundColor: colors.bgCard, borderColor: colors.grid },
              ]}
            >
              <StatusRow
                label="Destination"
                value={
                  settings.backupFolderUri
                    ? "Documents/ExpenseTracker/Backups"
                    : "Not set"
                }
              />
              <View style={[styles.divider, { backgroundColor: colors.grid }]} />
              <StatusRow
                label="Last backup"
                value={
                  settings.lastBackupAt
                    ? backupWhen(settings.lastBackupAt)
                    : "None"
                }
              />
              <View style={[styles.divider, { backgroundColor: colors.grid }]} />
              <StatusRow label="Next backup" value={nextBackupLabel} />
              <View style={[styles.divider, { backgroundColor: colors.grid }]} />
              <StatusRow
                label="Status"
                value={
                  settings.lastBackupError ||
                  (settings.lastBackupAt ? "Saved" : "Not saved yet")
                }
                valueColor={
                  settings.lastBackupError ? colors.red : colors.muted
                }
              />
            </View>

            {!settings.backupFolderUri || settings.lastBackupError ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => void chooseFolder()}
                style={({ pressed }) => [
                  styles.save,
                  { backgroundColor: colors.blue },
                  pressed && styles.pressedStrong,
                ]}
              >
                <ThemedText
                  style={[styles.saveText, { color: colors.onAccent }]}
                >
                  {settings.backupFolderUri
                    ? "Choose folder again"
                    : "Allow Documents folder"}
                </ThemedText>
              </Pressable>
            ) : null}

            <View style={styles.exportRow}>
              <Pressable
                accessibilityRole="button"
                onPress={backupNow}
                style={({ pressed }) => [
                  styles.save,
                  { backgroundColor: colors.green, flex: 1 },
                  pressed && styles.pressedStrong,
                ]}
              >
                <ThemedText
                  style={[styles.saveText, { color: colors.onAccent }]}
                >
                  Back up now
                </ThemedText>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => void startImport()}
                style={({ pressed }) => [
                  styles.save,
                  {
                    backgroundColor: colors.bgInner,
                    borderWidth: 1,
                    borderColor: colors.grid,
                    flex: 1,
                  },
                  pressed && styles.pressed,
                ]}
              >
                <ThemedText style={[styles.saveText, { color: colors.text }]}>
                  Restore backup
                </ThemedText>
              </Pressable>
            </View>
            {backupNote ? (
              <ThemedText style={{ color: colors.red, fontSize: 13 }}>
                {backupNote}
              </ThemedText>
            ) : null}
          </Section>

          <Section label="DATA CONTROL">
            <ThemedText style={[styles.blockLabel, { color: colors.text }]}>
              Export transactions
            </ThemedText>
            <ThemedText style={[styles.helper, { color: colors.muted }]}>
              On this phone, CSV files are saved in Documents/ExpenseTracker and
              manual JSON files are saved in Documents/ExpenseTracker/Backups.
              Automatic backups are separate files and are not replaced by these
              exports.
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

            <ThemedText style={[styles.blockLabel, { color: colors.text }]}>
              Import a JSON backup
            </ThemedText>
            <ThemedText style={[styles.helper, { color: colors.muted }]}>
              Choose an ExpenseTracker backup. You confirm whether it replaces
              your data or adds records that are not already saved. The current
              data is saved in the app documents folder first, and nothing is
              replaced until that file is written.
            </ThemedText>
            <Pressable
              accessibilityRole="button"
              onPress={() => void startImport()}
              style={({ pressed }) => [
                styles.save,
                { backgroundColor: colors.blue },
                pressed && styles.pressedStrong,
              ]}
            >
              <ThemedText style={[styles.saveText, { color: colors.onAccent }]}>
                Import data
              </ThemedText>
            </Pressable>

            {pendingImport ? (
              <View
                style={[
                  styles.importPreview,
                  { backgroundColor: colors.bgCard, borderColor: colors.blue },
                ]}
              >
                <ThemedText style={{ color: colors.text, fontWeight: "700" }}>
                  {pendingImport.transactions.length} transactions,{" "}
                  {pendingImport.wallets.length} wallets,{" "}
                  {pendingImport.budget.goals.length} goals
                  {pendingImport.appVersion
                    ? ` · version ${pendingImport.appVersion}`
                    : ""}
                </ThemedText>
                <View style={styles.exportRow}>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => void applyImport("merge")}
                    style={({ pressed }) => [
                      styles.save,
                      { backgroundColor: colors.green, flex: 1 },
                      pressed && styles.pressedStrong,
                    ]}
                  >
                    <ThemedText
                      style={[styles.saveText, { color: colors.onAccent }]}
                    >
                      Merge
                    </ThemedText>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => void applyImport("replace")}
                    style={({ pressed }) => [
                      styles.save,
                      { backgroundColor: colors.red, flex: 1 },
                      pressed && styles.pressedStrong,
                    ]}
                  >
                    <ThemedText
                      style={[styles.saveText, { color: colors.onAccent }]}
                    >
                      Replace
                    </ThemedText>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => setPendingImport(null)}
                    style={({ pressed }) => [
                      styles.save,
                      {
                        backgroundColor: colors.bgInner,
                        borderWidth: 1,
                        borderColor: colors.grid,
                        flex: 1,
                      },
                      pressed && styles.pressed,
                    ]}
                  >
                    <ThemedText
                      style={[styles.saveText, { color: colors.text }]}
                    >
                      Cancel
                    </ThemedText>
                  </Pressable>
                </View>
              </View>
            ) : null}

            <Pressable
              accessibilityRole="button"
              onPress={() => void restoreRecovery()}
              style={({ pressed }) => [
                styles.save,
                {
                  backgroundColor: colors.bgInner,
                  borderWidth: 1,
                  borderColor: colors.grid,
                },
                pressed && styles.pressed,
              ]}
            >
              <ThemedText style={[styles.saveText, { color: colors.text }]}>
                Restore last backup
              </ThemedText>
            </Pressable>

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
                onPress={() => {
                  setDeleteCode("");
                  setDeleteError("");
                  setDeleteOpen(true);
                }}
                style={({ pressed }) => [
                  styles.delete,
                  { borderColor: colors.red },
                  pressed && styles.pressed,
                ]}
              >
                <TrashIcon color={colors.red} />
                <ThemedText style={{ color: colors.red, fontWeight: "700" }}>
                  Delete Account
                </ThemedText>
              </Pressable>
            </View>
          </Section>

          <ThemedText style={[styles.versionText, { color: colors.muted }]}>
            ExpenseTracker · v{version}
          </ThemedText>
        </ScrollView>

        {/* Delete Account Confirmation Modal */}
        <Modal
          visible={deleteOpen}
          transparent
          statusBarTranslucent
          animationType="fade"
          onRequestClose={() => setDeleteOpen(false)}
        >
          <View
            style={[
              styles.modalBackdrop,
              { backgroundColor: colors.overlay },
            ]}
          >
            <View
              style={[
                styles.modalCard,
                { backgroundColor: colors.bgCard, borderColor: colors.grid },
              ]}
            >
              <ThemedText
                style={[styles.title, { color: colors.text, fontSize: 22 }]}
              >
                Delete account
              </ThemedText>
              <ThemedText
                style={{ color: colors.muted, lineHeight: 20, fontSize: 14 }}
              >
                This deletes the data stored on this phone. The code only
                confirms that you meant to delete it. It is not a login, and
                there is no online account to check. Nothing is deleted if the
                code is wrong.
              </ThemedText>
              <TextField
                value={deleteCode}
                onChange={(value) => {
                  setDeleteCode(value);
                  setDeleteError("");
                }}
                placeholder="Confirmation code"
                keyboard="number"
                error={Boolean(deleteError)}
                accessibilityLabel="Confirmation code"
              />
              {deleteError ? (
                <ThemedText style={{ color: colors.red, fontSize: 13 }}>
                  {deleteError}
                </ThemedText>
              ) : null}
              <Pressable
                accessibilityRole="button"
                onPress={() => void submitDeleteCode()}
                style={({ pressed }) => [
                  styles.delete,
                  { borderColor: colors.red },
                  pressed && styles.pressed,
                ]}
              >
                <ThemedText style={{ color: colors.red, fontWeight: "700" }}>
                  Continue
                </ThemedText>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => setDeleteOpen(false)}
                style={({ pressed }) => [
                  styles.modalCancel,
                  pressed && styles.pressed,
                ]}
              >
                <ThemedText
                  style={{
                    color: colors.muted,
                    textAlign: "center",
                    fontWeight: "600",
                  }}
                >
                  Cancel
                </ThemedText>
              </Pressable>
            </View>
          </View>
        </Modal>
      </SafeAreaView>

      {/* Edit Name Sheet */}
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
          style={({ pressed }) => [
            styles.save,
            { backgroundColor: colors.green },
            pressed && styles.pressedStrong,
          ]}
        >
          <ThemedText style={[styles.saveText, { color: colors.onAccent }]}>
            Done
          </ThemedText>
        </Pressable>
      </FormSheet>

      {/* Edit Email Sheet */}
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
          style={({ pressed }) => [
            styles.save,
            { backgroundColor: colors.green },
            pressed && styles.pressedStrong,
          ]}
        >
          <ThemedText style={[styles.saveText, { color: colors.onAccent }]}>
            Done
          </ThemedText>
        </Pressable>
      </FormSheet>

      {/* Primary Currency Sheet */}
      <FormSheet
        visible={editor === "currency"}
        title="Primary currency"
        onClose={() => setEditor(null)}
      >
        <TextField
          value={currencyQuery}
          onChange={setCurrencyQuery}
          placeholder="Search code or symbol"
          autoCapitalize="none"
          accessibilityLabel="Search currencies"
        />
        {filteredCurrencies.map((item) => (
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
    </View>
  );
}

// --- Memoized Subcomponents ---

const Section = memo(function Section({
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

const StatusRow = memo(function StatusRow({
  label,
  value,
  valueColor,
}: {
  label: string;
  value: string;
  valueColor?: string;
}) {
  const colors = useAppColors();
  return (
    <View style={styles.statusRow}>
      <ThemedText style={[styles.statusLabel, { color: colors.muted }]}>
        {label}
      </ThemedText>
      <ThemedText
        style={[styles.statusValue, { color: valueColor ?? colors.text }]}
        numberOfLines={2}
      >
        {value}
      </ThemedText>
    </View>
  );
});

const AccountRow = memo(function AccountRow({
  icon,
  tone,
  label,
  value,
  onPress,
}: {
  icon: "user" | "mail" | "currency";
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
      <ThemedText style={[styles.chevron, { color: colors.muted }]}>
        ›
      </ThemedText>
    </Pressable>
  );
});

const ExportButton = memo(function ExportButton({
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
});

const Choice = memo(function Choice({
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

function RowIcon({
  name,
  color,
}: {
  name: "user" | "mail" | "currency";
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
        <Path
          d="M12 3v18M16 7.5A3.5 3.5 0 0 0 12.5 6h-1A3.5 3.5 0 0 0 8 9.5 3.5 3.5 0 0 0 11.5 13h1A3.5 3.5 0 0 1 16 16.5 3.5 3.5 0 0 1 12.5 20h-1A3.5 3.5 0 0 1 8 16.5"
          {...stroke}
        />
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
      <Path
        d="M14 3v5h5M8 13h8M8 17h5"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
      />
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
      <Path
        d="M8 4v5h7M8 20v-6h8v6"
        stroke={color}
        strokeWidth={1.8}
        strokeLinejoin="round"
      />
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
  pressed: { opacity: 0.72 },
  pressedStrong: { opacity: 0.85 },
  headerBlock: { gap: 4 },
  title: { fontSize: 28, fontWeight: "800" },
  subtitle: { fontSize: 13, lineHeight: 18 },
  helper: { fontSize: 13, lineHeight: 18 },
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
  choice: {
    minHeight: 48,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    justifyContent: "center",
  },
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
  modalCancel: {
    paddingVertical: 8,
  },
  versionText: {
    fontSize: 12,
    textAlign: "center",
    marginTop: 4,
  },
});
