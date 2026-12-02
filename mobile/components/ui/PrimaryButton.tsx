import React from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  type TouchableOpacityProps,
} from 'react-native';

import { useColors } from '@/hooks/useColors';

interface PrimaryButtonProps extends TouchableOpacityProps {
  label: string;
  loading?: boolean;
  variant?: 'primary' | 'income' | 'destructive';
}

export function PrimaryButton({
  label,
  loading,
  variant = 'primary',
  style,
  disabled,
  ...rest
}: PrimaryButtonProps) {
  const colors = useColors();
  const bg =
    variant === 'income' ? colors.income
    : variant === 'destructive' ? colors.destructive
    : colors.primary;
  const fg =
    variant === 'destructive' ? colors.destructiveForeground : colors.primaryForeground;

  return (
    <TouchableOpacity
      style={[
        styles.btn,
        { backgroundColor: bg, borderRadius: 999, opacity: disabled || loading ? 0.65 : 1 },
        style,
      ]}
      disabled={disabled || loading}
      activeOpacity={0.8}
      {...rest}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <Text style={[styles.text, { color: fg }]}>{label}</Text>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  btn: {
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  text: {
    fontSize: 15,
    fontFamily: 'Inter_600SemiBold',
  },
});
