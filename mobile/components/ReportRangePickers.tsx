import React, { useMemo, useState } from 'react';
import {
  FlatList,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useColors } from '@/hooks/useColors';
import { useTranslation } from '@/hooks/useTranslation';
import { currentYearMonth, parseIsoDate, parseYearMonth } from '@/utils/dateRange';
import { formatDateShort, formatMonthShort, formatNumber } from '@/utils/format';
import { todayIso } from '@/utils/entryHelpers';
import type { AppLanguage } from '@/types';

export type ReportRangeMode = 'monthly' | 'years' | 'custom';

interface ReportRangePickersProps {
  mode: ReportRangeMode;
  fromYm: string;
  toYm: string | null;
  fromYear: number;
  toYear: number | null;
  fromIso: string;
  toIso: string | null;
  onChangeFromYm: (ym: string) => void;
  onChangeToYm: (ym: string | null) => void;
  onChangeFromYear: (year: number) => void;
  onChangeToYear: (year: number | null) => void;
  onChangeFromIso: (iso: string) => void;
  onChangeToIso: (iso: string | null) => void;
  lang: AppLanguage;
  invalid?: boolean;
}

type PickerTarget = 'from' | 'to';

function formatYmLabel(ym: string, lang: AppLanguage): string {
  const parsed = parseYearMonth(ym);
  if (!parsed) return ym;
  const d = new Date(parsed.year, parsed.month - 1, 1);
  return `${formatMonthShort(d, lang)} ${formatNumber(parsed.year, lang, { maximumFractionDigits: 0 })}`;
}

function buildMonthOptions(): string[] {
  const now = new Date();
  const options: string[] = [];
  for (let offset = -60; offset <= 0; offset++) {
    const d = new Date(now.getFullYear(), now.getMonth() + offset, 1);
    options.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  }
  return options.reverse();
}

function buildYearOptions(): number[] {
  const current = new Date().getFullYear();
  const years: number[] = [];
  for (let y = current; y >= current - 15; y--) years.push(y);
  return years;
}

function isoFromDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function ReportRangePickers({
  mode,
  fromYm,
  toYm,
  fromYear,
  toYear,
  fromIso,
  toIso,
  onChangeFromYm,
  onChangeToYm,
  onChangeFromYear,
  onChangeToYear,
  onChangeFromIso,
  onChangeToIso,
  lang,
  invalid,
}: ReportRangePickersProps) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const [pickerTarget, setPickerTarget] = useState<PickerTarget | null>(null);
  const [dayField, setDayField] = useState<PickerTarget | null>(null);

  const monthOptions = useMemo(() => buildMonthOptions(), []);
  const yearOptions = useMemo(() => buildYearOptions(), []);

  const effectiveToYm = toYm ?? currentYearMonth();
  const effectiveToYear = toYear ?? new Date().getFullYear();
  const effectiveToIso = toIso ?? todayIso();

  function closePicker() {
    setPickerTarget(null);
  }

  function selectMonth(ym: string) {
    if (pickerTarget === 'from') onChangeFromYm(ym);
    else onChangeToYm(ym);
    closePicker();
  }

  function selectYear(year: number) {
    if (pickerTarget === 'from') onChangeFromYear(year);
    else onChangeToYear(year);
    closePicker();
  }

  function clearTo() {
    if (mode === 'monthly') onChangeToYm(null);
    else if (mode === 'years') onChangeToYear(null);
    else onChangeToIso(null);
  }

  function handleDayPickerChange(field: 'from' | 'to', event: DateTimePickerEvent, date?: Date) {
    if (Platform.OS === 'android') setDayField(null);
    if (event.type === 'dismissed' || !date) {
      if (Platform.OS === 'ios') setDayField(null);
      return;
    }
    const iso = isoFromDate(date);
    if (field === 'from') onChangeFromIso(iso);
    else onChangeToIso(iso);
    if (Platform.OS === 'ios') setDayField(null);
  }

  const borderColor = invalid ? colors.destructive : colors.border;

  if (mode === 'custom') {
    return (
      <View style={styles.wrap}>
        <View style={styles.row}>
          <View style={styles.field}>
            <Text style={[styles.label, { color: colors.mutedForeground }]}>{t('stats.reportFrom')}</Text>
            {Platform.OS === 'web' ? (
              <TextInput
                style={[styles.webInput, { color: colors.foreground, backgroundColor: colors.secondary, borderColor }]}
                value={fromIso}
                onChangeText={onChangeFromIso}
                placeholder={t('common.datePlaceholder')}
                placeholderTextColor={colors.mutedForeground}
                autoCapitalize="none"
                autoCorrect={false}
              />
            ) : (
              <>
                <TouchableOpacity
                  onPress={() => setDayField('from')}
                  style={[styles.inputBtn, { backgroundColor: colors.secondary, borderColor }]}
                  activeOpacity={0.7}
                >
                  <Feather name="calendar" size={16} color={colors.primary} />
                  <Text style={[styles.inputText, { color: colors.foreground }]} numberOfLines={1}>
                    {formatDateShort(fromIso, lang)}
                  </Text>
                </TouchableOpacity>
                {dayField === 'from' && (
                  <DateTimePicker
                    value={parseIsoDate(fromIso)}
                    mode="date"
                    display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                    onChange={(e, d) => handleDayPickerChange('from', e, d)}
                  />
                )}
              </>
            )}
          </View>

          <View style={styles.field}>
            <Text style={[styles.label, { color: colors.mutedForeground }]}>{t('stats.reportTo')}</Text>
            {Platform.OS === 'web' ? (
              <TextInput
                style={[styles.webInput, { color: colors.foreground, backgroundColor: colors.secondary, borderColor }]}
                value={toIso ?? ''}
                onChangeText={(v) => onChangeToIso(v.trim() ? v : null)}
                placeholder={`${formatDateShort(effectiveToIso, lang)} (${t('stats.reportToCurrent')})`}
                placeholderTextColor={colors.mutedForeground}
                autoCapitalize="none"
                autoCorrect={false}
              />
            ) : (
              <>
                <TouchableOpacity
                  onPress={() => setDayField('to')}
                  style={[styles.inputBtn, { backgroundColor: colors.secondary, borderColor }]}
                  activeOpacity={0.7}
                >
                  <Feather name="calendar" size={16} color={colors.primary} />
                  <Text style={[styles.inputText, { color: colors.foreground }]} numberOfLines={1}>
                    {toIso
                      ? formatDateShort(toIso, lang)
                      : `${formatDateShort(effectiveToIso, lang)} (${t('stats.reportToCurrent')})`}
                  </Text>
                </TouchableOpacity>
                {dayField === 'to' && (
                  <DateTimePicker
                    value={parseIsoDate(effectiveToIso)}
                    mode="date"
                    display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                    onChange={(e, d) => handleDayPickerChange('to', e, d)}
                  />
                )}
              </>
            )}
            {toIso != null && (
              <TouchableOpacity onPress={clearTo} hitSlop={8} style={styles.clearBtn}>
                <Text style={[styles.clearText, { color: colors.primary }]}>{t('stats.reportUseCurrent')}</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {invalid && (
          <Text style={[styles.invalid, { color: colors.destructive }]}>{t('stats.reportInvalidRange')}</Text>
        )}
      </View>
    );
  }

  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <View style={styles.field}>
          <Text style={[styles.label, { color: colors.mutedForeground }]}>{t('stats.reportFrom')}</Text>
          <TouchableOpacity
            onPress={() => setPickerTarget('from')}
            style={[styles.inputBtn, { backgroundColor: colors.secondary, borderColor }]}
            activeOpacity={0.7}
          >
            <Feather name="calendar" size={16} color={colors.primary} />
            <Text style={[styles.inputText, { color: colors.foreground }]} numberOfLines={1}>
              {mode === 'monthly'
                ? formatYmLabel(fromYm, lang)
                : formatNumber(fromYear, lang, { maximumFractionDigits: 0 })}
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.field}>
          <Text style={[styles.label, { color: colors.mutedForeground }]}>{t('stats.reportTo')}</Text>
          <TouchableOpacity
            onPress={() => setPickerTarget('to')}
            style={[styles.inputBtn, { backgroundColor: colors.secondary, borderColor }]}
            activeOpacity={0.7}
          >
            <Feather name="calendar" size={16} color={colors.primary} />
            <Text style={[styles.inputText, { color: colors.foreground }]} numberOfLines={1}>
              {mode === 'monthly'
                ? (toYm ? formatYmLabel(toYm, lang) : `${formatYmLabel(effectiveToYm, lang)} (${t('stats.reportToCurrent')})`)
                : (toYear != null
                  ? formatNumber(toYear, lang, { maximumFractionDigits: 0 })
                  : `${formatNumber(effectiveToYear, lang, { maximumFractionDigits: 0 })} (${t('stats.reportToCurrent')})`)}
            </Text>
          </TouchableOpacity>
          {(toYm != null || toYear != null) && (
            <TouchableOpacity onPress={clearTo} hitSlop={8} style={styles.clearBtn}>
              <Text style={[styles.clearText, { color: colors.primary }]}>{t('stats.reportUseCurrent')}</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      {invalid && (
        <Text style={[styles.invalid, { color: colors.destructive }]}>{t('stats.reportInvalidRange')}</Text>
      )}

      <Modal visible={pickerTarget != null} transparent animationType="fade" onRequestClose={closePicker}>
        <Pressable style={styles.backdrop} onPress={closePicker}>
          <Pressable
            style={[
              styles.sheet,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
                paddingBottom: insets.bottom + 16,
              },
            ]}
            onPress={(e) => e.stopPropagation()}
          >
            <View style={styles.sheetHeader}>
              <Text style={[styles.sheetTitle, { color: colors.foreground }]}>
                {pickerTarget === 'from' ? t('stats.reportFrom') : t('stats.reportTo')}
              </Text>
              <TouchableOpacity onPress={closePicker} hitSlop={8}>
                <Feather name="x" size={22} color={colors.mutedForeground} />
              </TouchableOpacity>
            </View>

            {mode === 'monthly' ? (
              <FlatList
                data={monthOptions}
                keyExtractor={(ym) => ym}
                style={styles.list}
                renderItem={({ item: ym }) => {
                  const selected = pickerTarget === 'from' ? ym === fromYm : ym === (toYm ?? effectiveToYm);
                  return (
                    <TouchableOpacity
                      onPress={() => selectMonth(ym)}
                      style={[styles.option, selected && { backgroundColor: colors.primary + '18' }]}
                    >
                      <Text style={[styles.optionText, { color: selected ? colors.primary : colors.foreground }]}>
                        {formatYmLabel(ym, lang)}
                      </Text>
                      {selected && <Feather name="check" size={18} color={colors.primary} />}
                    </TouchableOpacity>
                  );
                }}
              />
            ) : (
              <FlatList
                data={yearOptions}
                keyExtractor={(y) => String(y)}
                style={styles.list}
                renderItem={({ item: year }) => {
                  const selected = pickerTarget === 'from' ? year === fromYear : year === effectiveToYear;
                  return (
                    <TouchableOpacity
                      onPress={() => selectYear(year)}
                      style={[styles.option, selected && { backgroundColor: colors.primary + '18' }]}
                    >
                      <Text style={[styles.optionText, { color: selected ? colors.primary : colors.foreground }]}>
                        {formatNumber(year, lang, { maximumFractionDigits: 0 })}
                      </Text>
                      {selected && <Feather name="check" size={18} color={colors.primary} />}
                    </TouchableOpacity>
                  );
                }}
              />
            )}

            {pickerTarget === 'to' && (
              <TouchableOpacity
                onPress={() => {
                  clearTo();
                  closePicker();
                }}
                style={[styles.currentBtn, { borderColor: colors.border }]}
              >
                <Text style={[styles.currentBtnText, { color: colors.primary }]}>{t('stats.reportUseCurrent')}</Text>
              </TouchableOpacity>
            )}
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  row: { flexDirection: 'row', gap: 10 },
  field: { flex: 1, gap: 6 },
  label: { fontSize: 11, fontFamily: 'Inter_600SemiBold', textTransform: 'uppercase', letterSpacing: 0.3 },
  inputBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  inputText: { fontSize: 13, fontFamily: 'Inter_500Medium', flex: 1 },
  webInput: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 13,
    fontFamily: 'Inter_500Medium',
  },
  clearBtn: { alignSelf: 'flex-start' },
  clearText: { fontSize: 12, fontFamily: 'Inter_500Medium' },
  invalid: { fontSize: 12, fontFamily: 'Inter_500Medium' },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '70%',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderWidth: 1,
    paddingTop: 16,
    paddingHorizontal: 16,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  sheetTitle: { fontSize: 17, fontFamily: 'Inter_700Bold' },
  list: { maxHeight: 360 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderRadius: 12,
  },
  optionText: { fontSize: 15, fontFamily: 'Inter_500Medium' },
  currentBtn: {
    marginTop: 8,
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  currentBtnText: { fontSize: 14, fontFamily: 'Inter_600SemiBold' },
});
