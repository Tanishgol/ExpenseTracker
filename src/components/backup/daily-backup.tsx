import { useEffect, useRef } from "react";
import { AppState, Platform } from "react-native";

import { useToast } from "@/components/ui/Toast";
import { saveAutomaticBackup } from "@/services/storage/public-backup";
import { useBudget } from "@/store/budget";
import { useProfile } from "@/store/profile";
import { useSettings } from "@/store/settings";
import { useTransactions } from "@/store/transactions";
import { useWallets } from "@/store/wallets";
import { snapshotBackup, type BackupData } from "@/utils/backup";
import { backupDue, localDay, stampedBackupName } from "@/utils/backup-files";
import Constants from "expo-constants";

const RETRY_MS = 15 * 60 * 1000;

export function DailyBackup() {
  const running = useRef(false);
  const lastAttempt = useRef(0);
  const snapshot = useRef<BackupData | null>(null);
  const toastApi = useToast();
  const settings = useSettings();
  const profile = useProfile();
  const { ready: transactionsReady, transactions } = useTransactions();
  const { ready: walletsReady, wallets, transfers } = useWallets();
  const { ready: budgetReady, monthlyBudget, categoryLimits, monthPlans, goals, autocuts } = useBudget();

  const enabled = settings.automaticBackup && Boolean(settings.backupFolderUri);
  const folder = settings.backupFolderUri;
  const lastBackupAt = settings.lastBackupAt;
  const ready = settings.ready && profile.ready && transactionsReady && walletsReady && budgetReady;
  const updateSettings = useRef(settings.updateSettings);
  const toast = useRef(toastApi);

  useEffect(() => {
    snapshot.current = snapshotBackup({
      appVersion: Constants.expoConfig?.version ?? Constants.nativeAppVersion ?? "1.0.0",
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
    updateSettings.current = settings.updateSettings;
    toast.current = toastApi;
  });

  useEffect(() => {
    if (!ready || !enabled || Platform.OS !== "android") return;
    let cancelled = false;

    const run = async () => {
      if (cancelled || running.current || !backupDue(lastBackupAt)) return;
      if (lastAttempt.current && Date.now() - lastAttempt.current < RETRY_MS) return;
      const data = snapshot.current;
      if (!data) return;
      running.current = true;
      lastAttempt.current = Date.now();
      const toastId = toast.current.backup("Backing up your data...");
      try {
        const result = await saveAutomaticBackup(folder, data, stampedBackupName());
        if (cancelled) {
          toast.current.dismiss(toastId);
          return;
        }
        if (result.status !== "written" && result.status !== "exists") {
          toast.current.error("Backup failed. Please try again.", { id: toastId });
          return;
        }
        updateSettings.current({
          lastBackupAt: new Date().toISOString(),
          lastBackupOn: localDay(),
          lastBackupError: "",
        });
        if (result.status === "exists") {
          toast.current.info("A backup from this minute is already saved.", { id: toastId });
        } else {
          toast.current.success("Backup completed successfully.", { id: toastId });
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : "The backup could not be saved.";
        if (!cancelled) {
          updateSettings.current({ lastBackupError: message });
          if (__DEV__) console.warn(error);
          toast.current.error("Backup failed. Please try again.", { id: toastId });
        } else {
          toast.current.dismiss(toastId);
        }
      } finally {
        running.current = false;
      }
    };

    void run();
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        lastAttempt.current = 0;
        void run();
      }
    });
    const timer = setInterval(() => void run(), 60 * 1000);
    return () => {
      cancelled = true;
      subscription.remove();
      clearInterval(timer);
    };
  }, [enabled, folder, lastBackupAt, ready]);

  return null;
}
