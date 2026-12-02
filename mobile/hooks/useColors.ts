import colorTokens from '@/constants/colors';
import { gradients } from '@/constants/gradients';
import { cardShadow, radius as radiusTokens } from '@/constants/theme';
import { useSettings } from '@/context/SettingsContext';
import { deriveTheme, resolveBackground } from '@/utils/theme';

export type ColorTokens = typeof colorTokens.dark & {
  radius: number;
  radiusSm: number;
  radiusMd: number;
  radiusLg: number;
  radiusXl: number;
  cardShadow: ReturnType<typeof cardShadow>;
  gradients: typeof gradients;
  glass: string;
  glassBorder: string;
};

export function useColors(): ColorTokens {
  const { isDark, themePreset, customBackground } = useSettings();
  const base = isDark ? colorTokens.dark : colorTokens.light;
  const bg = resolveBackground(themePreset, customBackground, base.background, isDark);
  const derived = deriveTheme(base, bg, isDark);

  return {
    ...derived,
    radius: colorTokens.radius,
    radiusSm: radiusTokens.sm,
    radiusMd: radiusTokens.md,
    radiusLg: radiusTokens.lg,
    radiusXl: radiusTokens.xl,
    cardShadow: cardShadow(isDark),
    gradients,
    glass: (derived.glass as string) ?? (isDark ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.7)'),
    glassBorder: (derived.glassBorder as string) ?? (isDark ? 'rgba(255,255,255,0.18)' : 'rgba(255,255,255,0.85)'),
  } as ColorTokens;
}
