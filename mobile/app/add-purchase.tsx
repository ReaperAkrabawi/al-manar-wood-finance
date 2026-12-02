import React, { useEffect, useMemo, useState } from 'react';
import {
  KeyboardAvoidingView, Platform, StyleSheet, Text, TextInput, TouchableOpacity, View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Card } from '@/components/ui/Card';
import { AddFormScroll } from '@/components/ui/AddFormScroll';
import { FormFieldCard } from '@/components/ui/FormFieldCard';
import { FormHeader } from '@/components/ui/FormHeader';
import { FormPhotoCard } from '@/components/ui/FormPhotoCard';
import { ListPickerField } from '@/components/ListPickerField';
import { SuggestionChips } from '@/components/SuggestionChips';
import { useFinance } from '@/context/FinanceContext';
import { useLists } from '@/context/ListsContext';
import { useTemplates } from '@/context/TemplatesContext';
import { useToast } from '@/context/ToastContext';
import { useColors } from '@/hooks/useColors';
import { useTranslation } from '@/hooks/useTranslation';
import { parseTemplateParam } from '@/utils/addFormPrefill';
import { getUniqueSuppliers, todayIso } from '@/utils/entryHelpers';
import { formatNumber } from '@/utils/format';
import { withAlpha } from '@/utils/color';
import type { PurchaseCategory } from '@/types';
import { PURCHASE_CATEGORIES } from '@/types';

type AmountMode = 'unit' | 'total';

export default function AddPurchaseScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { purchases, addPurchase, editPurchase } = useFinance();
  const { purchaseLists } = useLists();
  const { addTemplate } = useTemplates();
  const { showToast } = useToast();
  const { t, categoryLabel, lang } = useTranslation();
  const params = useLocalSearchParams<{ id?: string; duplicateFrom?: string; template?: string }>();
  const editId = params.id;
  const templateData = useMemo(() => parseTemplateParam(params.template), [params.template]);
  const isNewEntry = !editId;
  const supplierSuggestions = useMemo(() => getUniqueSuppliers(purchases), [purchases]);
  const listNames = useMemo(() => new Set(purchaseLists.map(i => i.name)), [purchaseLists]);

  const today = todayIso();
  const [name, setName] = useState('');
  const [amountMode, setAmountMode] = useState<AmountMode>('total');
  const [totalAmount, setTotalAmount] = useState('');
  const [qty, setQty] = useState('');
  const [unitPrice, setUnitPrice] = useState('');
  const [category, setCategory] = useState<PurchaseCategory>('Wood');
  const [supplier, setSupplier] = useState('');
  const [date, setDate] = useState(today);
  const [note, setNote] = useState('');
  const [photo, setPhoto] = useState<string | undefined>();

  const computedTotal = amountMode === 'unit'
    ? (parseFloat(qty) || 0) * (parseFloat(unitPrice) || 0)
    : parseFloat(totalAmount) || 0;

  useEffect(() => {
    if (editId) {
      const entry = purchases.find(p => p.id === editId);
      if (entry) {
        setName(entry.name);
        setTotalAmount(entry.amount.toString());
        if (entry.qty) { setQty(entry.qty.toString()); setAmountMode('unit'); }
        if (entry.unitPrice) setUnitPrice(entry.unitPrice.toString());
        setCategory(entry.category);
        setSupplier(entry.supplier ?? '');
        setDate(entry.date);
        setNote(entry.note ?? '');
        setPhoto(entry.photo);
      }
      return;
    }
    if (params.duplicateFrom) {
      const entry = purchases.find(p => p.id === params.duplicateFrom);
      if (entry) {
        setName(entry.name);
        setTotalAmount(entry.amount.toString());
        if (entry.qty) { setQty(entry.qty.toString()); setAmountMode('unit'); }
        if (entry.unitPrice) setUnitPrice(entry.unitPrice.toString());
        setCategory(entry.category);
        setSupplier(entry.supplier ?? '');
        setDate(today);
        setNote(entry.note ?? '');
        setPhoto(undefined);
      }
      return;
    }
    if (templateData) {
      const p = templateData.payload;
      const candidate = (p.name ?? '').trim();
      setName(candidate && listNames.has(candidate) ? candidate : '');
      setCategory(p.category ?? 'Wood');
      setSupplier(p.supplier ?? '');
      setNote(p.note ?? '');
      if (p.qty) { setQty(p.qty.toString()); setAmountMode('unit'); }
      if (p.unitPrice) setUnitPrice(p.unitPrice.toString());
      if (templateData.defaultAmount) setTotalAmount(templateData.defaultAmount.toString());
    }
  }, [editId, params.duplicateFrom, templateData, purchases, today, listNames]);

  async function pickPhoto() {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      quality: 0.7,
      base64: true,
    });
    if (!result.canceled && result.assets[0]?.base64) setPhoto(result.assets[0].base64);
  }

  async function takePhoto() {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) { showToast(t('toasts.cameraDenied'), 'error'); return; }
    const result = await ImagePicker.launchCameraAsync({ allowsEditing: true, quality: 0.7, base64: true });
    if (!result.canceled && result.assets[0]?.base64) setPhoto(result.assets[0].base64);
  }

  function ensureListName(): string | null {
    const trimmed = name.trim();
    if (!trimmed) {
      showToast(t('lists.required'), 'error');
      return null;
    }
    // New entries must pick from the list; edits may keep a legacy free-text name.
    if (!listNames.has(trimmed) && !editId) {
      showToast(purchaseLists.length === 0 ? t('lists.noneYet') : t('lists.required'), 'error');
      return null;
    }
    return trimmed;
  }

  async function handleSaveAsTemplate() {
    const label = ensureListName();
    if (!label) return;
    await addTemplate({
      type: 'purchase',
      label,
      payload: {
        name: label,
        category,
        supplier: supplier.trim() || undefined,
        note: note.trim() || undefined,
        qty: amountMode === 'unit' ? parseFloat(qty) || undefined : undefined,
        unitPrice: amountMode === 'unit' ? parseFloat(unitPrice) || undefined : undefined,
      },
      defaultAmount: computedTotal || undefined,
    });
    showToast(t('templates.saved'));
  }

  async function handleSave() {
    const label = ensureListName();
    if (!label) return;
    const amt = computedTotal;
    if (amt <= 0) { showToast(t('toasts.validAmount'), 'error'); return; }

    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    const data = {
      name: label,
      amount: amt,
      qty: amountMode === 'unit' ? (parseFloat(qty) || undefined) : undefined,
      unitPrice: amountMode === 'unit' ? (parseFloat(unitPrice) || undefined) : undefined,
      category,
      supplier: supplier.trim() || undefined,
      date,
      note: note.trim() || undefined,
      photo,
    };
    try {
      if (editId) {
        await editPurchase(editId, data);
        showToast(t('toasts.purchaseUpdated'));
      } else {
        await addPurchase(data);
        showToast(t('toasts.purchaseAdded'));
      }
      router.back();
    } catch {
      // Error toast shown by FinanceContext
    }
  }

  const fmtTotal = computedTotal > 0
    ? formatNumber(computedTotal, lang, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    : '';

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.background }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <FormHeader
        title={editId ? t('forms.editPurchase') : t('forms.addPurchase')}
        onSave={handleSave}
        onSaveLongPress={isNewEntry ? handleSaveAsTemplate : undefined}
        saveLabel={t('common.save')}
        gradientKey="purchases"
      />

      <AddFormScroll bottomInset={insets.bottom + 40}>
        <View style={styles.amountWrap}>
        <LinearGradient
          colors={[...colors.gradients.purchasesForm]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.amountSection}
        >
          <View style={styles.modeToggle}>
            {(['total', 'unit'] as AmountMode[]).map(m => (
              <TouchableOpacity
                key={m}
                onPress={() => setAmountMode(m)}
                style={[styles.modeBtn, { backgroundColor: amountMode === m ? 'rgba(255,255,255,0.25)' : 'transparent' }]}
              >
                <Text style={[styles.modeBtnText, { color: '#FFFFFF', opacity: amountMode === m ? 1 : 0.7 }]}>
                  {m === 'total' ? t('forms.totalAmount') : t('forms.qtyPrice')}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {amountMode === 'total' ? (
            <View style={styles.amtRow}>
              <Text style={styles.amtCurrency}>JD</Text>
              <TextInput
                style={styles.amtInput}
                value={totalAmount}
                onChangeText={setTotalAmount}
                keyboardType="decimal-pad"
                placeholder={t('common.amountPlaceholder')}
                placeholderTextColor="rgba(255,255,255,0.4)"
                autoFocus={isNewEntry}
              />
            </View>
          ) : (
            <View style={styles.unitRow}>
              <TextInput
                style={styles.unitInput}
                value={qty}
                onChangeText={setQty}
                keyboardType="decimal-pad"
                placeholder={t('forms.qty')}
                placeholderTextColor="rgba(255,255,255,0.4)"
              />
              <Text style={styles.times}>×</Text>
              <TextInput
                style={styles.unitInput}
                value={unitPrice}
                onChangeText={setUnitPrice}
                keyboardType="decimal-pad"
                placeholder={t('forms.price')}
                placeholderTextColor="rgba(255,255,255,0.4)"
              />
              {fmtTotal ? (
                <Text style={styles.totalCalc}>= JD {fmtTotal}</Text>
              ) : null}
            </View>
          )}
        </LinearGradient>
        </View>

        <FormFieldCard
          rows={[
            {
              icon: 'package',
              iconBg: withAlpha(colors.purchases, 0.2),
              iconColor: colors.purchases,
              children: (
                <ListPickerField
                  value={name}
                  items={purchaseLists}
                  placeholder={t('lists.pickPurchase')}
                  onSelect={setName}
                />
              ),
            },
            {
              icon: 'truck',
              iconBg: withAlpha(colors.primary, 0.2),
              iconColor: colors.primary,
              children: (
                <TextInput
                  style={[styles.fieldInput, { color: colors.foreground }]}
                  value={supplier}
                  onChangeText={setSupplier}
                  placeholder={t('forms.supplierOptional')}
                  placeholderTextColor={colors.mutedForeground}
                  returnKeyType="next"
                />
              ),
            },
            {
              icon: 'calendar',
              iconBg: colors.secondary,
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
                  placeholder={t('common.noteOptional')}
                  placeholderTextColor={colors.mutedForeground}
                />
              ),
            },
          ]}
        />
        <SuggestionChips suggestions={supplierSuggestions} onSelect={setSupplier} />

        <Card style={styles.catCard}>
          <Text style={[styles.catTitle, { color: colors.foreground }]}>{t('forms.category')}</Text>
          <View style={styles.catGrid}>
            {PURCHASE_CATEGORIES.map(cat => (
              <TouchableOpacity
                key={cat}
                onPress={() => setCategory(cat)}
                style={[
                  styles.catChip,
                  {
                    backgroundColor: category === cat ? colors.purchases : colors.secondary,
                  },
                ]}
                activeOpacity={0.7}
              >
                <Text style={[styles.catChipText, { color: category === cat ? colors.primaryForeground : colors.mutedForeground }]}>{categoryLabel(cat)}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </Card>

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
  amountWrap: {
    alignSelf: 'stretch',
    width: '100%',
    marginBottom: 16,
    borderRadius: 24,
    overflow: 'hidden',
  },
  amountSection: {
    padding: 20,
    width: '100%',
    alignSelf: 'stretch',
    alignItems: 'stretch',
    gap: 14,
  },
  modeToggle: {
    flexDirection: 'row',
    alignSelf: 'center',
    backgroundColor: 'rgba(0,0,0,0.2)',
    borderRadius: 20,
    padding: 3,
    gap: 2,
  },
  modeBtn: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 16,
  },
  modeBtnText: {
    fontSize: 13,
    fontFamily: 'Inter_500Medium',
  },
  amtRow: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'stretch',
    width: '100%',
    gap: 8,
    direction: 'ltr',
  },
  amtCurrency: {
    fontSize: 28,
    fontFamily: 'Inter_700Bold',
    color: '#FFFFFF',
  },
  amtInput: {
    fontSize: 40,
    fontFamily: 'Inter_700Bold',
    color: '#FFFFFF',
    minWidth: 0,
    flex: 1,
    textAlign: 'left',
    padding: 0,
  },
  unitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'stretch',
    width: '100%',
    gap: 10,
    flexWrap: 'wrap',
    justifyContent: 'center',
    direction: 'ltr',
  },
  unitInput: {
    height: 48,
    width: 90,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.15)',
    paddingHorizontal: 12,
    fontSize: 18,
    fontFamily: 'Inter_500Medium',
    textAlign: 'center',
    color: '#FFFFFF',
  },
  times: {
    fontSize: 22,
    fontFamily: 'Inter_400Regular',
    color: '#FFFFFF',
  },
  totalCalc: {
    fontSize: 18,
    fontFamily: 'Inter_700Bold',
    color: '#FFFFFF',
  },
  catCard: { gap: 10, marginBottom: 16 },
  catTitle: {
    fontSize: 15,
    fontFamily: 'Inter_600SemiBold',
  },
  catGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  catChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 14,
  },
  catChipText: {
    fontSize: 13,
    fontFamily: 'Inter_500Medium',
  },
});
