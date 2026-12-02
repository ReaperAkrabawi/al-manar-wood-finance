import React, { useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { HeroGradient } from '@/components/ui/HeroGradient';
import { SegmentedPills } from '@/components/ui/SegmentedPills';
import { useLists } from '@/context/ListsContext';
import { useToast } from '@/context/ToastContext';
import { useColors } from '@/hooks/useColors';
import { useTranslation } from '@/hooks/useTranslation';
import type { ListItem } from '@/types';

type ListTab = 'purchases' | 'wages';

export default function ListsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const { showToast } = useToast();
  const {
    purchaseLists,
    wageLists,
    addPurchaseListItem,
    deletePurchaseListItem,
    addWageListItem,
    deleteWageListItem,
  } = useLists();

  const [tab, setTab] = useState<ListTab>('purchases');
  const [name, setName] = useState('');

  const topPad = Platform.OS === 'web' ? insets.top + 67 : insets.top;
  const items = tab === 'purchases' ? purchaseLists : wageLists;

  const options = useMemo(
    () => [
      { value: 'purchases' as const, label: t('lists.purchases') },
      { value: 'wages' as const, label: t('lists.wages') },
    ],
    [t],
  );

  async function handleAdd() {
    const trimmed = name.trim();
    if (!trimmed) return;
    const exists = items.some(i => i.name.toLowerCase() === trimmed.toLowerCase());
    if (exists) {
      showToast(t('lists.duplicate'), 'error');
      return;
    }
    if (tab === 'purchases') {
      await addPurchaseListItem(trimmed);
    } else {
      await addWageListItem(trimmed);
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setName('');
    showToast(t('lists.added'));
  }

  function confirmDelete(item: ListItem) {
    Alert.alert(t('delete.title'), item.name, [
      { text: t('delete.cancel'), style: 'cancel' },
      {
        text: t('delete.confirm'),
        style: 'destructive',
        onPress: async () => {
          if (tab === 'purchases') {
            await deletePurchaseListItem(item.id);
          } else {
            await deleteWageListItem(item.id);
          }
          showToast(t('lists.deleted'));
        },
      },
    ]);
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <HeroGradient paddingTop={topPad + 8}>
        <Text style={styles.heroTitle}>{t('lists.title')}</Text>
        <SegmentedPills options={options} value={tab} onChange={setTab} variant="hero" />
      </HeroGradient>

      <View style={[styles.addRow, { borderColor: colors.border, backgroundColor: colors.card }]}>
        <TextInput
          style={[styles.input, { color: colors.foreground, backgroundColor: colors.secondary, borderColor: colors.border }]}
          value={name}
          onChangeText={setName}
          placeholder={
            tab === 'purchases' ? t('lists.addPlaceholderPurchase') : t('lists.addPlaceholderWage')
          }
          placeholderTextColor={colors.mutedForeground}
          onSubmitEditing={handleAdd}
          returnKeyType="done"
        />
        <TouchableOpacity
          onPress={handleAdd}
          style={[styles.addBtn, { backgroundColor: tab === 'purchases' ? colors.purchases : colors.wages }]}
          activeOpacity={0.85}
        >
          <Feather name="plus" size={20} color="#fff" />
        </TouchableOpacity>
      </View>

      <FlatList
        data={items}
        keyExtractor={item => item.id}
        contentContainerStyle={[
          styles.list,
          { paddingBottom: insets.bottom + (Platform.OS === 'web' ? 120 : 100) },
          items.length === 0 && styles.emptyList,
        ]}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Feather name="list" size={40} color={colors.border} />
            <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>{t('lists.empty')}</Text>
          </View>
        }
        renderItem={({ item }) => (
          <View style={[styles.row, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.rowTitle, { color: colors.foreground }]} numberOfLines={2}>
              {item.name}
            </Text>
            <TouchableOpacity onPress={() => confirmDelete(item)} hitSlop={8}>
              <Feather name="trash-2" size={18} color={colors.destructive} />
            </TouchableOpacity>
          </View>
        )}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  heroTitle: {
    fontSize: 28,
    fontFamily: 'Inter_700Bold',
    letterSpacing: -0.5,
    color: '#FFFFFF',
    marginBottom: 14,
  },
  addRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginHorizontal: 16,
    marginTop: 16,
    marginBottom: 8,
    padding: 10,
    borderRadius: 16,
    borderWidth: 1,
  },
  input: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 15,
    fontFamily: 'Inter_400Regular',
  },
  addBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: { paddingHorizontal: 16, gap: 10, paddingTop: 8 },
  emptyList: { flexGrow: 1, justifyContent: 'center' },
  empty: { alignItems: 'center', gap: 12, paddingVertical: 48 },
  emptyText: { fontSize: 14, fontFamily: 'Inter_400Regular', textAlign: 'center', paddingHorizontal: 24 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    gap: 12,
  },
  rowTitle: { flex: 1, fontSize: 15, fontFamily: 'Inter_500Medium' },
});
