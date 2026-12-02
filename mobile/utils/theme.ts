import type { ThemePreset } from '@/types';
import { contrastRatio, darken, lighten, normalizeHex } from '@/utils/color';

export type BasePalette = Record<string, string>;

export interface ThemePresetDef {
  id: ThemePreset;
  labelKey: string;
  lightBackground: string;
  darkBackground: string;
}

export const THEME_PRESETS: ThemePresetDef[] = [
  { id: 'default', labelKey: 'settings.themePresetDefault', lightBackground: '#F7F7F8', darkBackground: '#09090B' },
  { id: 'slate', labelKey: 'settings.themePresetSlate', lightBackground: '#F1F5F9', darkBackground: '#111827' },
  { id: 'ocean', labelKey: 'settings.themePresetOcean', lightBackground: '#E8F4FC', darkBackground: '#0A1628' },
  { id: 'forest', labelKey: 'settings.themePresetForest', lightBackground: '#ECFDF5', darkBackground: '#0A1410' },
  { id: 'rose', labelKey: 'settings.themePresetRose', lightBackground: '#FFF1F2', darkBackground: '#140A10' },
];

export function resolveBackground(
  preset: ThemePreset | undefined,
  customBackground: string | undefined,
  defaultBackground: string,
  isDark: boolean,
): string {
  if (preset === 'custom' && customBackground) {
    const normalized = normalizeHex(customBackground);
    if (normalized) return normalized;
  }
  const def = THEME_PRESETS.find(p => p.id === preset);
  if (def) return isDark ? def.darkBackground : def.lightBackground;
  return defaultBackground;
}

export function deriveTheme(base: BasePalette, backgroundHex: string, isDark: boolean): BasePalette {
  const bg = normalizeHex(backgroundHex) ?? backgroundHex;

  if (isDark) {
    const card = lighten(bg, 0.08);
    const surface = lighten(bg, 0.06);
    const secondary = lighten(bg, 0.12);
    const muted = lighten(bg, 0.1);
    const border = lighten(bg, 0.18);
    const foreground = '#FFFFFF';
    const mutedForeground = '#A1A1AA';

    return {
      ...base,
      background: bg,
      surface,
      card,
      secondary,
      muted,
      border,
      input: border,
      foreground,
      text: foreground,
      cardForeground: foreground,
      mutedForeground,
      secondaryForeground: foreground,
      primary: base.primary ?? '#8B5CF6',
      primaryForeground: '#FFFFFF',
      tint: base.primary ?? '#8B5CF6',
      accent: base.accent ?? '#A78BFA',
      accentForeground: '#FFFFFF',
      glass: 'rgba(255,255,255,0.08)',
      glassBorder: contrastRatio(bg, '#FFFFFF') > 2 ? 'rgba(255,255,255,0.18)' : 'rgba(255,255,255,0.12)',
    };
  }

  const card = lighten(bg, 0.04);
  const surface = lighten(bg, 0.02);
  const secondary = darken(bg, 0.03);
  const muted = darken(bg, 0.05);
  const border = darken(bg, 0.08);
  const foreground = '#0F172A';
  const mutedForeground = '#64748B';

  return {
    ...base,
    background: bg,
    surface,
    card,
    secondary,
    muted,
    border,
    input: border,
    foreground,
    text: foreground,
    cardForeground: foreground,
    mutedForeground,
    secondaryForeground: foreground,
    primary: base.primary ?? '#8B5CF6',
    primaryForeground: '#FFFFFF',
    tint: base.primary ?? '#8B5CF6',
    accent: base.accent ?? '#A78BFA',
    accentForeground: '#FFFFFF',
    glass: 'rgba(255,255,255,0.7)',
    glassBorder: 'rgba(255,255,255,0.85)',
  };
}
