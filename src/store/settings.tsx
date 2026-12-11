import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { STORAGE_KEYS } from "@/constants/storage";
import { loadJson, saveJson } from "@/services/storage/persist";
import { isCurrencyCode, type CurrencyCode } from "@/utils/currency";

export type ThemePreference = "light" | "dark";

export type AppSettings = {
  themePreference: ThemePreference;
  currency: CurrencyCode;
  backupFolderUri: string;
  lastBackupOn: string;
  lastBackupError: string;
};

type SettingsValue = AppSettings & {
  ready: boolean;
  updateSettings: (patch: Partial<AppSettings>) => void;
};

const STORAGE_KEY = STORAGE_KEYS.settings;

const DEFAULTS: AppSettings = {
  themePreference: "light",
  currency: "AUD",
  backupFolderUri: "",
  lastBackupOn: "",
  lastBackupError: "",
};

function savedTheme(value: unknown): ThemePreference {
  return value === "dark" ? "dark" : "light";
}

function savedCurrency(value: unknown): CurrencyCode {
  return isCurrencyCode(value) ? value : "AUD";
}

const SettingsContext = createContext<SettingsValue | null>(null);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<AppSettings>(DEFAULTS);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    loadJson<AppSettings>(STORAGE_KEY).then((stored) => {
      if (cancelled) return;
      if (stored) {
        setSettings({
          themePreference: savedTheme(stored.themePreference),
          currency: savedCurrency(stored.currency),
          backupFolderUri: typeof stored.backupFolderUri === "string" ? stored.backupFolderUri : "",
          lastBackupOn: typeof stored.lastBackupOn === "string" ? stored.lastBackupOn : "",
          lastBackupError: typeof stored.lastBackupError === "string" ? stored.lastBackupError : "",
        });
      }
      setReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    saveJson(STORAGE_KEY, settings);
  }, [ready, settings]);

  const value = useMemo<SettingsValue>(
    () => ({
      ...settings,
      ready,
      updateSettings: (patch) =>
        setSettings((current) => ({ ...current, ...patch })),
    }),
    [ready, settings],
  );

  return (
    <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>
  );
}

export function useSettings() {
  const value = useContext(SettingsContext);
  if (!value) {
    throw new Error("useSettings must be used within SettingsProvider");
  }
  return value;
}
