import { BlurView } from 'expo-blur';
import React from 'react';
import { Platform, StyleSheet, View, type ViewProps } from 'react-native';

import { useSettings } from '@/context/SettingsContext';
import { useColors } from '@/hooks/useColors';

export const HERO_GLASS = {
  background: 'rgba(255,255,255,0.08)',
  border: 'rgba(255,255,255,0.18)',
} as const;

interface GlassCardProps extends ViewProps {
  children: React.ReactNode;
  variant?: 'default' | 'onGradient';
}

export function GlassCard({ children, style, variant = 'default', ...rest }: GlassCardProps) {
  const colors = useColors();
  const { isDark } = useSettings();
  const onGradient = variant === 'onGradient';
  const glassBg = onGradient ? HERO_GLASS.background : colors.glass;
  const glassBorder = onGradient ? HERO_GLASS.border : colors.glassBorder;
  const blurTint = onGradient ? 'dark' : isDark ? 'dark' : 'light';

  if (Platform.OS === 'web') {
    return (
      <View
        style={[
          styles.card,
          { backgroundColor: glassBg, borderColor: glassBorder },
          style,
        ]}
        {...rest}
      >
        {children}
      </View>
    );
  }

  return (
    <View style={[styles.wrap, style]} {...rest}>
      <BlurView intensity={40} tint={blurTint} style={StyleSheet.absoluteFill} />
      <View style={[styles.overlay, { borderColor: glassBorder, backgroundColor: glassBg }]}>
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    borderRadius: 24,
    overflow: 'hidden',
  },
  overlay: {
    padding: 20,
    borderWidth: 1,
    borderRadius: 24,
  },
  card: {
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
  },
});
