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
import {
  chooseExpenseTrackerFolder,
  listBackups,
  readBackupFile,
  saveAutomaticBackup,
  saveCsvExport,
  saveManualBackup,
  type ListedBackup,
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
  transactionsToCsv,
  type BackupData,
} from "@/utils/backup";
import { csvExportName, localDay, manualBackupName } from "@/utils/backup-files";
import { CURRENCIES, type CurrencyCode } from "@/utils/currency";
import { EMAIL_MAX, isValidEmail, NAME_MAX } from "@/utils/validation";
import Constants from "expo-constants";
import * as Crypto from "expo-crypto";
import { useEffect, useState, type ReactNode } from "react";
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

const DELETE_CODE_SHA256 = "3922d8ddcfc0c1e25e55989705786197eff65bbcb460590863b23562ac0dc79c";

export default function SettingScreen() {
  const colors = useAppColors();
  const { showToast } = useToast();
  const profile = useProfile();
  const settings = useSettings();
  const { transactions, clearAll, replaceTransactions } = useTransactions();
  const { wallets, transfers, clearWallets, replaceWallets } = useWallets();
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
  const [applied, setApplied] = useState(false);
  const [nameError, setNameError] = useState("");
  const [emailError, setEmailError] = useState("");
  const [pendingImport, setPendingImport] = useState<BackupData | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteCode, setDeleteCode] = useState("");
  const [deleteError, setDeleteError] = useState("");
  const [backupHistory, setBackupHistory] = useState<ListedBackup[]>([]);
  const [backupNote, setBackupNote] = useState("");

  if (profile.ready && settings.ready && !applied) {
    setName(profile.name.trim());
    setEmail(profile.email.trim());
    setCurrency(settings.currency);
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
  const currentBackup = (): BackupData => ({
    app: "ExpenseTracker",
    appVersion: version,
    exportedAt: new Date().toISOString(),
    transactions,
    wallets,
    transfers,
    budget: { monthlyBudget, categoryLimits, monthPlans, goals, autocuts },
    settings: { currency: settings.currency },
  });

  const shareFile = async (filename: string, contents: string, mimeType: string) => {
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
      (id) => (id ? names.get(id) ?? "" : ""),
      settings.currency,
    );
  };

  const refreshBackups = async () => {
    if (!settings.backupFolderUri) {
      setBackupHistory([]);
      setBackupNote("");
      return;
    }
    try {
      setBackupHistory(await listBackups(settings.backupFolderUri));
      setBackupNote("");
    } catch (error) {
      setBackupNote(error instanceof Error ? error.message : "Could not read the backup folder.");
    }
  };

  useEffect(() => {
    const folder = settings.backupFolderUri;
    if (!folder) return;
    let cancelled = false;
    listBackups(folder).then(
      (files) => {
        if (!cancelled) {
          setBackupHistory(files);
          setBackupNote("");
        }
      },
      (error: unknown) => {
        if (!cancelled) {
          setBackupNote(error instanceof Error ? error.message : "Could not read the backup folder.");
        }
      },
    );
    return () => {
      cancelled = true;
    };
  }, [settings.backupFolderUri, settings.lastBackupOn]);

  const chooseFolder = async () => {
    try {
      const uri = await chooseExpenseTrackerFolder();
      if (!uri) return;
      settings.updateSettings({ backupFolderUri: uri, lastBackupError: "" });
      notify("Documents/ExpenseTracker is ready. Open it in My Files.");
    } catch (error) {
      notify(error instanceof Error ? error.message : "Could not create the folder.", "error");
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
          notify(error instanceof Error ? error.message : "Could not save the CSV file.", "error");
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
          notify("That backup name already exists. Try again in a minute.", "error");
          return;
        }
        notify(`Saved ${filename} in Documents/ExpenseTracker/Backups.`);
        void refreshBackups();
      })
      .catch((error: unknown) => {
        notify(error instanceof Error ? error.message : "Could not save the JSON backup.", "error");
      });
  };

  const backupNow = () => {
    if (!settings.backupFolderUri) {
      notify("Choose the Documents folder first.", "error");
      return;
    }
    const day = localDay();
    const write = (overwrite: boolean) => {
      void saveAutomaticBackup(settings.backupFolderUri, currentBackup(), day, overwrite)
        .then((result) => {
          if (result.status === "exists") {
            Alert.alert(
              "Replace today's backup?",
              `${result.filename} is already in Documents/ExpenseTracker/Backups.`,
              [
                { text: "Keep it", style: "cancel" },
                { text: "Replace", onPress: () => write(true) },
              ],
            );
            return;
          }
          settings.updateSettings({ lastBackupOn: day, lastBackupError: "" });
          notify(`Saved ${result.filename}.`);
          void refreshBackups();
        })
        .catch((error: unknown) => {
          const message = error instanceof Error ? error.message : "Could not save today's backup.";
          settings.updateSettings({ lastBackupError: message });
          notify(message, "error");
        });
    };
    write(false);
  };

  const restoreListed = (item: ListedBackup) => {
    Alert.alert(
      "Restore this backup?",
      "This replaces the records on this phone. A private recovery copy is saved first.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Restore",
          style: "destructive",
          onPress: () => {
            void (async () => {
              try {
                const text = await readBackupFile(item.uri);
                const parsed = parseBackup(text);
                if ("error" in parsed) {
                  notify(parsed.error, "error");
                  return;
                }
                await writeRecoveryBackup(JSON.stringify(currentBackup()));
                applyBackup(parsed.backup, parsed.backup.settings.currency);
                notify(`Restored ${item.name}.`);
              } catch (error) {
                notify(error instanceof Error ? error.message : "Could not restore that backup.", "error");
              }
            })();
          },
        },
      ],
    );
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

  const applyBackup = (backup: BackupData, currency: CurrencyCode | null) => {
    replaceTransactions(backup.transactions);
    replaceWallets(backup.wallets, backup.transfers);
    replaceBudget(backup.budget);
    if (currency) settings.updateSettings({ currency });
  };

  const applyImport = async (mode: "replace" | "merge") => {
    const incoming = pendingImport;
    if (!incoming) return;
    const previous = currentBackup();
    try {
      await writeRecoveryBackup(JSON.stringify(previous));
    } catch {
      notify("Import stopped because the current data could not be backed up.", "error");
      return;
    }
    const next = mode === "merge" ? mergeBackup(previous, incoming).backup : incoming;
    try {
      applyBackup(next, mode === "replace" ? next.settings.currency : null);
    } catch {
      applyBackup(previous, previous.settings.currency);
      notify("Import failed and your previous records were put back.", "error");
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
    settings.updateSettings({ currency });
    notify("Changes saved.");
  };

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
    const digest = await Crypto.digestStringAsync(
      Crypto.CryptoDigestAlgorithm.SHA256,
      deleteCode.trim(),
    );
    if (digest !== DELETE_CODE_SHA256) {
      setDeleteError("That code is not correct. Nothing was deleted.");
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

          <Section label="BACKUPS">
            <ThemedText style={{ color: colors.muted, fontSize: 13, lineHeight: 18 }}>
              Choose the Documents folder once. ExpenseTracker adds Documents/ExpenseTracker/Backups, which you can open in Samsung My Files. The daily file is written the next time you open the app. Android does not keep a backup timer running after the app closes, including when Samsung battery saving stops background work.
            </ThemedText>
            <Pressable
              accessibilityRole="button"
              onPress={() => void chooseFolder()}
              style={[styles.save, { backgroundColor: colors.blue }]}
            >
              <ThemedText style={[styles.saveText, { color: colors.onAccent }]}>
                {settings.backupFolderUri ? "Change Documents folder" : "Choose Documents folder"}
              </ThemedText>
            </Pressable>
            <ThemedText style={{ color: colors.text }}>
              Last successful backup: {settings.lastBackupOn || "None"}
            </ThemedText>
            <ThemedText style={{ color: colors.text }}>
              Next backup:{" "}
              {settings.backupFolderUri
                ? settings.lastBackupOn === localDay()
                  ? "Tomorrow, the next time you open the app."
                  : "The next time you open the app."
                : "Choose the Documents folder first."}
            </ThemedText>
            <ThemedText style={{ color: settings.lastBackupError ? colors.red : colors.muted }}>
              Status: {settings.lastBackupError || (settings.lastBackupOn ? "Saved" : "Not saved yet")}
            </ThemedText>
            <View style={styles.exportRow}>
              <Pressable
                accessibilityRole="button"
                onPress={backupNow}
                style={[styles.save, { backgroundColor: colors.green, flex: 1 }]}
              >
                <ThemedText style={[styles.saveText, { color: colors.onAccent }]}>
                  Backup now
                </ThemedText>
              </Pressable>
            </View>
            {backupNote ? (
              <ThemedText style={{ color: colors.red }}>{backupNote}</ThemedText>
            ) : null}
            {backupHistory.length === 0 ? (
              <ThemedText style={{ color: colors.muted }}>No backup files yet.</ThemedText>
            ) : (
              backupHistory.map((item) => (
                <Pressable
                  key={item.uri}
                  accessibilityRole="button"
                  accessibilityLabel={`Restore ${item.name}`}
                  onPress={() => restoreListed(item)}
                  style={[styles.save, { backgroundColor: colors.bgInner }]}
                >
                  <ThemedText style={{ color: colors.text, fontWeight: "700" }}>{item.name}</ThemedText>
                  <ThemedText style={{ color: colors.muted }}>
                    {item.automatic ? "Daily" : "Manual"} · {formatBytes(item.size)}
                  </ThemedText>
                </Pressable>
              ))
            )}
          </Section>

          <Section label="DATA CONTROL">
            <ThemedText style={[styles.blockLabel, { color: colors.text }]}>
              Export transactions
            </ThemedText>
            <ThemedText style={{ color: colors.muted, fontSize: 13, lineHeight: 18 }}>
              On this phone, CSV files are saved in Documents/ExpenseTracker and manual JSON files are saved in Documents/ExpenseTracker/Backups. Daily backups are not replaced by these exports.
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
            <ThemedText style={{ color: colors.muted, fontSize: 13, lineHeight: 18 }}>
              Choose an ExpenseTracker backup. You confirm whether it replaces your data or adds records that are not already saved. The current data is saved in the app documents folder first, and nothing is replaced until that file is written.
            </ThemedText>
            <Pressable
              accessibilityRole="button"
              onPress={() => void startImport()}
              style={[styles.save, { backgroundColor: colors.blue }]}
            >
              <ThemedText style={[styles.saveText, { color: colors.onAccent }]}>
                Import data
              </ThemedText>
            </Pressable>
            {pendingImport ? (
              <View style={{ gap: 8 }}>
                <ThemedText style={{ color: colors.text, fontWeight: "700" }}>
                  {pendingImport.transactions.length} transactions, {pendingImport.wallets.length} wallets, {pendingImport.budget.goals.length} goals
                  {pendingImport.appVersion ? ` · version ${pendingImport.appVersion}` : ""}
                </ThemedText>
                <View style={styles.exportRow}>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => void applyImport("merge")}
                    style={[styles.save, { backgroundColor: colors.green, flex: 1 }]}
                  >
                    <ThemedText style={[styles.saveText, { color: colors.onAccent }]}>Merge</ThemedText>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => void applyImport("replace")}
                    style={[styles.save, { backgroundColor: colors.red, flex: 1 }]}
                  >
                    <ThemedText style={[styles.saveText, { color: colors.onAccent }]}>Replace</ThemedText>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => setPendingImport(null)}
                    style={[styles.save, { backgroundColor: colors.bgInner, flex: 1 }]}
                  >
                    <ThemedText style={[styles.saveText, { color: colors.text }]}>Cancel</ThemedText>
                  </Pressable>
                </View>
              </View>
            ) : null}
            <Pressable
              accessibilityRole="button"
              onPress={() => void restoreRecovery()}
              style={[styles.save, { backgroundColor: colors.bgInner }]}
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
        <Modal visible={deleteOpen} transparent animationType="fade" onRequestClose={() => setDeleteOpen(false)}>
          <View style={[styles.page, { backgroundColor: colors.overlay, justifyContent: "center", padding: 20 }]}>
            <View style={{ backgroundColor: colors.bgCard, borderRadius: 16, padding: 16, gap: 12 }}>
              <ThemedText style={[styles.title, { color: colors.text, fontSize: 22 }]}>
                Delete account
              </ThemedText>
              <ThemedText style={{ color: colors.muted, lineHeight: 20 }}>
                This deletes the data stored on this phone. The code only confirms that you meant to delete it. It is not a login, and there is no online account to check. Nothing is deleted if the code is wrong.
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
                <ThemedText style={{ color: colors.red }}>{deleteError}</ThemedText>
              ) : null}
              <Pressable
                accessibilityRole="button"
                onPress={() => void submitDeleteCode()}
                style={[styles.delete, { borderColor: colors.red }]}
              >
                <ThemedText style={{ color: colors.red, fontWeight: "700" }}>Continue</ThemedText>
              </Pressable>
              <Pressable accessibilityRole="button" onPress={() => setDeleteOpen(false)}>
                <ThemedText style={{ color: colors.muted, textAlign: "center" }}>Cancel</ThemedText>
              </Pressable>
            </View>
          </View>
        </Modal>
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

    </View>
  );
}

function formatBytes(size: number) {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${Math.round(size / 102.4) / 10} KB`;
  return `${Math.round(size / (1024 * 102.4)) / 10} MB`;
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
        <Path d="M12 3v18M16 7.5A3.5 3.5 0 0 0 12.5 6h-1A3.5 3.5 0 0 0 8 9.5 3.5 3.5 0 0 0 11.5 13h1A3.5 3.5 0 0 1 16 16.5 3.5 3.5 0 0 1 12.5 20h-1A3.5 3.5 0 0 1 8 16.5" {...stroke} />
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
