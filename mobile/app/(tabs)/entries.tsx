import React, { useMemo, useState } from 'react';
import {
  FlatList, Platform, StyleSheet, Text, TextInput, TouchableOpacity, View,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EntryCard } from '@/components/EntryCard';
import { PhotoModal } from '@/components/PhotoModal';
import { HeroGradient } from '@/components/ui/HeroGradient';
import { PeriodSwitcher } from '@/components/PeriodSwitcher';
import { SegmentedPills } from '@/components/ui/SegmentedPills';
import { useFinance } from '@/context/FinanceContext';
import { useSettings } from '@/context/SettingsContext';
import { useToast } from '@/context/ToastContext';
import { useColors } from '@/hooks/useColors';
import { useTranslation } from '@/hooks/useTranslation';
import type { Income, Period, Purchase, PurchaseCategory, Wage, Withdrawal } from '@/types';
import { PURCHASE_CATEGORIES } from '@/types';
import { filterByDateRange, getDateRange } from '@/utils/dateRange';
import { formatNumber } from '@/utils/format';

type Tab = 'income' | 'purchases' | 'wages' | 'withdrawals';

export default function EntriesScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { language } = useSettings();
  const {
    income, purchases, wages, withdrawals,
    deleteIncome, deletePurchase, deleteWage, deleteWithdrawal,
  } = useFinance();
  const { showToast } = useToast();
  const { t, categoryLabel } = useTranslation();
  const [activeTab, setActiveTab] = useState<Tab>('income');
  const [entriesPeriod, setEntriesPeriod] = useState<Period>('all');
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<PurchaseCategory | null>(null);
  const [photoModal, setPhotoModal] = useState<string | null>(null);

  const topPad = Platform.OS === 'web' ? insets.top + 67 : insets.top;

  const periodFilteredIncome = useMemo(() => {
    const range = getDateRange(entriesPeriod);
    if (!range) return income;
    return filterByDateRange(income, range);
  }, [income, entriesPeriod]);

  const periodFilteredPurchases = useMemo(() => {
    const range = getDateRange(entriesPeriod);
    if (!range) return purchases;
    return filterByDateRange(purchases, range);
  }, [purchases, entriesPeriod]);

  const periodFilteredWages = useMemo(() => {
    const range = getDateRange(entriesPeriod);
    if (!range) return wages;
    return filterByDateRange(wages, range);
  }, [wages, entriesPeriod]);

  const periodFilteredWithdrawals = useMemo(() => {
    const range = getDateRange(entriesPeriod);
    if (!range) return withdrawals;
    return filterByDateRange(withdrawals, range);
  }, [withdrawals, entriesPeriod]);

  const filteredData = useMemo(() => {
    const q = search.toLowerCase();
    if (activeTab === 'income') {
      return periodFilteredIncome.filter(i => i.desc.toLowerCase().includes(q) || (i.note ?? '').toLowerCase().includes(q));
    } else if (activeTab === 'purchases') {
      let items = periodFilteredPurchases.filter(p => p.name.toLowerCase().includes(q) || (p.supplier ?? '').toLowerCase().includes(q));
      if (catFilter) items = items.filter(p => p.category === catFilter);
      return items;
    } else if (activeTab === 'wages') {
      return periodFilteredWages.filter(w => w.worker.toLowerCase().includes(q) || (w.note ?? '').toLowerCase().includes(q));
    } else {
      return periodFilteredWithdrawals.filter(w => w.desc.toLowerCase().includes(q) || (w.note ?? '').toLowerCase().includes(q));
    }
  }, [activeTab, search, catFilter, periodFilteredIncome, periodFilteredPurchases, periodFilteredWages, periodFilteredWithdrawals]);

  function handleDelete(id: string) {
    if (activeTab === 'income') { deleteIncome(id); showToast(t('toasts.incomeDeleted')); }
    else if (activeTab === 'purchases') { deletePurchase(id); showToast(t('toasts.purchaseDeleted')); }
    else if (activeTab === 'wages') { deleteWage(id); showToast(t('toasts.wageDeleted')); }
    else { deleteWithdrawal(id); showToast(t('toasts.withdrawalDeleted')); }
  }

  const tabs: Array<{ key: Tab; label: string }> = [
    { key: 'income', label: t('common.income') },
    { key: 'purchases', label: t('common.purchases') },
    { key: 'wages', label: t('common.wages') },
    { key: 'withdrawals', label: t('common.withdrawals') },
  ];

  const activeColor = activeTab === 'income' ? colors.income
    : activeTab === 'purchases' ? colors.purchases
    : activeTab === 'wages' ? colors.wages
    : colors.withdrawals;

  function getAddRoute(): '/add-income' | '/add-purchase' | '/add-wage' | '/add-withdrawal' {
    if (activeTab === 'income') return '/add-income';
    if (activeTab === 'purchases') return '/add-purchase';
    if (activeTab === 'wages') return '/add-wage';
    return '/add-withdrawal';
  }

  function getDuplicateRoute(id: string) {
    if (activeTab === 'income') return { pathname: '/add-income' as const, params: { duplicateFrom: id } };
    if (activeTab === 'purchases') return { pathname: '/add-purchase' as const, params: { duplicateFrom: id } };
    if (activeTab === 'wages') return { pathname: '/add-wage' as const, params: { duplicateFrom: id } };
    return { pathname: '/add-withdrawal' as const, params: { duplicateFrom: id } };
  }

  function renderItem({ item }: { item: Income | Purchase | Wage | Withdrawal }) {
    if (activeTab === 'income') {
      const inc = item as Income;
      return (
        <EntryCard
          type="income"
          title={inc.desc}
          amount={inc.amount}
          date={inc.date}
          photo={inc.photo}
          onEdit={() => router.push({ pathname: '/add-income', params: { id: inc.id } })}
          onDuplicate={() => router.push(getDuplicateRoute(inc.id))}
          onDelete={() => handleDelete(inc.id)}
          onPhotoPress={() => inc.photo && setPhotoModal(inc.photo)}
        />
      );
    } else if (activeTab === 'purchases') {
      const pur = item as Purchase;
      return (
        <EntryCard
          type="purchase"
          title={pur.name}
          subtitle={pur.supplier}
          amount={pur.amount}
          date={pur.date}
          photo={pur.photo}
          badge={categoryLabel(pur.category)}
          onEdit={() => router.push({ pathname: '/add-purchase', params: { id: pur.id } })}
          onDuplicate={() => router.push(getDuplicateRoute(pur.id))}
          onDelete={() => handleDelete(pur.id)}
          onPhotoPress={() => pur.photo && setPhotoModal(pur.photo)}
        />
      );
    } else if (activeTab === 'wages') {
      const wag = item as Wage;
      return (
        <EntryCard
          type="wage"
          title={wag.worker}
          subtitle={wag.note}
          amount={wag.amount}
          date={wag.date}
          isRecurring={wag.recurring}
          onEdit={() => router.push({ pathname: '/add-wage', params: { id: wag.id } })}
          onDuplicate={() => router.push(getDuplicateRoute(wag.id))}
          onDelete={() => handleDelete(wag.id)}
        />
      );
    } else {
      const wit = item as Withdrawal;
      return (
        <EntryCard
          type="withdrawal"
          title={wit.desc}
          subtitle={wit.note}
          amount={wit.amount}
          date={wit.date}
          onEdit={() => router.push({ pathname: '/add-withdrawal', params: { id: wit.id } })}
          onDuplicate={() => router.push(getDuplicateRoute(wit.id))}
          onDelete={() => handleDelete(wit.id)}
        />
      );
    }
  }

  const total = (filteredData as Array<{ amount: number }>).reduce((s, i) => s + i.amount, 0);

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <HeroGradient paddingTop={topPad + 8}>
        <View style={styles.titleRow}>
          <Text style={styles.heroTitle}>{t('entries.title')}</Text>
          <View style={styles.titleActions}>
            {activeTab === 'wages' && (
              <TouchableOpacity
                onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); router.push('/wage-report'); }}
                style={styles.reportBtn}
                hitSlop={8}
              >
                <Feather name="file-text" size={18} color="#FFFFFF" />
              </TouchableOpacity>
            )}
            <TouchableOpacity
              onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); router.push({ pathname: getAddRoute() }); }}
              style={styles.addBtn}
            >
              <Feather name="plus" size={18} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
        </View>
        <SegmentedPills
          options={tabs.map(tab => ({ value: tab.key, label: tab.label }))}
          value={activeTab}
          onChange={(tab) => { setActiveTab(tab); setSearch(''); setCatFilter(null); }}
          variant="hero"
        />
      </HeroGradient>

      <View style={styles.header}>
        <PeriodSwitcher value={entriesPeriod} onChange={setEntriesPeriod} />
        <View style={[styles.searchWrap, { backgroundColor: colors.secondary, borderColor: colors.border }]}>
          <Feather name="search" size={16} color={colors.mutedForeground} />
          <TextInput
            style={[styles.searchInput, { color: colors.foreground }]}
            placeholder={t('common.search')}
            placeholderTextColor={colors.mutedForeground}
            value={search}
            onChangeText={setSearch}
          />
          {search.length > 0 && (
            <TouchableOpacity onPress={() => setSearch('')} hitSlop={8}>
              <Feather name="x" size={16} color={colors.mutedForeground} />
            </TouchableOpacity>
          )}
        </View>

        {activeTab === 'purchases' && (
          <FlatList
            horizontal
            data={PURCHASE_CATEGORIES}
            showsHorizontalScrollIndicator={false}
            keyExtractor={i => i}
            contentContainerStyle={styles.catFilters}
            renderItem={({ item: cat }) => (
              <TouchableOpacity
                onPress={() => setCatFilter(catFilter === cat ? null : cat)}
                style={[
                  styles.catChip,
                  {
                    backgroundColor: catFilter === cat ? colors.purchases : colors.secondary,
                    borderColor: catFilter === cat ? colors.purchases : colors.border,
                  },
                ]}
                activeOpacity={0.7}
              >
                <Text style={[styles.catChipText, { color: catFilter === cat ? colors.primaryForeground : colors.mutedForeground }]}>{categoryLabel(cat)}</Text>
              </TouchableOpacity>
            )}
          />
        )}
      </View>

      <View style={[styles.totalBar, { backgroundColor: colors.card }]}>
        <Text style={[styles.totalLabel, { color: colors.mutedForeground }]}>{t('entries.count', { count: filteredData.length })}</Text>
        <Text style={[styles.totalAmount, { color: activeColor }]}>
          JD {formatNumber(total, language, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
        </Text>
      </View>

      <FlatList
        data={filteredData}
        keyExtractor={item => (item as any).id}
        renderItem={renderItem}
        scrollEnabled={!!filteredData.length}
        contentContainerStyle={[
          styles.list,
          { paddingBottom: insets.bottom + (Platform.OS === 'web' ? 120 : 100) },
          !filteredData.length && styles.emptyList,
        ]}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Feather name="inbox" size={40} color={colors.border} />
            <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>{t('entries.empty')}</Text>
          </View>
        }
      />

      {photoModal && (
        <PhotoModal visible photo={photoModal} onClose={() => setPhotoModal(null)} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  heroTitle: {
    fontSize: 24,
    fontFamily: 'Inter_700Bold',
    letterSpacing: -0.5,
    color: '#FFFFFF',
    flex: 1,
  },
  header: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
    gap: 10,
  },
  titleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  titleActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  reportBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.2)',
  },
  addBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.2)',
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
  },
  searchInput: { flex: 1, fontSize: 14, fontFamily: 'Inter_400Regular' },
  catFilters: { gap: 6, paddingBottom: 2 },
  catChip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, borderWidth: 1 },
  catChipText: { fontSize: 12, fontFamily: 'Inter_500Medium' },
  totalBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    marginHorizontal: 16,
    marginBottom: 8,
    borderRadius: 16,
  },
  totalLabel: { fontSize: 12, fontFamily: 'Inter_400Regular' },
  totalAmount: { fontSize: 14, fontFamily: 'Inter_700Bold' },
  list: { padding: 16 },
  emptyList: { flex: 1, justifyContent: 'center' },
  empty: { alignItems: 'center', gap: 10, paddingVertical: 60 },
  emptyText: { fontSize: 16, fontFamily: 'Inter_400Regular' },
});
