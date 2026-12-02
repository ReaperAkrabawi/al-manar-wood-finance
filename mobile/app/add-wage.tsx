import React, { useEffect, useMemo, useState } from 'react';
import {
  KeyboardAvoidingView, Platform, StyleSheet, Switch, Text, TextInput, TouchableOpacity, View,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AddFormScroll } from '@/components/ui/AddFormScroll';
import { FormAmountHero } from '@/components/ui/FormAmountHero';
import { FormFieldCard } from '@/components/ui/FormFieldCard';
import { FormHeader } from '@/components/ui/FormHeader';
import { ListPickerField } from '@/components/ListPickerField';
import { Card } from '@/components/ui/Card';
import { useFinance } from '@/context/FinanceContext';
import { useLists } from '@/context/ListsContext';
import { useTemplates } from '@/context/TemplatesContext';
import { useToast } from '@/context/ToastContext';
import { useColors } from '@/hooks/useColors';
import { useTranslation } from '@/hooks/useTranslation';
import { parseTemplateParam } from '@/utils/addFormPrefill';
import { todayIso } from '@/utils/entryHelpers';
import { withAlpha } from '@/utils/color';

export default function AddWageScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { wages, addWage, editWage } = useFinance();
  const { wageLists } = useLists();
  const { addTemplate } = useTemplates();
  const { showToast } = useToast();
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ id?: string; duplicateFrom?: string; template?: string }>();
  const editId = params.id;
  const templateData = useMemo(() => parseTemplateParam(params.template), [params.template]);
  const isNewEntry = !editId;
  const listNames = useMemo(() => new Set(wageLists.map(i => i.name)), [wageLists]);

  const today = todayIso();
  const [worker, setWorker] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(today);
  const [note, setNote] = useState('');
  const [recurring, setRecurring] = useState(false);
  const [recurringType, setRecurringType] = useState<'weekly' | 'monthly'>('weekly');

  useEffect(() => {
    if (editId) {
      const entry = wages.find(w => w.id === editId);
      if (entry) {
        setWorker(entry.worker);
        setAmount(entry.amount.toString());
        setDate(entry.date);
        setNote(entry.note ?? '');
        setRecurring(entry.recurring ?? false);
        setRecurringType(entry.recurringType ?? 'weekly');
      }
      return;
    }
    if (params.duplicateFrom) {
      const entry = wages.find(w => w.id === params.duplicateFrom);
      if (entry) {
        setWorker(entry.worker);
        setAmount(entry.amount.toString());
        setDate(today);
        setNote(entry.note ?? '');
        setRecurring(entry.recurring ?? false);
        setRecurringType(entry.recurringType ?? 'weekly');
      }
      return;
    }
    if (templateData) {
      const candidate = (templateData.payload.worker ?? '').trim();
      setWorker(candidate && listNames.has(candidate) ? candidate : '');
      setNote(templateData.payload.note ?? '');
      setRecurring(templateData.payload.recurring ?? false);
      if (templateData.payload.recurringType) setRecurringType(templateData.payload.recurringType);
      if (templateData.defaultAmount) setAmount(templateData.defaultAmount.toString());
    }
  }, [editId, params.duplicateFrom, templateData, wages, today, listNames]);

  function ensureListName(): string | null {
    const trimmed = worker.trim();
    if (!trimmed) {
      showToast(t('lists.required'), 'error');
      return null;
    }
    // New entries must pick from the list; edits may keep a legacy free-text name.
    if (!listNames.has(trimmed) && !editId) {
      showToast(wageLists.length === 0 ? t('lists.noneYet') : t('lists.required'), 'error');
      return null;
    }
    return trimmed;
  }

  async function handleSaveAsTemplate() {
    const label = ensureListName();
    if (!label) return;
    await addTemplate({
      type: 'wage',
      label,
      payload: {
        worker: label,
        note: note.trim() || undefined,
        recurring,
        recurringType: recurring ? recurringType : undefined,
      },
      defaultAmount: parseFloat(amount) || undefined,
    });
    showToast(t('templates.saved'));
  }

  async function handleSave() {
    const label = ensureListName();
    if (!label) return;
    const amt = parseFloat(amount);
    if (isNaN(amt) || amt <= 0) { showToast(t('toasts.validAmount'), 'error'); return; }

    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    const data = {
      worker: label,
      amount: amt,
      date,
      note: note.trim() || undefined,
      recurring,
      recurringType: recurring ? recurringType : undefined,
    };
    try {
      if (editId) {
        await editWage(editId, data);
        showToast(t('toasts.wageUpdated'));
      } else {
        await addWage(data);
        showToast(t('toasts.wageAdded'));
      }
      router.back();
    } catch {
      // Error toast shown by FinanceContext
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.background }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <FormHeader
        title={editId ? t('forms.editWage') : t('forms.addWage')}
        onSave={handleSave}
        onSaveLongPress={isNewEntry ? handleSaveAsTemplate : undefined}
        saveLabel={t('common.save')}
        gradientKey="wages"
      />

      <AddFormScroll bottomInset={insets.bottom + 40}>
        <FormAmountHero
          label={t('forms.amountPaidJd')}
          value={amount}
          onChangeText={setAmount}
          placeholder={t('common.amountPlaceholder')}
          gradientKey="wagesForm"
          autoFocus={isNewEntry}
        />
        <FormFieldCard
          rows={[
            {
              icon: 'user',
              iconBg: withAlpha(colors.wages, 0.2),
              iconColor: colors.wages,
              children: (
                <ListPickerField
                  value={worker}
                  items={wageLists}
                  placeholder={t('lists.pickWage')}
                  onSelect={setWorker}
                />
              ),
            },
            {
              icon: 'calendar',
              iconBg: withAlpha(colors.primary, 0.2),
              iconColor: colors.primary,
              children: (
                <TextInput
                  style={[styles.fieldInput, { color: colors.foreground }]}
                  value={date}
                  onChangeText={setDate}
                  placeholder={t('common.datePlaceholder')}
                  placeholderTextColor={colors.mutedForeground}
                  keyboardType="numbers-and-punctuation"
                />
              ),
            },
            {
              icon: 'message-square',
              iconBg: colors.secondary,
              iconColor: colors.mutedForeground,
              children: (
                <TextInput
                  style={[styles.fieldInput, { color: colors.foreground }]}
                  value={note}
                  onChangeText={setNote}
                  placeholder={t('forms.wageNotePlaceholder')}
                  placeholderTextColor={colors.mutedForeground}
                />
              ),
            },
          ]}
        />

        <Card style={styles.recurSection}>
          <View style={styles.recurRow}>
            <View style={[styles.fieldIcon, { backgroundColor: colors.wagesLight }]}>
              <Feather name="repeat" size={16} color={colors.wages} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.recurTitle, { color: colors.foreground }]}>{t('forms.recurringWage')}</Text>
              <Text style={[styles.recurSub, { color: colors.mutedForeground }]}>{t('forms.recurringWageSub')}</Text>
            </View>
            <Switch
              value={recurring}
              onValueChange={v => { setRecurring(v); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }}
              thumbColor={recurring ? colors.wages : '#f4f3f4'}
              trackColor={{ false: colors.muted, true: colors.wages + '70' }}
            />
          </View>

          {recurring && (
            <>
              <View style={[styles.divider, { backgroundColor: colors.border }]} />
              <View style={styles.recurTypeRow}>
                {(['weekly', 'monthly'] as const).map(recurType => (
                  <TouchableOpacity
                    key={recurType}
                    onPress={() => setRecurringType(recurType)}
                    style={[
                      styles.recurTypeBtn,
                      {
                        backgroundColor: recurringType === recurType ? colors.wages : colors.secondary,
                      },
                    ]}
                    activeOpacity={0.7}
                  >
                    <Feather
                      name={recurType === 'weekly' ? 'calendar' : 'refresh-cw'}
                      size={14}
                      color={recurringType === recurType ? colors.primaryForeground : colors.mutedForeground}
                    />
                    <Text style={[styles.recurTypeText, { color: recurringType === recurType ? colors.primaryForeground : colors.mutedForeground }]}>
                      {recurType === 'weekly' ? t('forms.everyWeek') : t('forms.everyMonth')}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </>
          )}
        </Card>
      </AddFormScroll>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  fieldInput: {
    fontSize: 15,
    fontFamily: 'Inter_400Regular',
    paddingVertical: 4,
  },
  recurSection: { alignSelf: 'stretch', width: '100%', gap: 12, marginBottom: 16 },
  fieldIcon: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  recurRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  recurTitle: { fontSize: 15, fontFamily: 'Inter_500Medium' },
  recurSub: { fontSize: 12, fontFamily: 'Inter_400Regular', marginTop: 1 },
  recurTypeRow: { flexDirection: 'row', gap: 10 },
  recurTypeBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 44,
    borderRadius: 12,
  },
  recurTypeText: { fontSize: 14, fontFamily: 'Inter_500Medium' },
  divider: { height: 1 },
});
