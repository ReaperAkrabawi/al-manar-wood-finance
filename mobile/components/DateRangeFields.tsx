import React, { useState } from 'react';
import { Platform, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { Feather } from '@expo/vector-icons';

import { useColors } from '@/hooks/useColors';
import { useTranslation } from '@/hooks/useTranslation';
import { parseIsoDate } from '@/utils/dateRange';
import { formatDateShort } from '@/utils/format';
import { todayIso } from '@/utils/entryHelpers';

interface DateRangeFieldsProps {
  fromIso: string;
  toIso: string;
  onChangeFrom: (iso: string) => void;
  onChangeTo: (iso: string) => void;
  invalid?: boolean;
}

type ActiveField = 'from' | 'to' | null;

function isoFromDate(d: Date): string {
  return d.toISOString().split('T')[0]!;
}

export function DateRangeFields({ fromIso, toIso, onChangeFrom, onChangeTo, invalid }: DateRangeFieldsProps) {
  const colors = useColors();
  const { t, lang } = useTranslation();
  const [activeField, setActiveField] = useState<ActiveField>(null);

  function openPicker(field: ActiveField) {
    setActiveField(field);
  }

  function handlePickerChange(field: 'from' | 'to', event: DateTimePickerEvent, date?: Date) {
    if (Platform.OS === 'android') setActiveField(null);
    if (event.type === 'dismissed' || !date) {
      if (Platform.OS === 'ios') setActiveField(null);
      return;
    }
    const iso = isoFromDate(date);
    if (field === 'from') onChangeFrom(iso);
    else onChangeTo(iso);
    if (Platform.OS === 'ios') setActiveField(null);
  }

  function renderField(field: 'from' | 'to', value: string, onChange: (iso: string) => void, label: string) {
    const display = value ? formatDateShort(value, lang) : t('common.datePlaceholder');

    if (Platform.OS === 'web') {
      return (
        <View style={styles.field}>
          <Text style={[styles.label, { color: colors.mutedForeground }]}>{label}</Text>
          <TextInput
            style={[
              styles.input,
              { color: colors.foreground, backgroundColor: colors.secondary, borderColor: invalid ? colors.destructive : colors.border },
            ]}
            value={value}
            onChangeText={onChange}
            placeholder={t('common.datePlaceholder')}
            placeholderTextColor={colors.mutedForeground}
            autoCapitalize="none"
            autoCorrect={false}
          />
        </View>
      );
    }

    return (
      <View style={styles.field}>
        <Text style={[styles.label, { color: colors.mutedForeground }]}>{label}</Text>
        <TouchableOpacity
          onPress={() => openPicker(field)}
          style={[
            styles.inputBtn,
            { backgroundColor: colors.secondary, borderColor: invalid ? colors.destructive : colors.border },
          ]}
          activeOpacity={0.7}
        >
          <Feather name="calendar" size={16} color={colors.primary} />
          <Text style={[styles.inputBtnText, { color: value ? colors.foreground : colors.mutedForeground }]}>
            {display}
          </Text>
        </TouchableOpacity>
        {activeField === field && (
          <DateTimePicker
            value={value ? parseIsoDate(value) : parseIsoDate(todayIso())}
            mode="date"
            display={Platform.OS === 'ios' ? 'spinner' : 'default'}
            onChange={(e, d) => handlePickerChange(field, e, d)}
          />
        )}
      </View>
    );
  }

  return (
    <View style={styles.row}>
      {renderField('from', fromIso, onChangeFrom, t('wageReport.fromDate'))}
      {renderField('to', toIso, onChangeTo, t('wageReport.toDate'))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 10 },
  field: { flex: 1, gap: 6 },
  label: { fontSize: 11, fontFamily: 'Inter_600SemiBold', textTransform: 'uppercase', letterSpacing: 0.3 },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    fontFamily: 'Inter_500Medium',
  },
  inputBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  inputBtnText: { fontSize: 14, fontFamily: 'Inter_500Medium', flex: 1 },
});
