import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DateRangeFields } from '@/components/DateRangeFields';
import { EmployeeWageRow } from '@/components/EmployeeWageRow';
import { WageReportPreview } from '@/components/WageReportPreview';
import { useFinance } from '@/context/FinanceContext';
import { useSettings } from '@/context/SettingsContext';
import { useToast } from '@/context/ToastContext';
import { useWorkspace } from '@/context/WorkspaceContext';
import { useColors } from '@/hooks/useColors';
import { useTranslation } from '@/hooks/useTranslation';
import {
  buildWageReportData,
  generateWageReportPdf,
  isCustomRangeValid,
  shareWageReportPdf,
  type WageReportPeriod,
  type WageReportScope,
} from '@/services/wageReport';
import { todayIso } from '@/utils/entryHelpers';
import { formatMonthYear, formatWeekRange } from '@/utils/format';

export default function WageReportScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ worker?: string }>();
  const { wages } = useFinance();
  const { workspace } = useWorkspace();
  const { language, isRTL } = useSettings();
  const { showToast } = useToast();
  const { t } = useTranslation();

  const initialWorker = typeof params.worker === 'string' ? params.worker : undefined;

  const [period, setPeriod] = useState<WageReportPeriod>('month');
  const [periodOffset, setPeriodOffset] = useState(0);
  const [fromIso, setFromIso] = useState(() => {
    const d = new Date();
    d.setDate(1);
    return d.toISOString().split('T')[0]!;
  });
  const [toIso, setToIso] = useState(todayIso());
  const [scope, setScope] = useState<WageReportScope>(initialWorker ? 'single' : 'all');
  const [selectedWorker, setSelectedWorker] = useState<string | undefined>(initialWorker);
  const [employeeSearch, setEmployeeSearch] = useState('');
  const [exporting, setExporting] = useState(false);

  const topPad = Platform.OS === 'web' ? insets.top + 67 : insets.top;

  const customValid = period !== 'custom' || isCustomRangeValid(fromIso, toIso);

  const reportData = useMemo(
    () => buildWageReportData({
      period,
      periodOffset: period === 'week' || period === 'month' ? periodOffset : undefined,
      fromIso: period === 'custom' ? fromIso : undefined,
      toIso: period === 'custom' ? toIso : undefined,
      scope,
      selectedWorker: scope === 'single' ? selectedWorker : undefined,
      wages,
      workspaceName: workspace?.name ?? t('workspace.defaultName'),
      lang: language,
      isRTL,
    }),
    [period, periodOffset, fromIso, toIso, scope, selectedWorker, wages, workspace?.name, language, isRTL, t],
  );

  const periodLabel = useMemo(() => {
    if (period === 'all') return t('periods.all');
    if (period === 'month') return formatMonthYear(reportData.range.start, language);
    if (period === 'week') return formatWeekRange(reportData.range.start, reportData.range.end, language);
    return formatWeekRange(reportData.range.start, reportData.range.end, language);
  }, [period, reportData.range, language, t]);

  function periodPillLabel(p: WageReportPeriod): string {
    if (p === 'week') return t('wageReport.periodWeek');
    if (p === 'month') return t('wageReport.periodMonth');
    if (p === 'custom') return t('wageReport.periodCustom');
    return t('periods.all');
  }

  const employeesInPeriod = useMemo(
    () => buildWageReportData({
      period,
      periodOffset: period === 'week' || period === 'month' ? periodOffset : undefined,
      fromIso: period === 'custom' ? fromIso : undefined,
      toIso: period === 'custom' ? toIso : undefined,
      scope: 'all',
      wages,
      workspaceName: workspace?.name ?? t('workspace.defaultName'),
      lang: language,
      isRTL,
    }).employees,
    [period, periodOffset, fromIso, toIso, wages, workspace?.name, language, isRTL, t],
  );

  const filteredEmployees = useMemo(() => {
    const q = employeeSearch.trim().toLowerCase();
    if (!q) return employeesInPeriod;
    return employeesInPeriod.filter(e => e.worker.toLowerCase().includes(q));
  }, [employeesInPeriod, employeeSearch]);

  function changePeriod(delta: number) {
    Haptics.selectionAsync();
    setPeriodOffset(prev => prev + delta);
  }

  function switchPeriod(next: WageReportPeriod) {
    Haptics.selectionAsync();
    setPeriod(next);
    setPeriodOffset(0);
  }

  function switchScope(next: WageReportScope) {
    Haptics.selectionAsync();
    setScope(next);
    if (next === 'all') setSelectedWorker(undefined);
    else if (!selectedWorker && filteredEmployees[0]) setSelectedWorker(filteredEmployees[0].worker);
  }

  function selectEmployee(worker: string) {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setSelectedWorker(worker);
    setScope('single');
  }

  async function handleExport() {
    if (exporting || !customValid) return;
    if (scope === 'single' && !selectedWorker) {
      showToast(t('wageReport.selectEmployee'), 'error');
      return;
    }
    setExporting(true);
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      const uri = await generateWageReportPdf(reportData);
      await shareWageReportPdf(uri, t('wageReport.exportPdf'));
      showToast(t('toasts.reportExported'));
    } catch (err) {
      console.error('Wage report export failed:', err);
      showToast(t('toasts.reportExportFailed'), 'error');
    } finally {
      setExporting(false);
    }
  }

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad + 8, borderBottomColor: colors.border }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
          <Feather name={isRTL ? 'arrow-right' : 'arrow-left'} size={22} color={colors.foreground} />
        </TouchableOpacity>
        <View style={styles.headerText}>
          <Text style={[styles.title, { color: colors.foreground }]}>{t('wageReport.title')}</Text>
          <Text style={[styles.subtitle, { color: colors.mutedForeground }]} numberOfLines={1}>
            {workspace?.name ?? t('workspace.defaultName')}
          </Text>
        </View>
        <View style={styles.backBtn} />
      </View>

      <View style={[styles.periodToggle, { backgroundColor: colors.secondary }]}>
        {(['week', 'month', 'custom', 'all'] as WageReportPeriod[]).map(p => (
          <TouchableOpacity
            key={p}
            onPress={() => switchPeriod(p)}
            style={[styles.periodBtn, period === p && { backgroundColor: colors.card }]}
          >
            <Text style={[styles.periodBtnText, { color: period === p ? colors.primary : colors.mutedForeground }]}>
              {periodPillLabel(p)}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {period === 'custom' ? (
        <View style={styles.customRange}>
          <DateRangeFields
            fromIso={fromIso}
            toIso={toIso}
            onChangeFrom={setFromIso}
            onChangeTo={setToIso}
            invalid={!customValid}
          />
          {!customValid && (
            <Text style={[styles.invalidHint, { color: colors.destructive }]}>{t('wageReport.invalidRange')}</Text>
          )}
        </View>
      ) : period === 'all' ? (
        <View style={[styles.allTimeBar, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Feather name="clock" size={16} color={colors.wages} />
          <Text style={[styles.allTimeText, { color: colors.foreground }]}>{t('periods.all')}</Text>
        </View>
      ) : (
        <View style={[styles.weekPicker, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <TouchableOpacity onPress={() => changePeriod(-1)} style={styles.weekBtn} hitSlop={8}>
            <Feather name={isRTL ? 'chevron-right' : 'chevron-left'} size={22} color={colors.primary} />
            <Text style={[styles.weekBtnText, { color: colors.primary }]}>{t('report.prevWeek')}</Text>
          </TouchableOpacity>
          <Text style={[styles.weekLabel, { color: colors.foreground }]} numberOfLines={2}>
            {periodLabel}
          </Text>
          <TouchableOpacity
            onPress={() => changePeriod(1)}
            style={[styles.weekBtn, periodOffset >= 0 && styles.weekBtnDisabled]}
            disabled={periodOffset >= 0}
            hitSlop={8}
          >
            <Text style={[styles.weekBtnText, { color: periodOffset >= 0 ? colors.mutedForeground : colors.primary }]}>
              {t('report.nextWeek')}
            </Text>
            <Feather
              name={isRTL ? 'chevron-left' : 'chevron-right'}
              size={22}
              color={periodOffset >= 0 ? colors.mutedForeground : colors.primary}
            />
          </TouchableOpacity>
        </View>
      )}

      <View style={[styles.scopeToggle, { backgroundColor: colors.secondary }]}>
        {(['all', 'single'] as WageReportScope[]).map(s => (
          <TouchableOpacity
            key={s}
            onPress={() => switchScope(s)}
            style={[styles.periodBtn, scope === s && { backgroundColor: colors.card }]}
          >
            <Text style={[styles.periodBtnText, { color: scope === s ? colors.primary : colors.mutedForeground }]}>
              {s === 'all' ? t('wageReport.allEmployees') : t('wageReport.oneEmployee')}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {scope === 'single' && (
        <View style={[styles.searchWrap, { backgroundColor: colors.secondary, borderColor: colors.border, marginHorizontal: 16, marginTop: 10 }]}>
          <Feather name="search" size={16} color={colors.mutedForeground} />
          <TextInput
            style={[styles.searchInput, { color: colors.foreground }]}
            placeholder={t('wageReport.searchEmployee')}
            placeholderTextColor={colors.mutedForeground}
            value={employeeSearch}
            onChangeText={setEmployeeSearch}
          />
        </View>
      )}

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 100 }]}
        showsVerticalScrollIndicator={false}
      >
        {scope === 'single' && (
          <View style={styles.employeeList}>
            <Text style={[styles.listTitle, { color: colors.foreground }]}>{t('wageReport.selectEmployee')}</Text>
            {filteredEmployees.length === 0 ? (
              <Text style={[styles.noWorkers, { color: colors.mutedForeground }]}>{t('wageReport.noEmployees')}</Text>
            ) : (
              filteredEmployees.map(emp => (
                <EmployeeWageRow
                  key={emp.worker}
                  worker={emp.worker}
                  total={emp.total}
                  count={emp.count}
                  selected={selectedWorker === emp.worker}
                  onPress={() => selectEmployee(emp.worker)}
                />
              ))
            )}
          </View>
        )}

        {scope === 'all' && reportData.employees.length > 0 && (
          <View style={styles.employeeList}>
            <Text style={[styles.listTitle, { color: colors.foreground }]}>{t('wageReport.tapEmployee')}</Text>
            {reportData.employees.map(emp => (
              <EmployeeWageRow
                key={emp.worker}
                worker={emp.worker}
                total={emp.total}
                count={emp.count}
                onPress={() => selectEmployee(emp.worker)}
              />
            ))}
          </View>
        )}

        <WageReportPreview data={reportData} />
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + 12, backgroundColor: colors.background, borderTopColor: colors.border }]}>
        <TouchableOpacity
          onPress={handleExport}
          disabled={exporting || !customValid || reportData.totals.count === 0}
          style={[
            styles.exportBtn,
            {
              backgroundColor: colors.primary,
              opacity: exporting || !customValid || reportData.totals.count === 0 ? 0.6 : 1,
            },
          ]}
          activeOpacity={0.85}
        >
          {exporting ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <>
              <Feather name="share" size={18} color="#fff" />
              <Text style={styles.exportText}>{t('wageReport.exportPdf')}</Text>
            </>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    gap: 8,
  },
  backBtn: { width: 36, alignItems: 'center', justifyContent: 'center' },
  headerText: { flex: 1, alignItems: 'center' },
  title: { fontSize: 18, fontFamily: 'Inter_700Bold' },
  subtitle: { fontSize: 12, fontFamily: 'Inter_400Regular', marginTop: 2 },
  periodToggle: {
    flexDirection: 'row',
    marginHorizontal: 16,
    marginTop: 12,
    borderRadius: 12,
    padding: 4,
    gap: 4,
  },
  scopeToggle: {
    flexDirection: 'row',
    marginHorizontal: 16,
    marginTop: 10,
    borderRadius: 12,
    padding: 4,
    gap: 4,
  },
  periodBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    alignItems: 'center',
  },
  periodBtnText: { fontSize: 12, fontFamily: 'Inter_600SemiBold' },
  customRange: { marginHorizontal: 16, marginTop: 12, gap: 6 },
  allTimeBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginHorizontal: 16,
    marginTop: 12,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  allTimeText: { fontSize: 14, fontFamily: 'Inter_600SemiBold' },
  invalidHint: { fontSize: 12, fontFamily: 'Inter_500Medium' },
  weekPicker: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 16,
    marginTop: 12,
    padding: 10,
    borderRadius: 14,
    borderWidth: 1,
    gap: 8,
  },
  weekBtn: { flexDirection: 'row', alignItems: 'center', gap: 2, minWidth: 72 },
  weekBtnDisabled: { opacity: 0.5 },
  weekBtnText: { fontSize: 12, fontFamily: 'Inter_600SemiBold' },
  weekLabel: {
    flex: 1,
    textAlign: 'center',
    fontSize: 13,
    fontFamily: 'Inter_600SemiBold',
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 16,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  searchInput: { flex: 1, fontSize: 14, fontFamily: 'Inter_400Regular', padding: 0 },
  noWorkers: { fontSize: 13, fontFamily: 'Inter_400Regular' },
  content: { padding: 16, gap: 16 },
  employeeList: { gap: 10 },
  listTitle: { fontSize: 14, fontFamily: 'Inter_600SemiBold', marginBottom: 2 },
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 16,
    paddingTop: 12,
    borderTopWidth: 1,
  },
  exportBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 14,
    paddingVertical: 14,
  },
  exportText: { color: '#fff', fontSize: 16, fontFamily: 'Inter_600SemiBold' },
});
