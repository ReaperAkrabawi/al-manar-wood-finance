import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';

import { EntryCard } from '@/components/EntryCard';
import { EmployeeWageRow } from '@/components/EmployeeWageRow';
import { useColors } from '@/hooks/useColors';
import { useTranslation } from '@/hooks/useTranslation';
import type { WageReportData } from '@/services/wageReport';
import { formatCurrency } from '@/utils/format';

interface WageReportPreviewProps {
  data: WageReportData;
}

export function WageReportPreview({ data }: WageReportPreviewProps) {
  const colors = useColors();
  const { t, lang } = useTranslation();
  const { totals, labels, scope } = data;

  const summaryCards = [
    { label: labels.totalWages, value: totals.amount, color: colors.wages, bg: colors.wagesLight, isCurrency: true },
    { label: labels.paymentCount, value: totals.count, color: colors.foreground, bg: colors.secondary, isCurrency: false },
    ...(scope === 'all'
      ? [{ label: labels.employeeCount, value: totals.employeeCount, color: colors.primary, bg: colors.primary + '14', isCurrency: false }]
      : []),
  ];

  if (totals.count === 0) {
    return (
      <View style={[styles.emptyBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Feather name="users" size={32} color={colors.border} />
        <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>{labels.empty}</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.summaryGrid}>
        {summaryCards.map((c, i) => (
          <View
            key={i}
            style={[styles.summaryCard, { backgroundColor: c.bg, borderColor: c.color + '30' }]}
          >
            <Text style={[styles.summaryLabel, { color: c.color }]}>{c.label}</Text>
            <Text style={[styles.summaryValue, { color: c.color }]}>
              {c.isCurrency ? formatCurrency(c.value, lang) : String(c.value)}
            </Text>
          </View>
        ))}
      </View>

      {scope === 'all' && (
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>{labels.allEmployees}</Text>
          {data.employees.map(emp => (
            <EmployeeWageRow
              key={emp.worker}
              worker={emp.worker}
              total={emp.total}
              count={emp.count}
            />
          ))}
        </View>
      )}

      {scope === 'single' && data.employees[0] && (
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>{t('wageReport.payments')}</Text>
          {data.employees[0].entries.map(entry => (
            <EntryCard
              key={entry.id}
              type="wage"
              title={entry.worker}
              subtitle={entry.note}
              amount={entry.amount}
              date={entry.date}
              isRecurring={entry.recurring}
              showActions={false}
              onEdit={() => undefined}
              onDelete={() => undefined}
            />
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 16 },
  summaryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  summaryCard: {
    flex: 1,
    minWidth: '30%',
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    gap: 4,
  },
  summaryLabel: { fontSize: 11, fontFamily: 'Inter_600SemiBold', textTransform: 'uppercase' },
  summaryValue: { fontSize: 18, fontFamily: 'Inter_700Bold' },
  section: { gap: 10 },
  sectionTitle: { fontSize: 16, fontFamily: 'Inter_700Bold', marginBottom: 2 },
  emptyBox: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    padding: 32,
    borderRadius: 16,
    borderWidth: 1,
  },
  emptyText: { fontSize: 14, fontFamily: 'Inter_500Medium', textAlign: 'center' },
});
