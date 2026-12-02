import React from 'react';
import { StyleSheet, View, type ViewProps } from 'react-native';

import { spacing } from '@/constants/theme';
import { useColors } from '@/hooks/useColors';

interface CardProps extends ViewProps {
  children: React.ReactNode;
  padded?: boolean;
}

export function Card({ children, style, padded = true, ...rest }: CardProps) {
  const colors = useColors();
  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.card,
          borderColor: colors.border,
          borderRadius: colors.radiusLg,
          padding: padded ? spacing.lg : 0,
        },
        colors.cardShadow,
        style,
      ]}
      {...rest}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    overflow: 'hidden',
    borderWidth: 1,
  },
});
