import { useAppColors } from "@/hooks/theme-preference";

export function useTheme() {
  const colors = useAppColors();

  return {
    text: colors.text,
    background: colors.bgApp,
    backgroundElement: colors.bgCard,
    backgroundSelected: colors.bgCardHover,
    textSecondary: colors.muted,
  };
}
