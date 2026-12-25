import { TextField } from "@/components/budget/shared";
import { ThemedText } from "@/components/common/themed-text";
import { SettingsScreen, settingsStyles as styles } from "@/components/settings/ui";
import { useToast } from "@/components/ui/Toast";
import { useAppColors } from "@/hooks/theme-preference";
import { isPreviewProfileIdentity } from "@/services/storage/legacy-sample";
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
import { type CurrencyCode } from "@/utils/currency";
import { formatDisplayDate, toISODate } from "@/utils/dates";
import Constants from "expo-constants";
import * as Crypto from "expo-crypto";
import { memo, useCallback, useState } from "react";
import { Alert, Modal, Platform, Pressable, View } from "react-native";
import Svg, { Path } from "react-native-svg";

const DELETE_CODE_SHA256 =
  "3922d8ddcfc0c1e25e55989705786197eff65bbcb460590863b23562ac0dc79c";

export default function BackupSettingsScreen() {
  const colors = useAppColors();
  const toast = useToast();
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

  const [pendingImport, setPendingImport] = useState<BackupData | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteCode, setDeleteCode] = useState("");
  const [deleteError, setDeleteError] = useState("");
  const [backupNote, setBackupNote] = useState("");

  const notify = useCallback(
    (text: string, kind: "success" | "error" | "warning" | "info" = "success") => {
      if (kind === "error") toast.error(text);
      else if (kind === "warning") toast.warning(text);
      else if (kind === "info") toast.info(text);
      else toast.success(text);
    },
    [toast],
  );

  const version =
    Constants.expoConfig?.version ?? Constants.nativeAppVersion ?? "1.0.0";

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
    const toastId = toast.pending("Waiting for backup permission.");
    try {
      const uri = await chooseExpenseTrackerFolder();
      if (!uri) {
        toast.dismiss(toastId);
        return;
      }
      settings.updateSettings({ backupFolderUri: uri, lastBackupError: "" });
      toast.success("Documents/ExpenseTracker is ready. Open it in My Files.", {
        id: toastId,
      });
    } catch (error) {
      if (__DEV__) console.warn(error);
      toast.error("Could not use the Documents folder.", { id: toastId });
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
      notify("Choose the Documents folder first.", "warning");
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
          if (__DEV__) console.warn(error);
          notify("Could not save the CSV file.", "error");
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
      notify("Choose the Documents folder first.", "warning");
      return;
    }
    void saveManualBackup(settings.backupFolderUri, backup, filename)
      .then((result) => {
        if (result.status === "exists") {
          notify(
            "That backup name already exists. Try again in a minute.",
            "info",
          );
          return;
        }
        notify("JSON export saved in Documents/ExpenseTracker/Backups.");
      })
      .catch((error: unknown) => {
        if (__DEV__) console.warn(error);
        notify("Could not save the JSON backup.", "error");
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
      const toastId = toast.pending("Waiting for backup permission.");
      try {
        const uri = await chooseExpenseTrackerFolder();
        if (!uri) {
          toast.warning(
            "Android will not open Documents until you allow it once. Automatic backup stays off.",
            { id: toastId },
          );
          return;
        }
        settings.updateSettings({
          automaticBackup: true,
          backupFolderUri: uri,
          lastBackupError: "",
        });
        toast.success("Automatic backup is on.", { id: toastId });
      } catch (error) {
        if (__DEV__) console.warn(error);
        toast.error("Could not use the Documents folder.", { id: toastId });
      }
      return;
    }
    settings.updateSettings({ automaticBackup: true, lastBackupError: "" });
    notify("Automatic backup is on.");
  };

  const backupNow = () => {
    if (!settings.backupFolderUri) {
      notify("Allow the Documents folder once before backing up.", "warning");
      return;
    }
    setBackupNote("");
    const toastId = toast.backup("Backing up your data...");
    void saveAutomaticBackup(
      settings.backupFolderUri,
      currentBackup(),
      stampedBackupName(),
    )
      .then((result) => {
        if (result.status !== "written" && result.status !== "exists") {
          toast.error("Backup failed. Please try again.", { id: toastId });
          return;
        }
        markBackupSaved();
        if (result.status === "exists") {
          toast.info("A backup from this minute is already saved.", { id: toastId });
          return;
        }
        toast.success("Backup completed successfully.", { id: toastId });
      })
      .catch((error: unknown) => {
        const message =
          error instanceof Error ? error.message : "Could not save the backup.";
        settings.updateSettings({ lastBackupError: message });
        setBackupNote(message);
        if (__DEV__) console.warn(error);
        toast.error("Backup failed. Please try again.", { id: toastId });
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
    if (backup.profile && !isPreviewProfileIdentity(backup.profile)) {
      profile.updateProfile(backup.profile);
    }
  };

  const applyImport = async (mode: "replace" | "merge") => {
    const incoming = pendingImport;
    if (!incoming) return;
    const previous = currentBackup();
    const toastId = toast.restore(
      mode === "merge" ? "Importing backup..." : "Restoring backup...",
    );
    try {
      await writeRecoveryBackup(JSON.stringify(previous));
    } catch {
      toast.error(
        "Import stopped because the current data could not be backed up.",
        { id: toastId },
      );
      return;
    }
    const next =
      mode === "merge" ? mergeBackup(previous, incoming).backup : incoming;
    try {
      applyBackup(next, mode === "replace" ? next.settings.currency : null);
    } catch {
      applyBackup(previous, previous.settings.currency);
      toast.error("Restore failed. Please try again.", { id: toastId });
      return;
    }
    setPendingImport(null);
    toast.success(
      mode === "merge"
        ? "Imported records were added. Existing records were kept."
        : "Backup restored successfully.",
      { id: toastId },
    );
  };

  const restoreRecovery = async () => {
    const toastId = toast.restore("Restoring backup...");
    try {
      const text = await readRecoveryBackup();
      if (!text) {
        toast.error("No recovery backup is saved yet.", { id: toastId });
        return;
      }
      const parsed = parseBackup(text);
      if ("error" in parsed) {
        toast.error(parsed.error, { id: toastId });
        return;
      }
      applyBackup(parsed.backup, parsed.backup.settings.currency);
      toast.success("Backup restored successfully.", { id: toastId });
    } catch {
      toast.error("Restore failed. Please try again.", { id: toastId });
    }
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
    <SettingsScreen
      back
      title="Backup and restore"
      subtitle="Automatic backup, export, and restore"
    >
      <ThemedText style={[styles.helper, { color: colors.muted }]}>
        Files stay in Documents/ExpenseTracker/Backups. Android cannot open
        Documents until you allow it once. A new backup is due about every 12
        hours. That time is an estimate: Android may wait until the app is open.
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
            settings.lastBackupAt ? backupWhen(settings.lastBackupAt) : "None"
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
          valueColor={settings.lastBackupError ? colors.red : colors.muted}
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
          <ThemedText style={[styles.saveText, { color: colors.onAccent }]}>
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
          <ThemedText style={[styles.saveText, { color: colors.onAccent }]}>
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

      <ThemedText style={[styles.blockLabel, { color: colors.text }]}>
        Export transactions
      </ThemedText>
      <ThemedText style={[styles.helper, { color: colors.muted }]}>
        On this phone, CSV files are saved in Documents/ExpenseTracker and manual
        JSON files are saved in Documents/ExpenseTracker/Backups. Automatic
        backups are separate files and are not replaced by these exports.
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
        Choose an ExpenseTracker backup. You confirm whether it replaces your
        data or adds records that are not already saved. The current data is
        saved in the app documents folder first, and nothing is replaced until
        that file is written.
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
              <ThemedText style={[styles.saveText, { color: colors.onAccent }]}>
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
              <ThemedText style={[styles.saveText, { color: colors.onAccent }]}>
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
              <ThemedText style={[styles.saveText, { color: colors.text }]}>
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

      <Modal
        visible={deleteOpen}
        transparent
        statusBarTranslucent
        animationType="fade"
        onRequestClose={() => setDeleteOpen(false)}
      >
        <View style={[styles.modalBackdrop, { backgroundColor: colors.overlay }]}>
          <View
            style={[
              styles.modalCard,
              { backgroundColor: colors.bgCard, borderColor: colors.grid },
            ]}
          >
            <ThemedText
              style={{ color: colors.text, fontSize: 22, fontWeight: "800" }}
            >
              Delete account
            </ThemedText>
            <ThemedText
              style={{ color: colors.muted, lineHeight: 20, fontSize: 14 }}
            >
              This deletes the data stored on this phone. The code only confirms
              that you meant to delete it. It is not a login, and there is no
              online account to check. Nothing is deleted if the code is wrong.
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
    </SettingsScreen>
  );
}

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
