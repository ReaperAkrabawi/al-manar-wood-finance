import React, { useEffect, useMemo, useState } from 'react';
import {
  KeyboardAvoidingView, Platform, StyleSheet, Text, TextInput, TouchableOpacity, View,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AddFormScroll } from '@/components/ui/AddFormScroll';
import { FormAmountHero } from '@/components/ui/FormAmountHero';
import { FormFieldCard } from '@/components/ui/FormFieldCard';
import { FormHeader } from '@/components/ui/FormHeader';
import { useFinance } from '@/context/FinanceContext';
import { useTemplates } from '@/context/TemplatesContext';
import { useToast } from '@/context/ToastContext';
import { useColors } from '@/hooks/useColors';
import { useTranslation } from '@/hooks/useTranslation';
import { parseTemplateParam } from '@/utils/addFormPrefill';
import { todayIso } from '@/utils/entryHelpers';
import { withAlpha } from '@/utils/color';

export default function AddWithdrawalScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { withdrawals, addWithdrawal, editWithdrawal } = useFinance();
  const { addTemplate } = useTemplates();
  const { showToast } = useToast();
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ id?: string; duplicateFrom?: string; template?: string }>();
  const editId = params.id;
  const templateData = useMemo(() => parseTemplateParam(params.template), [params.template]);
  const isNewEntry = !editId;

  const today = todayIso();
  const [desc, setDesc] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(today);
  const [note, setNote] = useState('');

  useEffect(() => {
    if (editId) {
      const entry = withdrawals.find(w => w.id === editId);
      if (entry) {
        setDesc(entry.desc);
        setAmount(entry.amount.toString());
        setDate(entry.date);
        setNote(entry.note ?? '');
      }
      return;
    }
    if (params.duplicateFrom) {
      const entry = withdrawals.find(w => w.id === params.duplicateFrom);
      if (entry) {
        setDesc(entry.desc);
        setAmount(entry.amount.toString());
        setDate(today);
        setNote(entry.note ?? '');
      }
      return;
    }
    if (templateData) {
      setDesc(templateData.payload.desc ?? '');
      setNote(templateData.payload.note ?? '');
      if (templateData.defaultAmount) setAmount(templateData.defaultAmount.toString());
    }
  }, [editId, params.duplicateFrom, templateData, withdrawals, today]);

  async function handleSaveAsTemplate() {
    if (!desc.trim()) { showToast(t('toasts.descriptionRequired'), 'error'); return; }
    await addTemplate({
      type: 'withdrawal',
      label: desc.trim(),
      payload: { desc: desc.trim(), note: note.trim() || undefined },
      defaultAmount: parseFloat(amount) || undefined,
    });
    showToast(t('templates.saved'));
  }

  async function handleSave() {
    if (!desc.trim()) { showToast(t('toasts.descriptionRequired'), 'error'); return; }
    const amt = parseFloat(amount);
    if (isNaN(amt) || amt <= 0) { showToast(t('toasts.validAmount'), 'error'); return; }

    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    try {
      if (editId) {
        await editWithdrawal(editId, { desc: desc.trim(), amount: amt, date, note: note.trim() || undefined });
        showToast(t('toasts.withdrawalUpdated'));
      } else {
        await addWithdrawal({ desc: desc.trim(), amount: amt, date, note: note.trim() || undefined });
        showToast(t('toasts.withdrawalAdded'));
      }
      router.back();
    } catch {
      // Error toast shown by FinanceContext
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.background }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <FormHeader
        title={editId ? t('forms.editWithdrawal') : t('forms.addWithdrawal')}
        onSave={handleSave}
        onSaveLongPress={isNewEntry ? handleSaveAsTemplate : undefined}
        saveLabel={t('common.save')}
        gradientKey="withdrawals"
      />

      <AddFormScroll bottomInset={insets.bottom + 40}>
        <FormAmountHero
          label={t('forms.amountWithdrawnJd')}
          value={amount}
          onChangeText={setAmount}
          placeholder={t('common.amountPlaceholder')}
          gradientKey="withdrawalsForm"
          autoFocus={!editId}
        />
        <View style={[styles.infoBanner, { backgroundColor: withAlpha(colors.withdrawals, 0.15) }]}>
          <Feather name="info" size={15} color={colors.withdrawals} />
          <Text style={[styles.infoText, { color: colors.withdrawals }]}>
            {t('forms.withdrawalInfo')}
          </Text>
        </View>

        <FormFieldCard
          rows={[
            {
              icon: 'file-text',
              iconBg: withAlpha(colors.withdrawals, 0.2),
              iconColor: colors.withdrawals,
              children: (
                <TextInput
                  style={[styles.fieldInput, { color: colors.foreground }]}
                  value={desc}
                  onChangeText={setDesc}
                  placeholder={t('forms.withdrawalReason')}
                  placeholderTextColor={colors.mutedForeground}
                  returnKeyType="next"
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
                  returnKeyType="next"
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
                  placeholder={t('common.noteOptional')}
                  placeholderTextColor={colors.mutedForeground}
                />
              ),
            },
          ]}
        />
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
  infoBanner: {
    alignSelf: 'stretch',
    width: '100%',
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 14,
    borderRadius: 16,
    marginBottom: 16,
  },
  infoText: { flex: 1, fontSize: 13, fontFamily: 'Inter_400Regular', lineHeight: 20 },
});
