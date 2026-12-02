import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';

import { BarChart, MonthlyBarChart } from '@/components/BarChart';
import { EntryCard } from '@/components/EntryCard';
import { PhotoModal } from '@/components/PhotoModal';
import { ItemReportPreview } from '@/components/ItemReportPreview';
import { ReportRangePickers, type ReportRangeMode } from '@/components/ReportRangePickers';
import { WeeklyReportPreview } from '@/components/WeeklyReportPreview';
import { Card } from '@/components/ui/Card';
import { GradientCard } from '@/components/ui/GradientCard';
import { HeroGradient } from '@/components/ui/HeroGradient';
import { SegmentedPills } from '@/components/ui/SegmentedPills';
import { useFinance } from '@/context/FinanceContext';
import { useLists } from '@/context/ListsContext';
import { useSettings } from '@/context/SettingsContext';
import { useToast } from '@/context/ToastContext';
import { useWorkspace } from '@/context/WorkspaceContext';
import { useColors } from '@/hooks/useColors';
import { useTranslation } from '@/hooks/useTranslation';
import {
  buildItemReportData,
  generateItemReportPdf,
  shareItemReportPdf,
  type ItemReportKind,
} from '@/services/itemReport';
import {
  buildDateRangeReportData,
  generateWeeklyReportPdf,
  shareWeeklyReportPdf,
} from '@/services/weeklyReport';
import type { PurchaseCategory } from '@/types';
import {
  getCustomDaySpanRange,
  getMonthSpanRange,
  getYearSpanRange,
  parseYearMonth,
} from '@/utils/dateRange';
import { formatDateShort, formatMonthShort, formatNumber } from '@/utils/format';

type StatsTab = 'overview' | 'history' | 'reports';
type ReportKind = 'full' | 'byItem';

function formatYmLabel(ym: string, lang: 'en' | 'ar'): string {
  const parsed = parseYearMonth(ym);
  if (!parsed) return ym;
  const d = new Date(parsed.year, parsed.month - 1, 1);
  return `${formatMonthShort(d, lang)} ${formatNumber(parsed.year, lang, { maximumFractionDigits: 0 })}`;
}

export default function StatsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { language, isRTL } = useSettings();
  const { workspace } = useWorkspace();
  const {
    allTimeIncome, allTimePurchases, allTimeWages, allTimeWithdrawals, allTimeNet,
    getMonthlyTrend, getPurchasesByCategory, getWagesByWorker,
    income, purchases, wages, withdrawals, deletePurchase,
  } = useFinance();
  const { showToast } = useToast();
  const { purchaseLists, wageLists } = useLists();
  const { t, categoryLabel } = useTranslation();
  const [activeTab, setActiveTab] = useState<StatsTab>('overview');
  const [photoModal, setPhotoModal] = useState<string | null>(null);

  const [reportKind, setReportKind] = useState<ReportKind>('full');
  const [itemKind, setItemKind] = useState<ItemReportKind>('purchases');
  const [selectedItemNames, setSelectedItemNames] = useState<string[]>([]);
  const [reportMode, setReportMode] = useState<ReportRangeMode>('monthly');
  const [fromYm, setFromYm] = useState(() => `${new Date().getFullYear()}-01`);
  const [toYm, setToYm] = useState<string | null>(null);
  const [fromYear, setFromYear] = useState(() => new Date().getFullYear());
  const [toYear, setToYear] = useState<number | null>(null);
  const [fromIso, setFromIso] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
  });
  const [toIso, setToIso] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [showReport, setShowReport] = useState(false);

  const itemList = itemKind === 'purchases' ? purchaseLists : wageLists;
  const itemListNames = useMemo(() => itemList.map(i => i.name), [itemList]);

  const topPad = Platform.OS === 'web' ? insets.top + 67 : insets.top;
  const monthly = useMemo(() => getMonthlyTrend(), [getMonthlyTrend]);
  const catBreakdown = useMemo(() => getPurchasesByCategory(), [getPurchasesByCategory]);
  const workerWages = useMemo(() => getWagesByWorker(), [getWagesByWorker]);

  const fmt = (n: number) => formatNumber(n, language, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const profitValue = allTimeIncome - allTimePurchases - allTimeWages;
  const profitRatio = allTimeIncome > 0 ? (profitValue / allTimeIncome) * 100 : null;

  const catBarData = catBreakdown.map(c => ({
    label: categoryLabel(c.category as PurchaseCategory),
    value: c.total,
    color: colors.purchases,
  }));

  const sortedPurchases = useMemo(() =>
    [...purchases].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()),
    [purchases]
  );

  const totalPurchasesHistory = sortedPurchases.reduce((s, p) => s + p.amount, 0);

  const monthSpan = useMemo(() => getMonthSpanRange(fromYm, toYm), [fromYm, toYm]);
  const yearSpan = useMemo(() => getYearSpanRange(fromYear, toYear), [fromYear, toYear]);
  const daySpan = useMemo(() => getCustomDaySpanRange(fromIso, toIso), [fromIso, toIso]);
  const rangeValid = reportMode === 'monthly'
    ? monthSpan.valid
    : reportMode === 'years'
      ? yearSpan.valid
      : daySpan.valid;

  const periodDisplay = useMemo(() => {
    if (reportMode === 'monthly') {
      const toLabel = formatYmLabel(monthSpan.effectiveToYm, language);
      const fromLabel = formatYmLabel(fromYm, language);
      return fromYm === monthSpan.effectiveToYm ? fromLabel : `${fromLabel} – ${toLabel}`;
    }
    if (reportMode === 'years') {
      const to = yearSpan.effectiveToYear;
      if (fromYear === to) return formatNumber(fromYear, language, { maximumFractionDigits: 0 });
      return `${formatNumber(fromYear, language, { maximumFractionDigits: 0 })} – ${formatNumber(to, language, { maximumFractionDigits: 0 })}`;
    }
    const fromLabel = formatDateShort(fromIso, language);
    const toLabel = formatDateShort(daySpan.effectiveToIso, language);
    return fromIso === daySpan.effectiveToIso ? fromLabel : `${fromLabel} – ${toLabel}`;
  }, [
    reportMode, fromYm, monthSpan.effectiveToYm, fromYear, yearSpan.effectiveToYear,
    fromIso, daySpan.effectiveToIso, language,
  ]);

  const reportRange = useMemo(() => {
    if (reportMode === 'monthly') return { start: monthSpan.start, end: monthSpan.end };
    if (reportMode === 'years') return { start: yearSpan.start, end: yearSpan.end };
    return { start: daySpan.start, end: daySpan.end };
  }, [reportMode, monthSpan, yearSpan, daySpan]);

  const reportData = useMemo(() => {
    const mode = reportMode === 'monthly'
      ? 'monthSpan' as const
      : reportMode === 'years'
        ? 'yearSpan' as const
        : 'customSpan' as const;
    return buildDateRangeReportData(
      reportRange,
      {
        income,
        purchases,
        wages,
        withdrawals,
        workspaceName: workspace?.name ?? t('workspace.defaultName'),
        lang: language,
        isRTL,
      },
      { mode, periodDisplay },
    );
  }, [
    reportMode, reportRange, income, purchases, wages, withdrawals,
    workspace?.name, language, isRTL, periodDisplay, t,
  ]);

  const itemReportData = useMemo(() => buildItemReportData({
    kind: itemKind,
    selectedNames: selectedItemNames,
    listNames: itemListNames,
    range: reportRange,
    periodDisplay,
    purchases,
    wages,
    workspaceName: workspace?.name ?? t('workspace.defaultName'),
    lang: language,
    isRTL,
  }), [
    itemKind, selectedItemNames, itemListNames, reportRange, periodDisplay,
    purchases, wages, workspace?.name, language, isRTL, t,
  ]);

  function toggleItemName(name: string) {
    setSelectedItemNames(prev =>
      prev.includes(name) ? prev.filter(n => n !== name) : [...prev, name],
    );
    setShowReport(false);
  }

  async function handleExport() {
    if (exporting || !rangeValid) return;
    if (reportKind === 'byItem' && itemListNames.length === 0) {
      showToast(t('stats.reportNoListItems'), 'error');
      return;
    }
    setExporting(true);
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      if (reportKind === 'byItem') {
        const uri = await generateItemReportPdf(itemReportData);
        await shareItemReportPdf(uri);
      } else {
        const uri = await generateWeeklyReportPdf(reportData);
        await shareWeeklyReportPdf(uri);
      }
      showToast(t('toasts.reportExported'));
    } catch (err) {
      console.error('Stats report export failed:', err);
      showToast(t('toasts.reportExportFailed'), 'error');
    } finally {
      setExporting(false);
    }
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <HeroGradient paddingTop={topPad + 8}>
        <Text style={styles.heroTitle}>{t('stats.title')}</Text>
        <SegmentedPills
          options={[
            { value: 'overview' as StatsTab, label: t('stats.overview') },
            { value: 'history' as StatsTab, label: t('stats.purchasesHistory') },
            { value: 'reports' as StatsTab, label: t('stats.reports') },
          ]}
          value={activeTab}
          onChange={setActiveTab}
          variant="hero"
        />
      </HeroGradient>

      {activeTab === 'overview' ? (
        <ScrollView
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + (Platform.OS === 'web' ? 120 : 100) }]}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.cardsRow}>
            <GradientCard label={t('stats.totalIncome')} amount={allTimeIncome} gradientKey="income" />
            <GradientCard label={t('stats.totalPurchases')} amount={allTimePurchases} gradientKey="purchases" />
          </View>
          <View style={styles.cardsRow}>
            <GradientCard label={t('stats.totalWages')} amount={allTimeWages} gradientKey="wages" />
            <GradientCard label={t('stats.totalWithdrawals')} amount={allTimeWithdrawals} gradientKey="withdrawals" />
          </View>
          <GradientCard
            label={t('home.netBalance')}
            amount={Math.abs(allTimeNet)}
            gradientKey={allTimeNet >= 0 ? 'netPositive' : 'netNegative'}
            fullWidth
            flex={false}
          />
          <View style={styles.cardsRow}>
            <GradientCard
              label={t('stats.profitValue')}
              amount={Math.abs(profitValue)}
              displayValue={`${profitValue < 0 ? '-' : ''}JD ${fmt(Math.abs(profitValue))}`}
              gradientKey={profitValue >= 0 ? 'netPositive' : 'netNegative'}
            />
            <GradientCard
              label={t('stats.profitRatio')}
              amount={0}
              displayValue={
                profitRatio == null
                  ? '—'
                  : `${formatNumber(profitRatio, language, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`
              }
              gradientKey="income"
            />
          </View>

          <Card style={styles.formulaCard}>
            <Text style={[styles.formulaTitle, { color: colors.mutedForeground }]}>{t('stats.netBalanceFormula')}</Text>
            <View style={styles.formulaRow}>
              <FormulaItem label={t('common.income')} value={allTimeIncome} color={colors.income} sign="+" fmt={fmt} />
              <Text style={[styles.formulaOp, { color: colors.mutedForeground }]}>−</Text>
              <FormulaItem label={t('common.purchases')} value={allTimePurchases} color={colors.purchases} fmt={fmt} />
              <Text style={[styles.formulaOp, { color: colors.mutedForeground }]}>−</Text>
              <FormulaItem label={t('common.wages')} value={allTimeWages} color={colors.wages} fmt={fmt} />
              <Text style={[styles.formulaOp, { color: colors.mutedForeground }]}>−</Text>
              <FormulaItem label={t('common.withdrawals')} value={allTimeWithdrawals} color={colors.withdrawals} fmt={fmt} />
            </View>
          </Card>

          <Card style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, { color: colors.foreground }]}>{t('stats.monthlyTrend')}</Text>
              <View style={styles.legend}>
                <View style={styles.legendItem}>
                  <View style={[styles.legendDot, { backgroundColor: colors.income }]} />
                  <Text style={[styles.legendLabel, { color: colors.mutedForeground }]}>{t('common.income')}</Text>
                </View>
                <View style={styles.legendItem}>
                  <View style={[styles.legendDot, { backgroundColor: colors.purchases }]} />
                  <Text style={[styles.legendLabel, { color: colors.mutedForeground }]}>{t('common.expenses')}</Text>
                </View>
              </View>
            </View>
            <MonthlyBarChart data={monthly} />
          </Card>

          {catBarData.length > 0 && (
            <Card style={styles.section}>
              <Text style={[styles.sectionTitle, { color: colors.foreground }]}>{t('stats.purchasesByCategory')}</Text>
              <BarChart data={catBarData} />
            </Card>
          )}

          {workerWages.length > 0 && (
            <Card style={styles.section}>
              <Text style={[styles.sectionTitle, { color: colors.foreground }]}>{t('stats.wagesByWorker')}</Text>
              <BarChart data={workerWages.map(w => ({ label: w.worker, value: w.total, color: colors.wages }))} />
              <TouchableOpacity
                onPress={() => router.push('/wage-report')}
                style={[styles.reportBtn, { backgroundColor: colors.wages, marginTop: 14 }]}
                activeOpacity={0.85}
              >
                <Feather name="users" size={18} color="#fff" />
                <Text style={[styles.reportBtnText, { color: '#fff' }]}>{t('stats.wageReports')}</Text>
                <Feather name={language === 'ar' ? 'chevron-left' : 'chevron-right'} size={18} color="#fff" />
              </TouchableOpacity>
            </Card>
          )}
        </ScrollView>
      ) : activeTab === 'history' ? (
        <View style={{ flex: 1 }}>
          <Card style={styles.historyHeader}>
            <Text style={[styles.histCount, { color: colors.mutedForeground }]}>{t('stats.purchasesCount', { count: sortedPurchases.length })}</Text>
            <Text style={[styles.histTotal, { color: colors.purchases }]}>JD {fmt(totalPurchasesHistory)}</Text>
          </Card>
          <FlatList
            data={sortedPurchases}
            keyExtractor={p => p.id}
            scrollEnabled={!!sortedPurchases.length}
            contentContainerStyle={[
              styles.histList,
              { paddingBottom: insets.bottom + (Platform.OS === 'web' ? 120 : 100) },
              !sortedPurchases.length && styles.emptyList,
            ]}
            ListEmptyComponent={
              <View style={styles.empty}>
                <Feather name="shopping-bag" size={40} color={colors.border} />
                <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>{t('stats.noPurchases')}</Text>
              </View>
            }
            renderItem={({ item: p }) => (
              <EntryCard
                type="purchase"
                title={p.name}
                subtitle={p.supplier}
                amount={p.amount}
                date={p.date}
                photo={p.photo}
                badge={categoryLabel(p.category)}
                onEdit={() => router.push({ pathname: '/add-purchase', params: { id: p.id } })}
                onDuplicate={() => router.push({ pathname: '/add-purchase', params: { duplicateFrom: p.id } })}
                onDelete={() => { deletePurchase(p.id); showToast(t('toasts.purchaseDeleted')); }}
                onPhotoPress={() => p.photo && setPhotoModal(p.photo)}
              />
            )}
          />
          {photoModal && <PhotoModal visible photo={photoModal} onClose={() => setPhotoModal(null)} />}
        </View>
      ) : (
        <View style={{ flex: 1 }}>
          <ScrollView
            contentContainerStyle={[styles.reportContent, { paddingBottom: insets.bottom + (Platform.OS === 'web' ? 120 : 100) }]}
            showsVerticalScrollIndicator={false}
          >
            <SegmentedPills
              options={[
                { value: 'full' as ReportKind, label: t('stats.reportKindFull') },
                { value: 'byItem' as ReportKind, label: t('stats.reportByItem') },
              ]}
              value={reportKind}
              onChange={(kind) => {
                setReportKind(kind);
                setShowReport(false);
              }}
            />

            {reportKind === 'byItem' && (
              <>
                <SegmentedPills
                  options={[
                    { value: 'purchases' as ItemReportKind, label: t('common.purchases') },
                    { value: 'wages' as ItemReportKind, label: t('common.wages') },
                  ]}
                  value={itemKind}
                  onChange={(kind) => {
                    setItemKind(kind);
                    setSelectedItemNames([]);
                    setShowReport(false);
                  }}
                />
                <Card style={styles.itemFilterCard}>
                  <Text style={[styles.itemFilterTitle, { color: colors.foreground }]}>
                    {t('stats.reportSelectItems')}
                  </Text>
                  <Text style={[styles.itemFilterHint, { color: colors.mutedForeground }]}>
                    {t('stats.reportAllItemsHint')}
                  </Text>
                  {itemList.length === 0 ? (
                    <Text style={[styles.itemFilterHint, { color: colors.destructive }]}>
                      {t('stats.reportNoListItems')}
                    </Text>
                  ) : (
                    <View style={styles.itemChips}>
                      {itemList.map(item => {
                        const active = selectedItemNames.includes(item.name);
                        return (
                          <TouchableOpacity
                            key={item.id}
                            onPress={() => toggleItemName(item.name)}
                            style={[
                              styles.itemChip,
                              {
                                backgroundColor: active
                                  ? (itemKind === 'purchases' ? colors.purchases : colors.wages)
                                  : colors.secondary,
                              },
                            ]}
                            activeOpacity={0.8}
                          >
                            <Text
                              style={[
                                styles.itemChipText,
                                { color: active ? '#fff' : colors.mutedForeground },
                              ]}
                            >
                              {item.name}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  )}
                </Card>
              </>
            )}

            <SegmentedPills
              options={[
                { value: 'monthly' as ReportRangeMode, label: t('stats.reportMonthly') },
                { value: 'years' as ReportRangeMode, label: t('stats.reportYears') },
                { value: 'custom' as ReportRangeMode, label: t('stats.reportCustom') },
              ]}
              value={reportMode}
              onChange={(mode) => {
                setReportMode(mode);
                setShowReport(false);
              }}
            />
            <ReportRangePickers
              mode={reportMode}
              fromYm={fromYm}
              toYm={toYm}
              fromYear={fromYear}
              toYear={toYear}
              fromIso={fromIso}
              toIso={toIso}
              onChangeFromYm={(ym) => { setFromYm(ym); setShowReport(false); }}
              onChangeToYm={(ym) => { setToYm(ym); setShowReport(false); }}
              onChangeFromYear={(y) => { setFromYear(y); setShowReport(false); }}
              onChangeToYear={(y) => { setToYear(y); setShowReport(false); }}
              onChangeFromIso={(iso) => { setFromIso(iso); setShowReport(false); }}
              onChangeToIso={(iso) => { setToIso(iso); setShowReport(false); }}
              lang={language}
              invalid={!rangeValid}
            />

            <View style={styles.actionRow}>
              <TouchableOpacity
                onPress={() => {
                  if (!rangeValid) return;
                  if (reportKind === 'byItem' && itemListNames.length === 0) {
                    showToast(t('stats.reportNoListItems'), 'error');
                    return;
                  }
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setShowReport(true);
                }}
                disabled={!rangeValid || (reportKind === 'byItem' && itemListNames.length === 0)}
                style={[
                  styles.showBtn,
                  {
                    backgroundColor: colors.secondary,
                    borderColor: colors.primary,
                    opacity: rangeValid && !(reportKind === 'byItem' && itemListNames.length === 0) ? 1 : 0.6,
                  },
                ]}
                activeOpacity={0.85}
              >
                <Feather name="eye" size={18} color={colors.primary} />
                <Text style={[styles.showBtnText, { color: colors.primary }]}>{t('stats.reportShow')}</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={handleExport}
                disabled={exporting || !rangeValid || (reportKind === 'byItem' && itemListNames.length === 0)}
                style={[
                  styles.exportBtn,
                  {
                    backgroundColor: colors.primary,
                    opacity: exporting || !rangeValid || (reportKind === 'byItem' && itemListNames.length === 0) ? 0.6 : 1,
                  },
                ]}
                activeOpacity={0.85}
              >
                {exporting ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <>
                    <Feather name="share" size={18} color="#fff" />
                    <Text style={styles.exportText}>{t('stats.reportExportPdf')}</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>

            {showReport && (
              <>
                <Text style={[styles.periodLine, { color: colors.mutedForeground }]}>
                  {t('stats.reportPeriod')}: {periodDisplay}
                </Text>
                {reportKind === 'byItem' ? (
                  <ItemReportPreview data={itemReportData} onPhotoPress={setPhotoModal} />
                ) : (
                  <WeeklyReportPreview data={reportData} onPhotoPress={setPhotoModal} />
                )}
              </>
            )}
          </ScrollView>

          {photoModal && <PhotoModal visible photo={photoModal} onClose={() => setPhotoModal(null)} />}
        </View>
      )}
    </View>
  );
}

function FormulaItem({ label, value, color, sign, fmt }: { label: string; value: number; color: string; sign?: string; fmt: (n: number) => string }) {
  return (
    <View style={formulaStyles.item}>
      <Text style={[formulaStyles.label, { color }]}>{label}</Text>
      <Text style={[formulaStyles.value, { color }]}>{sign}{fmt(value)}</Text>
    </View>
  );
}

const formulaStyles = StyleSheet.create({
  item: { alignItems: 'center', flex: 1 },
  label: { fontSize: 11, fontFamily: 'Inter_500Medium', textAlign: 'center' },
  value: { fontSize: 13, fontFamily: 'Inter_700Bold', marginTop: 2, textAlign: 'center' },
});

const styles = StyleSheet.create({
  heroTitle: {
    fontSize: 28,
    fontFamily: 'Inter_700Bold',
    letterSpacing: -0.5,
    color: '#FFFFFF',
    marginBottom: 14,
  },
  content: { padding: 16, gap: 14, paddingTop: 20 },
  reportBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 20,
    paddingVertical: 14,
  },
  reportBtnText: { fontSize: 15, fontFamily: 'Inter_600SemiBold', flex: 1, textAlign: 'center' },
  cardsRow: { flexDirection: 'row', gap: 10 },
  formulaCard: { gap: 10 },
  formulaTitle: { fontSize: 12, fontFamily: 'Inter_500Medium', textAlign: 'center' },
  formulaRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  formulaOp: { fontSize: 18, fontFamily: 'Inter_400Regular' },
  section: { gap: 14 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sectionTitle: { fontSize: 16, fontFamily: 'Inter_600SemiBold' },
  legend: { flexDirection: 'row', gap: 12 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  legendDot: { width: 8, height: 8, borderRadius: 4 },
  legendLabel: { fontSize: 11, fontFamily: 'Inter_400Regular' },
  historyHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginHorizontal: 16,
    marginTop: 16,
    marginBottom: 8,
  },
  histCount: { fontSize: 12, fontFamily: 'Inter_400Regular' },
  histTotal: { fontSize: 15, fontFamily: 'Inter_700Bold' },
  histList: { padding: 16 },
  emptyList: { flex: 1, justifyContent: 'center' },
  empty: { alignItems: 'center', gap: 10, paddingVertical: 60 },
  emptyText: { fontSize: 16, fontFamily: 'Inter_400Regular' },
  reportsHeader: { paddingHorizontal: 16, paddingTop: 16, gap: 12 },
  reportContent: { padding: 16, gap: 12, paddingTop: 16 },
  itemFilterCard: { gap: 8 },
  itemFilterTitle: { fontSize: 14, fontFamily: 'Inter_600SemiBold' },
  itemFilterHint: { fontSize: 12, fontFamily: 'Inter_400Regular' },
  itemChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  itemChip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 14 },
  itemChipText: { fontSize: 13, fontFamily: 'Inter_500Medium' },
  periodLine: { fontSize: 13, fontFamily: 'Inter_500Medium' },
  actionRow: { gap: 10, marginTop: 4 },
  showBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 14,
    paddingVertical: 14,
    borderWidth: 1,
  },
  showBtnText: { fontSize: 16, fontFamily: 'Inter_600SemiBold' },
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
