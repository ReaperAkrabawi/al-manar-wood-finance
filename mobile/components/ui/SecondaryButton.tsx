import React from 'react';
import { StyleSheet, Text, TouchableOpacity, type TouchableOpacityProps } from 'react-native';

import { useColors } from '@/hooks/useColors';

interface SecondaryButtonProps extends TouchableOpacityProps {
  label: string;
  icon?: React.ReactNode;
}

export function SecondaryButton({ label, icon, style, ...rest }: SecondaryButtonProps) {
  const colors = useColors();

  return (
    <TouchableOpacity
      style={[
        styles.btn,
        {
          backgroundColor: colors.secondary,
          borderRadius: colors.radiusMd,
        },
        style,
      ]}
      activeOpacity={0.75}
      {...rest}
    >
      {icon}
      <Text style={[styles.text, { color: colors.foreground }]}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 48,
    paddingHorizontal: 16,
  },
  text: {
    fontSize: 15,
    fontFamily: 'Inter_500Medium',
  },
});
