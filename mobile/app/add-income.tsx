import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert, KeyboardAvoidingView, Platform, StyleSheet, Text, TextInput, View,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useFinance } from '@/context/FinanceContext';
import { useTemplates } from '@/context/TemplatesContext';
import { useToast } from '@/context/ToastContext';
import { useColors } from '@/hooks/useColors';
import { useTranslation } from '@/hooks/useTranslation';
import { parseTemplateParam } from '@/utils/addFormPrefill';
import { todayIso } from '@/utils/entryHelpers';
import { AddFormScroll } from '@/components/ui/AddFormScroll';
import { FormAmountHero } from '@/components/ui/FormAmountHero';
import { FormFieldCard } from '@/components/ui/FormFieldCard';
import { FormHeader } from '@/components/ui/FormHeader';
import { FormPhotoCard } from '@/components/ui/FormPhotoCard';
import { withAlpha } from '@/utils/color';

export default function AddIncomeScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { income, addIncome, editIncome } = useFinance();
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
  const [photo, setPhoto] = useState<string | undefined>();

  useEffect(() => {
    if (editId) {
      const entry = income.find(i => i.id === editId);
      if (entry) {
        setDesc(entry.desc);
        setAmount(entry.amount.toString());
        setDate(entry.date);
        setNote(entry.note ?? '');
        setPhoto(entry.photo);
      }
      return;
    }
    if (params.duplicateFrom) {
      const entry = income.find(i => i.id === params.duplicateFrom);
      if (entry) {
        setDesc(entry.desc);
        setAmount(entry.amount.toString());
        setDate(today);
        setNote(entry.note ?? '');
        setPhoto(undefined);
      }
      return;
    }
    if (templateData) {
      setDesc(templateData.payload.desc ?? '');
      if (templateData.defaultAmount) setAmount(templateData.defaultAmount.toString());
      setNote(templateData.payload.note ?? '');
    }
  }, [editId, params.duplicateFrom, templateData, income, today]);

  async function pickPhoto() {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      quality: 0.7,
      base64: true,
    });
    if (!result.canceled && result.assets[0]?.base64) {
      setPhoto(result.assets[0].base64);
    }
  }

  async function takePhoto() {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) { showToast(t('toasts.cameraDenied'), 'error'); return; }
    const result = await ImagePicker.launchCameraAsync({
      allowsEditing: true,
      quality: 0.7,
      base64: true,
    });
    if (!result.canceled && result.assets[0]?.base64) {
      setPhoto(result.assets[0].base64);
    }
  }

  async function handleSaveAsTemplate() {
    if (!desc.trim()) {
      showToast(t('toasts.descriptionRequired'), 'error');
      return;
    }
    const save = async (label: string) => {
      await addTemplate({
        type: 'income',
        label: label.trim(),
        payload: { desc: desc.trim(), note: note.trim() || undefined },
        defaultAmount: parseFloat(amount) || undefined,
      });
      showToast(t('templates.saved'));
    };
    if (Platform.OS === 'android') {
      await save(desc.trim());
      return;
    }
    Alert.prompt(
      t('templates.saveAsTemplate'),
      t('templates.label'),
      async (label) => {
        if (!label?.trim()) return;
        await save(label);
      },
      'plain-text',
      desc.trim(),
    );
  }

  async function handleSave() {
    if (!desc.trim()) { showToast(t('toasts.descriptionRequired'), 'error'); return; }
    const amt = parseFloat(amount);
    if (isNaN(amt) || amt <= 0) { showToast(t('toasts.validAmount'), 'error'); return; }

    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    try {
      if (editId) {
        await editIncome(editId, { desc: desc.trim(), amount: amt, date, note: note.trim() || undefined, photo });
        showToast(t('toasts.incomeUpdated'));
      } else {
        await addIncome({ desc: desc.trim(), amount: amt, date, note: note.trim() || undefined, photo });
        showToast(t('toasts.incomeAdded'));
      }
      router.back();
    } catch {
      // Error toast shown by FinanceContext
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.background }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <FormHeader
        title={editId ? t('forms.editIncome') : t('forms.addIncome')}
        onSave={handleSave}
        onSaveLongPress={isNewEntry ? handleSaveAsTemplate : undefined}
        saveLabel={t('common.save')}
        gradientKey="income"
      />

      <AddFormScroll bottomInset={insets.bottom + 40}>
        <FormAmountHero
          label={t('forms.amountJd')}
          value={amount}
          onChangeText={setAmount}
          placeholder={t('common.amountPlaceholder')}
          gradientKey="incomeForm"
          autoFocus={isNewEntry}
        />

        <FormFieldCard
          rows={[
            {
              icon: 'file-text',
              iconBg: withAlpha(colors.income, 0.2),
              iconColor: colors.income,
              children: (
                <TextInput
                  style={[styles.fieldInput, { color: colors.foreground }]}
                  value={desc}
                  onChangeText={setDesc}
                  placeholder={t('forms.customerDesc')}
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
                  placeholder={t('common.optionalNote')}
                  placeholderTextColor={colors.mutedForeground}
                />
              ),
            },
          ]}
        />

        <FormPhotoCard
          photo={photo}
          onCamera={takePhoto}
          onGallery={pickPhoto}
          onRemove={() => setPhoto(undefined)}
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
});
