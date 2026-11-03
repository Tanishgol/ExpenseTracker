import { createContext, useContext, useEffect, useMemo } from "react";
import { Appearance } from "react-native";

import { AppPalettes, type AppPalette } from "@/constants/theme";
import {
  useSettings,
  type ThemePreference,
} from "@/store/settings";

type ColorScheme = ThemePreference;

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
  const scheme: ColorScheme = themePreference === "dark" ? "dark" : "light";

  useEffect(() => {
    if (!ready) return;
    const setNativeScheme = Appearance.setColorScheme as
      | ((scheme: "light" | "dark" | null) => void)
      | undefined;
    setNativeScheme?.(scheme);
  }, [ready, scheme]);

  const value = useMemo<ThemePreferenceValue>(
    () => ({
      scheme,
      preference: scheme,
      colors: AppPalettes[scheme],
      setScheme: (next) => setThemePreference(next),
      setPreference: setThemePreference,
      toggleScheme: () =>
        setThemePreference(scheme === "dark" ? "light" : "dark"),
    }),
    [scheme, setThemePreference],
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
  return value?.scheme ?? "light";
}

export function useAppColors(): AppPalette {
  const value = useContext(ThemePreferenceContext);
  return value?.colors ?? AppPalettes.light;
}
