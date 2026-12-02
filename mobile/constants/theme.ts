import { Platform } from 'react-native';

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

export const radius = {
  sm: 12,
  md: 16,
  lg: 20,
  xl: 24,
  full: 999,
} as const;

export const typography = {
  title: { fontSize: 28, fontFamily: 'Inter_700Bold', lineHeight: 34 },
  subtitle: { fontSize: 18, fontFamily: 'Inter_600SemiBold', lineHeight: 24 },
  body: { fontSize: 15, fontFamily: 'Inter_400Regular', lineHeight: 22 },
  bodyMedium: { fontSize: 15, fontFamily: 'Inter_500Medium', lineHeight: 22 },
  caption: { fontSize: 12, fontFamily: 'Inter_400Regular', lineHeight: 16 },
  label: { fontSize: 11, fontFamily: 'Inter_600SemiBold', letterSpacing: 0.8, textTransform: 'uppercase' as const },
} as const;

export function cardShadow(isDark: boolean) {
  if (Platform.OS === 'android') {
    return {
      elevation: isDark ? 4 : 2,
    };
  }
  return {
    shadowColor: isDark ? '#000000' : '#64748B',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: isDark ? 0.28 : 0.06,
    shadowRadius: 20,
  };
}

export function tabBarShadow(isDark: boolean) {
  if (Platform.OS === 'android') {
    return { elevation: 8 };
  }
  return {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: isDark ? 0.3 : 0.06,
    shadowRadius: 8,
  };
}
