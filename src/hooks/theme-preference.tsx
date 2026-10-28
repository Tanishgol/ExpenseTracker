import { createContext, useContext, useMemo, useState } from "react";
import { Appearance, useColorScheme as useSystemColorScheme } from "react-native";

import { AppPalettes, type AppPalette } from "@/constants/theme";

type ColorScheme = "light" | "dark";

type ThemePreferenceValue = {
  scheme: ColorScheme;
  colors: AppPalette;
  setScheme: (scheme: ColorScheme) => void;
  toggleScheme: () => void;
};

const ThemePreferenceContext = createContext<ThemePreferenceValue | null>(null);

export function ThemePreferenceProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const systemScheme = useSystemColorScheme();
  const [override, setOverride] = useState<ColorScheme | null>("dark");
  const scheme: ColorScheme =
    override ?? (systemScheme === "dark" ? "dark" : "light");

  const value = useMemo<ThemePreferenceValue>(
    () => ({
      scheme,
      colors: AppPalettes[scheme],
      setScheme: (next) => {
        setOverride(next);
        Appearance.setColorScheme?.(next);
      },
      toggleScheme: () => {
        const next = scheme === "dark" ? "light" : "dark";
        setOverride(next);
        Appearance.setColorScheme?.(next);
      },
    }),
    [scheme],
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
