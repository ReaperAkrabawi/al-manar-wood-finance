import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Feather } from '@expo/vector-icons';

import { useColors } from '@/hooks/useColors';
import { useSettings } from '@/context/SettingsContext';
import { useTranslation } from '@/hooks/useTranslation';
import { formatCurrency } from '@/utils/format';

interface EmployeeWageRowProps {
  worker: string;
  total: number;
  count: number;
  onPress?: () => void;
  selected?: boolean;
}

export function EmployeeWageRow({ worker, total, count, onPress, selected }: EmployeeWageRowProps) {
  const colors = useColors();
  const { language } = useSettings();
  const { t, lang } = useTranslation();

  const content = (
    <>
      <View style={[styles.avatar, { backgroundColor: colors.wagesLight }]}>
        <Feather name="user" size={18} color={colors.wages} />
      </View>
      <View style={styles.body}>
        <Text style={[styles.name, { color: colors.foreground }]} numberOfLines={1}>{worker}</Text>
        <Text style={[styles.meta, { color: colors.mutedForeground }]}>
          {t('wageReport.paymentCountShort', { count })}
        </Text>
      </View>
      <View style={styles.trailing}>
        <Text style={[styles.amount, { color: colors.wages }]}>{formatCurrency(total, lang)}</Text>
        {onPress && (
          <Feather
            name={selected ? 'check-circle' : language === 'ar' ? 'chevron-left' : 'chevron-right'}
            size={18}
            color={selected ? colors.wages : colors.mutedForeground}
          />
        )}
      </View>
    </>
  );

  if (!onPress) {
    return (
      <View style={[
        styles.row,
        { backgroundColor: colors.card, borderColor: selected ? colors.wages : colors.border },
        selected && { borderWidth: 2 },
      ]}>
        {content}
      </View>
    );
  }

  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.7}
      style={[
        styles.row,
        { backgroundColor: colors.card, borderColor: selected ? colors.wages : colors.border },
        selected && { borderWidth: 2 },
      ]}
    >
      {content}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { flex: 1, gap: 2 },
  name: { fontSize: 15, fontFamily: 'Inter_600SemiBold' },
  meta: { fontSize: 12, fontFamily: 'Inter_400Regular' },
  trailing: { alignItems: 'flex-end', gap: 4 },
  amount: { fontSize: 15, fontFamily: 'Inter_700Bold' },
});
