import { createContext, useContext, useEffect, useMemo } from "react";
import { Appearance, useColorScheme as useSystemColorScheme } from "react-native";

import { AppPalettes, type AppPalette } from "@/constants/theme";
import {
  useSettings,
  type ThemePreference,
} from "@/store/settings";

type ColorScheme = "light" | "dark";

type ThemePreferenceValue = {
  scheme: ColorScheme;
  preference: ThemePreference;
  colors: AppPalette;
  setScheme: (scheme: ColorScheme) => void;
  setPreference: (preference: ThemePreference) => void;
  toggleScheme: () => void;
};

const ThemePreferenceContext = createContext<ThemePreferenceValue | null>(null);

export function ThemePreferenceProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { themePreference, setThemePreference, ready } = useSettings();
  const systemScheme = useSystemColorScheme();
  const scheme: ColorScheme =
    themePreference === "system"
      ? systemScheme === "dark"
        ? "dark"
        : "light"
      : themePreference;

  useEffect(() => {
    if (!ready) return;
    const setNativeScheme = Appearance.setColorScheme as
      | ((scheme: "light" | "dark" | null) => void)
      | undefined;
    setNativeScheme?.(themePreference === "system" ? null : themePreference);
  }, [ready, themePreference]);

  const value = useMemo<ThemePreferenceValue>(
    () => ({
      scheme,
      preference: themePreference,
      colors: AppPalettes[scheme],
      setScheme: (next) => setThemePreference(next),
      setPreference: setThemePreference,
      toggleScheme: () =>
        setThemePreference(scheme === "dark" ? "light" : "dark"),
    }),
    [scheme, setThemePreference, themePreference],
  );

  return (
    <ThemePreferenceContext.Provider value={value}>
      {children}
    </ThemePreferenceContext.Provider>
  );
}

export function useThemePreference() {
  const value = useContext(ThemePreferenceContext);
  if (!value) {
    throw new Error("useThemePreference must be used within ThemePreferenceProvider");
  }
  return value;
}

export function usePreferredColorScheme(): ColorScheme {
  const value = useContext(ThemePreferenceContext);
  const systemScheme = useSystemColorScheme();
  if (value) return value.scheme;
  return systemScheme === "dark" ? "dark" : "light";
}

export function useAppColors(): AppPalette {
  const value = useContext(ThemePreferenceContext);
  const systemScheme = useSystemColorScheme();
  if (value) return value.colors;
  return AppPalettes[systemScheme === "dark" ? "dark" : "light"];
}
