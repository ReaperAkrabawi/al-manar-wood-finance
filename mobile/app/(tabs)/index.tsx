import React, { useState } from 'react';
import {
  Platform, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { WorkspaceSwitcherChip } from '@/components/WorkspaceSwitcherChip';
import { TemplatePickerSheet } from '@/components/TemplatePickerSheet';
import { AiQuickAddSheet } from '@/components/AiQuickAddSheet';
import { EntryCard } from '@/components/EntryCard';
import { GoalProgress } from '@/components/GoalProgress';
import { Card } from '@/components/ui/Card';
import { GlassCard } from '@/components/ui/GlassCard';
import { GradientCard } from '@/components/ui/GradientCard';
import { HeroGradient } from '@/components/ui/HeroGradient';
import { QuickActionGrid } from '@/components/ui/QuickActionGrid';
import { useFinance } from '@/context/FinanceContext';
import { useSettings } from '@/context/SettingsContext';
import { useToast } from '@/context/ToastContext';
import { useWorkspace } from '@/context/WorkspaceContext';
import { useColors } from '@/hooks/useColors';
import { useTranslation } from '@/hooks/useTranslation';
import { formatNumber } from '@/utils/format';
import { withAlpha } from '@/utils/color';
import type { RecentTransaction } from '@/utils/entryHelpers';

function editRouteForTransaction(tx: RecentTransaction) {
  if (tx.type === 'income') return { pathname: '/add-income' as const, params: { id: tx.id } };
  if (tx.type === 'purchase') return { pathname: '/add-purchase' as const, params: { id: tx.id } };
  if (tx.type === 'wage') return { pathname: '/add-wage' as const, params: { id: tx.id } };
  return { pathname: '/add-withdrawal' as const, params: { id: tx.id } };
}

export default function DashboardScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const {
    totalIncome, totalPurchases, totalWages, totalWithdrawals,
    netBalance, payRecurringWages, wages,
    recentTransactions,
  } = useFinance();
  const { refreshWorkspace, refreshUserWorkspaces } = useWorkspace();
  const { settings, language } = useSettings();
  const { showToast } = useToast();
  const { t } = useTranslation();
  const [refreshing, setRefreshing] = useState(false);
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);

  const topPad = Platform.OS === 'web' ? insets.top + 67 : insets.top;
  const hasLowBalance = settings.lowBalanceThreshold !== undefined && netBalance < settings.lowBalanceThreshold;
  const hasRecurring = wages.some(w => w.recurring);

  async function handlePayRecurring() {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const count = await payRecurringWages();
    if (count > 0) {
      showToast(t(count > 1 ? 'toasts.paidRecurringPlural' : 'toasts.paidRecurring', { count }));
    } else {
      showToast(t('toasts.noRecurringDue'), 'info');
    }
  }

  async function handleRefresh() {
    setRefreshing(true);
    try {
      await Promise.all([refreshWorkspace(), refreshUserWorkspaces()]);
      showToast(t('toasts.synced'), 'info');
    } catch {
      showToast(t('toasts.syncError'), 'error');
    } finally {
      setRefreshing(false);
    }
  }

  const formatted = (n: number) => formatNumber(n, language, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const quickActions = [
    { label: t('common.income'), icon: 'trending-up' as const, route: '/add-income', color: colors.income },
    { label: t('common.purchase'), icon: 'shopping-bag' as const, route: '/add-purchase', color: colors.purchases },
    { label: t('common.wage'), icon: 'users' as const, route: '/add-wage', color: colors.wages },
    { label: t('common.withdraw'), icon: 'arrow-down-circle' as const, route: '/add-withdrawal', color: colors.withdrawals },
  ];

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={{ paddingBottom: insets.bottom + (Platform.OS === 'web' ? 120 : 100) }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={colors.primary} />}
      >
        <HeroGradient paddingTop={topPad + 12}>
          <View style={styles.heroHeader}>
            <View style={{ flex: 1 }}>
              <Text style={styles.brandSub}>{t('home.brandSub')}</Text>
              <Text style={styles.brandName}>{t('home.brandName')}</Text>
              <WorkspaceSwitcherChip variant="hero" />
            </View>
            {hasRecurring && (
              <TouchableOpacity
                onPress={handlePayRecurring}
                style={styles.recurBtn}
                activeOpacity={0.7}
              >
                <Feather name="repeat" size={14} color="#FFFFFF" />
              </TouchableOpacity>
            )}
          </View>

          <GlassCard variant="onGradient" style={styles.glassCard}>
            <View style={styles.netRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.netLabel}>{t('home.netBalance')}</Text>
                <Text style={styles.netAmount}>
                  {netBalance < 0 ? '-' : ''}JD {formatted(Math.abs(netBalance))}
                </Text>
                <Text style={styles.netSub}>{t('home.netFormula')}</Text>
              </View>
              <View style={[styles.trendIcon, { backgroundColor: withAlpha(netBalance >= 0 ? colors.income : colors.destructive, 0.25) }]}>
                <Feather
                  name={netBalance >= 0 ? 'trending-up' : 'trending-down'}
                  size={22}
                  color={netBalance >= 0 ? colors.income : colors.destructive}
                />
              </View>
            </View>
          </GlassCard>
        </HeroGradient>

        <View style={styles.body}>
          {hasLowBalance && (
            <View style={[styles.warning, { backgroundColor: withAlpha(colors.destructive, 0.15), borderColor: withAlpha(colors.destructive, 0.3) }]}>
              <Feather name="alert-triangle" size={16} color={colors.destructive} />
              <Text style={[styles.warningText, { color: colors.destructive }]}>
                {t('home.lowBalanceWarning', { amount: formatted(settings.lowBalanceThreshold ?? 0) })}
              </Text>
            </View>
          )}

          <View style={styles.cardsRow}>
            <GradientCard label={t('common.income')} amount={totalIncome} gradientKey="income" />
            <GradientCard label={t('common.purchases')} amount={totalPurchases} gradientKey="purchases" />
          </View>
          <View style={styles.cardsRow}>
            <GradientCard label={t('common.wages')} amount={totalWages} gradientKey="wages" />
            <GradientCard label={t('common.withdrawals')} amount={totalWithdrawals} gradientKey="withdrawals" />
          </View>

          {settings.incomeGoal ? (
            <GoalProgress current={totalIncome} goal={settings.incomeGoal} />
          ) : null}

          <Card>
            <View style={styles.quickAddHeader}>
              <Text style={[styles.sectionTitle, { color: colors.foreground }]}>{t('home.quickAdd')}</Text>
              <View style={styles.chipRow}>
                <TouchableOpacity
                  onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); setAiOpen(true); }}
                  style={[styles.chipBtn, { backgroundColor: withAlpha(colors.income, 0.2) }]}
                >
                  <Feather name="zap" size={14} color={colors.income} />
                  <Text style={[styles.chipText, { color: colors.income }]}>{t('ai.quickAdd')}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); setTemplatesOpen(true); }}
                  style={[styles.chipBtn, { backgroundColor: colors.secondary }]}
                >
                  <Feather name="bookmark" size={14} color={colors.primary} />
                  <Text style={[styles.chipText, { color: colors.primary }]}>{t('home.templates')}</Text>
                </TouchableOpacity>
              </View>
            </View>
            <QuickActionGrid actions={quickActions} />
          </Card>

          <Card>
            <View style={styles.recentHeader}>
              <Text style={[styles.sectionTitle, { color: colors.foreground }]}>{t('home.recentTransactions')}</Text>
              {recentTransactions.length > 0 ? (
                <TouchableOpacity
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    router.push('/(tabs)/entries');
                  }}
                  hitSlop={8}
                >
                  <Text style={[styles.viewAll, { color: colors.primary }]}>{t('home.viewAllEntries')}</Text>
                </TouchableOpacity>
              ) : null}
            </View>
            {recentTransactions.length === 0 ? (
              <Text style={[styles.recentEmpty, { color: colors.mutedForeground }]}>{t('home.recentEmpty')}</Text>
            ) : (
              recentTransactions.map(tx => (
                <EntryCard
                  key={`${tx.type}-${tx.id}`}
                  type={tx.type}
                  title={tx.title}
                  subtitle={tx.subtitle}
                  amount={tx.amount}
                  date={tx.date}
                  photo={tx.photo}
                  isRecurring={tx.isRecurring}
                  showActions={false}
                  onPress={() => router.push(editRouteForTransaction(tx))}
                  onEdit={() => router.push(editRouteForTransaction(tx))}
                  onDelete={() => {}}
                />
              ))
            )}
          </Card>
        </View>
      </ScrollView>
      <TemplatePickerSheet visible={templatesOpen} onClose={() => setTemplatesOpen(false)} />
      <AiQuickAddSheet visible={aiOpen} onClose={() => setAiOpen(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  heroHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  brandSub: {
    fontSize: 11,
    fontFamily: 'Inter_600SemiBold',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    color: 'rgba(255,255,255,0.75)',
    marginBottom: 4,
  },
  brandName: {
    fontSize: 26,
    fontFamily: 'Inter_700Bold',
    letterSpacing: -0.5,
    color: '#FFFFFF',
  },
  recurBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  glassCard: {
    marginTop: 16,
  },
  netRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  netLabel: {
    fontSize: 13,
    fontFamily: 'Inter_500Medium',
    color: 'rgba(255,255,255,0.75)',
    marginBottom: 4,
  },
  netAmount: {
    fontSize: 32,
    fontFamily: 'Inter_700Bold',
    letterSpacing: -1,
    color: '#FFFFFF',
  },
  netSub: {
    fontSize: 11,
    fontFamily: 'Inter_400Regular',
    color: 'rgba(255,255,255,0.55)',
    marginTop: 4,
  },
  trendIcon: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    paddingHorizontal: 16,
    paddingTop: 20,
    gap: 12,
  },
  warning: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
  },
  warningText: { fontSize: 13, fontFamily: 'Inter_500Medium', flex: 1 },
  cardsRow: { flexDirection: 'row', gap: 10 },
  sectionTitle: { fontSize: 16, fontFamily: 'Inter_600SemiBold' },
  recentHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  viewAll: { fontSize: 13, fontFamily: 'Inter_600SemiBold' },
  recentEmpty: { fontSize: 14, fontFamily: 'Inter_400Regular', textAlign: 'center', paddingVertical: 16 },
  quickAddHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 16,
  },
  chipRow: { flexDirection: 'row', gap: 6, flexShrink: 1 },
  chipBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 14,
  },
  chipText: { fontSize: 12, fontFamily: 'Inter_600SemiBold' },
});
