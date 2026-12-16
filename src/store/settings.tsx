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
import { isCurrencyCode, setActiveMoneyFormat, type CurrencyCode, type DecimalDisplay } from "@/utils/currency";
import { setActiveDateFormat, type DateFormat } from "@/utils/dates";

export type ThemePreference = "light" | "dark";

export type AppSettings = {
  themePreference: ThemePreference;
  currency: CurrencyCode;
  backupFolderUri: string;
  automaticBackup: boolean;
  lastBackupOn: string;
  lastBackupAt: string;
  lastBackupError: string;
  accent: string;
  dateFormat: DateFormat;
  decimals: DecimalDisplay;
  groupDigits: boolean;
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
  automaticBackup: false,
  lastBackupOn: "",
  lastBackupAt: "",
  lastBackupError: "",
  accent: "",
  dateFormat: "DMY",
  decimals: "auto",
  groupDigits: true,
};

function savedTheme(value: unknown): ThemePreference {
  return value === "dark" ? "dark" : "light";
}

function savedCurrency(value: unknown): CurrencyCode {
  return isCurrencyCode(value) ? value : "AUD";
}

function savedDateFormat(value: unknown): DateFormat {
  return value === "MDY" || value === "ISO" || value === "DMY" ? value : "DMY";
}

function savedDecimals(value: unknown): DecimalDisplay {
  return value === "always" || value === "never" || value === "auto" ? value : "auto";
}

function savedAccent(value: unknown): string {
  return typeof value === "string" && /^#[0-9a-fA-F]{6}$/.test(value) ? value : "";
}

function savedBackupAt(at: unknown, day: unknown): string {
  if (typeof at === "string" && !Number.isNaN(Date.parse(at))) return at;
  if (typeof day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(day)) {
    const [year, month, date] = day.split("-").map(Number);
    return new Date(year, month - 1, date, 23, 59, 0, 0).toISOString();
  }
  return "";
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
          automaticBackup:
            stored.automaticBackup === false
              ? false
              : stored.automaticBackup === true
                ? true
                : Boolean(stored.backupFolderUri),
          lastBackupOn: typeof stored.lastBackupOn === "string" ? stored.lastBackupOn : "",
          lastBackupAt: savedBackupAt(stored.lastBackupAt, stored.lastBackupOn),
          lastBackupError: typeof stored.lastBackupError === "string" ? stored.lastBackupError : "",
          accent: savedAccent(stored.accent),
          dateFormat: savedDateFormat(stored.dateFormat),
          decimals: savedDecimals(stored.decimals),
          groupDigits: stored.groupDigits !== false,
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

  setActiveDateFormat(settings.dateFormat);
  setActiveMoneyFormat({ decimals: settings.decimals, grouping: settings.groupDigits });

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
