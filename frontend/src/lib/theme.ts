import { createDarkTheme, createLightTheme, type BrandVariants } from "@fluentui/react-components";

const primary = "#C2410C";

function colorToRgb(color: string): [number, number, number] {
  const normalized = color.replace("#", "");
  return [
    Number.parseInt(normalized.slice(0, 2), 16),
    Number.parseInt(normalized.slice(2, 4), 16),
    Number.parseInt(normalized.slice(4, 6), 16),
  ];
}

function blend(hex: string, other: string, weight: number): string {
  const start = colorToRgb(hex);
  const end = colorToRgb(other);
  const rgb = start.map((value, index) => Math.round(value * (1 - weight) + end[index] * weight));
  return `#${rgb.map((value) => value.toString(16).padStart(2, "0")).join("")}`;
}

const keys = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 110, 120, 130, 140, 150, 160] as const;
const brandRamp = Object.fromEntries(
  keys.map((step, index) => {
    const ratio = index / (keys.length - 1);
    return [step, ratio < 0.55
      ? blend(primary, "#FFFFFF", 0.62 - ratio)
      : blend(primary, "#1F2937", (ratio - 0.55) * 0.8)];
  }),
) as BrandVariants;

export const foodieLightTheme = {
  ...createLightTheme(brandRamp),
  colorBrandBackground: primary,
  colorBrandBackgroundHover: "#9A3412",
  colorBrandForeground1: primary,
};

export const foodieDarkTheme = {
  ...createDarkTheme(brandRamp),
  colorBrandBackground: "#EA580C",
  colorBrandBackgroundHover: "#C2410C",
  colorBrandForeground1: "#FDBA74",
};

export function useThemeMode() {
  return { light: foodieLightTheme, dark: foodieDarkTheme };
}
