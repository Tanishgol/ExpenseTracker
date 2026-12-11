import { useEffect, useRef } from "react";
import { Platform } from "react-native";

import { useToast } from "@/components/ui/Toast";
import { saveAutomaticBackup } from "@/services/storage/public-backup";
import { useBudget } from "@/store/budget";
import { useSettings } from "@/store/settings";
import { useTransactions } from "@/store/transactions";
import { useWallets } from "@/store/wallets";
import type { BackupData } from "@/utils/backup";
import { localDay } from "@/utils/backup-files";
import Constants from "expo-constants";

export function DailyBackup() {
  const started = useRef(false);
  const { showToast } = useToast();
  const settings = useSettings();
  const { ready: transactionsReady, transactions } = useTransactions();
  const { ready: walletsReady, wallets, transfers } = useWallets();
  const { ready: budgetReady, monthlyBudget, categoryLimits, monthPlans, goals, autocuts } = useBudget();

  useEffect(() => {
    if (started.current || Platform.OS !== "android") return;
    if (!settings.ready || !transactionsReady || !walletsReady || !budgetReady) return;
    if (!settings.backupFolderUri) return;
    started.current = true;
    const day = localDay();
    const backup: BackupData = {
      app: "ExpenseTracker",
      appVersion: Constants.expoConfig?.version ?? Constants.nativeAppVersion ?? "1.0.0",
      exportedAt: new Date().toISOString(),
      transactions,
      wallets,
      transfers,
      budget: { monthlyBudget, categoryLimits, monthPlans, goals, autocuts },
      settings: { currency: settings.currency },
    };
    void saveAutomaticBackup(settings.backupFolderUri, backup, day, false)
      .then(() => {
        settings.updateSettings({ lastBackupOn: day, lastBackupError: "" });
      })
      .catch((error: unknown) => {
        const message = error instanceof Error ? error.message : "Today's backup could not be saved.";
        settings.updateSettings({ lastBackupError: message });
        showToast(message, "error");
      });
  }, [
    autocuts,
    budgetReady,
    categoryLimits,
    goals,
    monthPlans,
    monthlyBudget,
    settings,
    settings.backupFolderUri,
    settings.currency,
    settings.ready,
    showToast,
    transactions,
    transactionsReady,
    transfers,
    wallets,
    walletsReady,
  ]);

  return null;
}
