import { createContext, useContext, useEffect, useMemo } from "react";
import { Appearance } from "react-native";

import { AppPalettes, type AppPalette } from "@/constants/theme";
import { useSettings, type ThemePreference } from "@/store/settings";

type ThemePreferenceValue = {
  scheme: ThemePreference;
  colors: AppPalette;
  accent: string;
  accentText: string;
  setScheme: (scheme: ThemePreference) => void;
};

function accentText(hex: string): string {
  const value = Number.parseInt(hex.slice(1), 16);
  if (!Number.isFinite(value)) return "#ffffff";
  const red = (value >> 16) & 255;
  const green = (value >> 8) & 255;
  const blue = value & 255;
  const luminance = (0.299 * red + 0.587 * green + 0.114 * blue) / 255;
  return luminance > 0.72 ? "#111827" : "#ffffff";
}

const ThemePreferenceContext = createContext<ThemePreferenceValue | null>(null);

export function ThemePreferenceProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { themePreference, accent, updateSettings, ready } = useSettings();
  const scheme: ThemePreference = themePreference === "dark" ? "dark" : "light";
  const palette = AppPalettes[scheme];
  const chosen = /^#[0-9a-fA-F]{6}$/.test(accent) ? accent : palette.green;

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
      colors: palette,
      accent: chosen,
      accentText: accentText(chosen),
      setScheme: (next) => updateSettings({ themePreference: next }),
    }),
    [chosen, palette, scheme, updateSettings],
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

export type AppColors = AppPalette & { accent: string; accentText: string };

export function useAppColors(): AppColors {
  const value = useContext(ThemePreferenceContext);
  const colors = value?.colors ?? AppPalettes.light;
  return {
    ...colors,
    accent: value?.accent ?? colors.green,
    accentText: value?.accentText ?? colors.onAccent,
  };
}
