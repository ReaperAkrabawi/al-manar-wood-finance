import React from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Feather } from '@expo/vector-icons';

import { useColors } from '@/hooks/useColors';
import { useTranslation } from '@/hooks/useTranslation';
import type { ItemReportData } from '@/services/itemReport';
import type { Purchase, Wage } from '@/types';
import { formatCurrency, formatDateShort } from '@/utils/format';
import { resolvePhotoUri } from '@/utils/photoUri';

interface ItemReportPreviewProps {
  data: ItemReportData;
  onPhotoPress?: (photo: string) => void;
}

function isPurchase(item: Purchase | Wage): item is Purchase {
  return 'name' in item && 'category' in item;
}

export function ItemReportPreview({ data, onPhotoPress }: ItemReportPreviewProps) {
  const colors = useColors();
  const { categoryLabel, lang } = useTranslation();
  const { labels } = data;
  const accent = data.kind === 'purchases' ? colors.purchases : colors.wages;
  const accentBg = data.kind === 'purchases' ? colors.purchasesLight : colors.wagesLight;

  const hasEntries =
    data.sections.some(s => s.items.length > 0) || data.otherItems.length > 0;

  return (
    <View style={styles.container}>
      <View style={[styles.summaryCard, { backgroundColor: accentBg, borderColor: accent + '30' }]}>
        <Text style={[styles.summaryLabel, { color: accent }]}>{labels.total}</Text>
        <Text style={[styles.summaryValue, { color: accent }]}>
          {formatCurrency(data.grandTotal, lang)}
        </Text>
      </View>

      {!hasEntries && (
        <View style={[styles.emptyBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Feather name="calendar" size={32} color={colors.border} />
          <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>{labels.empty}</Text>
        </View>
      )}

      {data.sections.map(sec => (
        <View
          key={sec.title}
          style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}
        >
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>{sec.title}</Text>
            <Text style={[styles.sectionTotal, { color: accent }]}>
              {formatCurrency(sec.total, lang)}
            </Text>
          </View>
          {sec.items.map(item => (
            <PreviewRow
              key={item.id}
              title={isPurchase(item) ? formatDateShort(item.date, lang) : formatDateShort(item.date, lang)}
              subtitle={
                isPurchase(item)
                  ? [categoryLabel(item.category), item.supplier].filter(Boolean).join(' · ')
                  : item.note
              }
              amount={item.amount}
              date={item.date}
              note={isPurchase(item) ? item.note : undefined}
              photo={isPurchase(item) ? item.photo : undefined}
              typeColor={accent}
              lang={lang}
              onPhotoPress={onPhotoPress}
            />
          ))}
        </View>
      ))}

      {data.otherItems.length > 0 && (
        <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>{labels.otherItems}</Text>
            <Text style={[styles.sectionTotal, { color: accent }]}>
              {formatCurrency(data.otherTotal, lang)}
            </Text>
          </View>
          {data.otherItems.map(item => (
            <PreviewRow
              key={item.id}
              title={isPurchase(item) ? item.name : item.worker}
              subtitle={
                isPurchase(item)
                  ? [categoryLabel(item.category), item.supplier].filter(Boolean).join(' · ')
                  : undefined
              }
              amount={item.amount}
              date={item.date}
              note={item.note}
              photo={isPurchase(item) ? item.photo : undefined}
              typeColor={accent}
              lang={lang}
              onPhotoPress={onPhotoPress}
            />
          ))}
        </View>
      )}

      {data.categoryBreakdown.length > 0 && (
        <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>{labels.categoryBreakdown}</Text>
          {data.categoryBreakdown.map(item => (
            <View key={item.category} style={[styles.catRow, { borderBottomColor: colors.border }]}>
              <Text style={[styles.catLabel, { color: colors.foreground }]}>{item.categoryLabel}</Text>
              <Text style={[styles.catAmount, { color: colors.purchases }]}>
                {formatCurrency(item.total, lang)}
              </Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

function PreviewRow({
  title,
  subtitle,
  amount,
  date,
  note,
  photo,
  typeColor,
  lang,
  onPhotoPress,
}: {
  title: string;
  subtitle?: string;
  amount: number;
  date: string;
  note?: string;
  photo?: string;
  typeColor: string;
  lang: 'en' | 'ar';
  onPhotoPress?: (photo: string) => void;
}) {
  const colors = useColors();
  const uri = resolvePhotoUri(photo);

  return (
    <View style={[styles.row, { borderBottomColor: colors.border }]}>
      {uri ? (
        <TouchableOpacity onPress={() => photo && onPhotoPress?.(photo)} activeOpacity={0.8}>
          <Image source={{ uri }} style={styles.thumb} />
        </TouchableOpacity>
      ) : null}
      <View style={styles.rowBody}>
        <Text style={[styles.rowTitle, { color: colors.foreground }]} numberOfLines={2}>{title}</Text>
        {subtitle ? (
          <Text style={[styles.rowSub, { color: colors.mutedForeground }]} numberOfLines={1}>{subtitle}</Text>
        ) : null}
        <Text style={[styles.rowMeta, { color: colors.mutedForeground }]}>
          {formatDateShort(date, lang)}
          {note ? ` · ${note}` : ''}
        </Text>
      </View>
      <Text style={[styles.rowAmount, { color: typeColor }]}>{formatCurrency(amount, lang)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 14 },
  summaryCard: {
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    gap: 6,
  },
  summaryLabel: {
    fontSize: 11,
    fontFamily: 'Inter_600SemiBold',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
    opacity: 0.8,
  },
  summaryValue: { fontSize: 18, fontFamily: 'Inter_700Bold', letterSpacing: -0.3 },
  emptyBox: {
    alignItems: 'center',
    gap: 10,
    paddingVertical: 32,
    borderRadius: 16,
    borderWidth: 1,
  },
  emptyText: { fontSize: 15, fontFamily: 'Inter_400Regular', textAlign: 'center' },
  section: { borderRadius: 16, padding: 14, borderWidth: 1, gap: 0 },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
    gap: 10,
  },
  sectionTitle: { fontSize: 15, fontFamily: 'Inter_600SemiBold', flex: 1 },
  sectionTotal: { fontSize: 14, fontFamily: 'Inter_700Bold' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  thumb: { width: 40, height: 40, borderRadius: 8 },
  rowBody: { flex: 1, gap: 2 },
  rowTitle: { fontSize: 14, fontFamily: 'Inter_500Medium' },
  rowSub: { fontSize: 12, fontFamily: 'Inter_400Regular' },
  rowMeta: { fontSize: 11, fontFamily: 'Inter_400Regular' },
  rowAmount: { fontSize: 14, fontFamily: 'Inter_700Bold' },
  catRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  catLabel: { fontSize: 14, fontFamily: 'Inter_500Medium' },
  catAmount: { fontSize: 14, fontFamily: 'Inter_700Bold' },
});
