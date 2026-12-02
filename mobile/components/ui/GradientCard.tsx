import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { StyleSheet, Text, type ViewStyle } from 'react-native';

import type { GradientKey } from '@/constants/gradients';
import { useSettings } from '@/context/SettingsContext';
import { useColors } from '@/hooks/useColors';
import { formatNumber } from '@/utils/format';

interface GradientCardProps {
  label: string;
  amount: number;
  gradientKey: GradientKey;
  fullWidth?: boolean;
  flex?: boolean;
  style?: ViewStyle;
  /** When set, shown instead of `JD {amount}` (e.g. percentages). */
  displayValue?: string;
}

export function GradientCard({
  label,
  amount,
  gradientKey,
  fullWidth,
  flex = true,
  style,
  displayValue,
}: GradientCardProps) {
  const colors = useColors();
  const { language } = useSettings();
  const formatted = formatNumber(amount, language, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const stops = colors.gradients[gradientKey];

  return (
    <LinearGradient
      colors={[...stops]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.card, flex && !fullWidth && styles.flex, fullWidth && styles.fullWidth, style]}
    >
      <Text style={styles.label} numberOfLines={2}>{label}</Text>
      {displayValue != null ? (
        <Text style={styles.amount}>{displayValue}</Text>
      ) : (
        <Text style={styles.amount}>
          <Text style={styles.currency}>JD </Text>
          {formatted}
        </Text>
      )}
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 24,
    padding: 16,
    minWidth: 0,
    minHeight: 88,
    justifyContent: 'space-between',
  },
  flex: {
    flex: 1,
  },
  fullWidth: {
    width: '100%',
  },
  label: {
    fontSize: 13,
    fontFamily: 'Inter_500Medium',
    color: 'rgba(255,255,255,0.82)',
    marginBottom: 8,
  },
  currency: {
    fontSize: 13,
    fontFamily: 'Inter_500Medium',
  },
  amount: {
    fontSize: 22,
    fontFamily: 'Inter_700Bold',
    letterSpacing: -0.5,
    color: '#FFFFFF',
  },
});
