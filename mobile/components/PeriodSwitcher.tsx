import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { SegmentedPills } from '@/components/ui/SegmentedPills';
import { useTranslation } from '@/hooks/useTranslation';
import type { Period } from '@/types';

const PERIOD_KEYS: Array<{ key: Period; labelKey: 'periods.week' | 'periods.month' | 'periods.year' | 'periods.all' }> = [
  { key: 'week', labelKey: 'periods.week' },
  { key: 'month', labelKey: 'periods.month' },
  { key: 'year', labelKey: 'periods.year' },
  { key: 'all', labelKey: 'periods.all' },
];

interface PeriodSwitcherProps {
  value: Period;
  onChange: (p: Period) => void;
  variant?: 'default' | 'hero';
}

export function PeriodSwitcher({ value, onChange, variant = 'default' }: PeriodSwitcherProps) {
  const { t } = useTranslation();
  const options = PERIOD_KEYS.map(p => ({ value: p.key, label: t(p.labelKey) }));

  return (
    <View style={styles.wrap}>
      <SegmentedPills options={options} value={value} onChange={onChange} variant={variant} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    marginVertical: 4,
  },
});
