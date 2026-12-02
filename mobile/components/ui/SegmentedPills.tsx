import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity } from 'react-native';

import { useColors } from '@/hooks/useColors';

interface SegmentedPillsProps<T extends string> {
  options: Array<{ value: T; label: string }>;
  value: T;
  onChange: (value: T) => void;
  variant?: 'default' | 'hero';
}

export function SegmentedPills<T extends string>({
  options,
  value,
  onChange,
  variant = 'default',
}: SegmentedPillsProps<T>) {
  const colors = useColors();
  const isHero = variant === 'hero';

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
      {options.map(opt => {
        const active = opt.value === value;
        return (
          <TouchableOpacity
            key={opt.value}
            onPress={() => onChange(opt.value)}
            style={[
              styles.pill,
              isHero
                ? active
                  ? styles.heroActive
                  : styles.heroInactive
                : {
                    backgroundColor: active ? colors.primary : colors.muted,
                    borderWidth: 1,
                    borderColor: active ? colors.primary : colors.border,
                  },
            ]}
            activeOpacity={0.8}
          >
            <Text
              style={[
                styles.label,
                isHero
                  ? active
                    ? styles.heroActiveText
                    : styles.heroInactiveText
                  : { color: active ? colors.primaryForeground : colors.mutedForeground },
              ]}
            >
              {opt.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 4,
  },
  pill: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 24,
  },
  heroActive: {
    backgroundColor: '#FFFFFF',
  },
  heroInactive: {
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  heroActiveText: {
    color: '#6D28D9',
  },
  heroInactiveText: {
    color: '#FFFFFF',
  },
  label: {
    fontSize: 13,
    fontFamily: 'Inter_600SemiBold',
  },
});
