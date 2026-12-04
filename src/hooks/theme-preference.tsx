import { createContext, useContext, useEffect, useMemo } from "react";
import { Appearance } from "react-native";

import { AppPalettes, type AppPalette } from "@/constants/theme";
import { useSettings, type ThemePreference } from "@/store/settings";

type ThemePreferenceValue = {
  scheme: ThemePreference;
  colors: AppPalette;
  setScheme: (scheme: ThemePreference) => void;
};

const ThemePreferenceContext = createContext<ThemePreferenceValue | null>(null);

export function ThemePreferenceProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { themePreference, updateSettings, ready } = useSettings();
  const scheme: ThemePreference = themePreference === "dark" ? "dark" : "light";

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
      colors: AppPalettes[scheme],
      setScheme: (next) => updateSettings({ themePreference: next }),
    }),
    [scheme, updateSettings],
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

export function useAppColors(): AppPalette {
  const value = useContext(ThemePreferenceContext);
  return value?.colors ?? AppPalettes.light;
}
