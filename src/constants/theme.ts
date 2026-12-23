import "@/global.css";
import { Platform } from "react-native";

/**
 * App theme colors
 */
export const AppColors = {
  bgApp: "#0a0a0a",
  bgCard: "#171717",
  bgCardHover: "#1f1f1f",
  bgInner: "#111111",
  track: "#2a2a2a",
  grid: "#2a2a2a",
  text: "#ffffff",
  muted: "#9ca3af",
  green: "#22c55e",
  blue: "#60a5fa",
  purple: "#8b5cf6",
  red: "#ef4444",
  amber: "#f59e0b",
  orange: "#f97316",
} as const;

export const AppPalettes = {
  dark: {
    ...AppColors,
    onAccent: "#ffffff",
    incomeTint: "rgba(34, 197, 94, 0.12)",
    redTint: "rgba(239, 68, 68, 0.12)",
    overlay: "rgba(0, 0, 0, 0.45)",
  },
  light: {
    bgApp: "#f3f4f6",
    bgCard: "#ffffff",
    bgCardHover: "#eef2f7",
    bgInner: "#f8fafc",
    track: "#e5e7eb",
    grid: "#e5e7eb",
    text: "#111827",
    muted: "#6b7280",
    green: "#16a34a",
    blue: "#2563eb",
    purple: "#7c3aed",
    red: "#dc2626",
    amber: "#d97706",
    orange: "#ea580c",
    onAccent: "#ffffff",
    incomeTint: "rgba(22, 163, 74, 0.12)",
    redTint: "rgba(220, 38, 38, 0.12)",
    overlay: "rgba(15, 23, 42, 0.35)",
  },
} as const;

export type AppPalette = (typeof AppPalettes)[keyof typeof AppPalettes];

/**
 * Border radius values
 */
export const AppRadius = {
  app: 22,
  card: 12,
  pill: 999,
} as const;

/**
 * App spacing
 */
export const AppSpacing = {
  s1: 6,
  s2: 11,
  s3: 12,
  s4: 23,
} as const;

/**
 * Font sizes
 */
export const AppFont = {
  label: 14,
  labelSmall: 12,
  title: 16,
  total: 34,
  stat: 18,
} as const;

/**
 * Platform-specific bottom tab inset
 */
export const BottomTabInset =
  Platform.select({
    ios: 64,
    android: 88,
    web: 80,
  }) ?? 0;

/**
 * Budget progress color:
 * Green -> Amber -> Red as spending approaches the limit.
 */
export function getBudgetColor(percentage: number): string {
  const clamped = Math.min(Math.max(percentage, 0), 100);
  const hue = 120 - clamped * 1.2;

  return `hsl(${hue}, 80%, 50%)`;
}

/**
 * Category-specific colors
 */
const CATEGORY_TONES: Record<string, keyof AppPalette> = {
  Food: "orange",
  Shopping: "green",
  Transportation: "purple",
  Utilities: "amber",
  Entertainment: "purple",
  Housing: "blue",
  Education: "blue",
  "Personal Care": "purple",
  Healthcare: "red",
  Income: "green",
  Salary: "green",
  Freelance: "green",
  Business: "blue",
  Investments: "purple",
  "Rental Income": "amber",
  Gifts: "orange",
  "Other Income": "green",
  Other: "muted",
  Transfer: "blue",
};

export function getCategoryColor(category: string, colors: AppPalette): string {
  const tone = CATEGORY_TONES[category];
  return tone ? String(colors[tone]) : colors.muted;
}

export function colorWithAlpha(color: string, alpha: number): string {
  if (color.startsWith("rgba(")) {
    return color.replace(
      /rgba\(([^)]+)\)/,
      (_, inner: string) =>
        `rgba(${inner.split(",").slice(0, 3).join(",")}, ${alpha})`,
    );
  }
  if (color.startsWith("rgb(")) {
    return color.replace("rgb(", "rgba(").replace(")", `, ${alpha})`);
  }
  if (color.startsWith("hsla(")) {
    return color.replace(
      /hsla\(([^)]+)\)/,
      (_, inner: string) =>
        `hsla(${inner.split(",").slice(0, 3).join(",")}, ${alpha})`,
    );
  }
  if (color.startsWith("hsl(")) {
    return color.replace("hsl(", "hsla(").replace(")", `, ${alpha})`);
  }
  const hex = color.replace("#", "");
  const full =
    hex.length === 3
      ? hex
          .split("")
          .map((char) => char + char)
          .join("")
      : hex;
  const value = Number.parseInt(full, 16);
  if (Number.isNaN(value)) return color;
  return `rgba(${(value >> 16) & 255}, ${(value >> 8) & 255}, ${value & 255}, ${alpha})`;
}
