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

export type ThemePreference = "light" | "dark";

export type AppSettings = {
  themePreference: ThemePreference;
};

type SettingsValue = AppSettings & {
  ready: boolean;
  updateSettings: (patch: Partial<AppSettings>) => void;
  setThemePreference: (themePreference: ThemePreference) => void;
};

const STORAGE_KEY = STORAGE_KEYS.settings;

const DEFAULTS: AppSettings = {
  themePreference: "light",
};

function savedTheme(value: unknown): ThemePreference {
  return value === "dark" ? "dark" : "light";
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
          ...DEFAULTS,
          ...stored,
          themePreference: savedTheme(stored.themePreference),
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
      setThemePreference: (themePreference) =>
        setSettings((current) => ({ ...current, themePreference })),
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
