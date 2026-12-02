import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';

import { useColors } from '@/hooks/useColors';

interface HeroGradientProps {
  children: React.ReactNode;
  style?: ViewStyle;
  paddingTop?: number;
}

export function HeroGradient({ children, style, paddingTop = 0 }: HeroGradientProps) {
  const colors = useColors();

  return (
    <LinearGradient
      colors={[...colors.gradients.hero]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.hero, { paddingTop }, style]}
    >
      {children}
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  hero: {
    paddingHorizontal: 16,
    paddingBottom: 20,
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
  },
});
