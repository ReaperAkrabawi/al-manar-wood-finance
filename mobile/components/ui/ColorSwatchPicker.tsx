import React, { useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';

import { spacing } from '@/constants/theme';
import { useSettings } from '@/context/SettingsContext';
import { useColors } from '@/hooks/useColors';
import { useTranslation } from '@/hooks/useTranslation';
import type { ThemePreset } from '@/types';
import { normalizeHex } from '@/utils/color';
import { THEME_PRESETS } from '@/utils/theme';

const CUSTOM_SWATCHES = [
  '#F4F6F8', '#E8ECF1', '#E8F4FC', '#EEF5EE', '#FAF0F2',
  '#FFF8E7', '#F0E6FF', '#E0F2FE', '#DCFCE7', '#FEE2E2',
  '#0F1419', '#1A1F2E', '#0D1B2A', '#0F1A14', '#1A1216',
  '#1E293B', '#312E81', '#14532D', '#7C2D12', '#4C1D95',
];

interface ColorSwatchPickerProps {
  onPreview?: (hex: string) => void;
}

export function ColorSwatchPicker({ onPreview }: ColorSwatchPickerProps) {
  const colors = useColors();
  const { t } = useTranslation();
  const { themePreset, customBackground, isDark, setThemePreset, setCustomBackground } = useSettings();
  const [customOpen, setCustomOpen] = useState(false);
  const [hexInput, setHexInput] = useState(customBackground ?? '#F4F6F8');

  function selectPreset(preset: ThemePreset) {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    void setThemePreset(preset);
  }

  function openCustom() {
    setHexInput(customBackground ?? (isDark ? '#0F1419' : '#F4F6F8'));
    setCustomOpen(true);
  }

  function applyCustom() {
    const normalized = normalizeHex(hexInput);
    if (!normalized) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    void setCustomBackground(normalized);
    onPreview?.(normalized);
    setCustomOpen(false);
  }

  return (
    <>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        {THEME_PRESETS.map(preset => {
          const active = themePreset === preset.id;
          const swatchColor = isDark ? preset.darkBackground : preset.lightBackground;
          return (
            <TouchableOpacity
              key={preset.id}
              onPress={() => selectPreset(preset.id)}
              style={[
                styles.swatch,
                {
                  backgroundColor: swatchColor,
                  borderColor: active ? colors.primary : colors.border,
                  borderWidth: active ? 2.5 : 1,
                },
              ]}
              activeOpacity={0.8}
            >
              {active && (
                <View style={[styles.check, { backgroundColor: colors.primary }]}>
                  <Feather name="check" size={12} color={colors.primaryForeground} />
                </View>
              )}
            </TouchableOpacity>
          );
        })}
        <TouchableOpacity
          onPress={openCustom}
          style={[
            styles.swatch,
            styles.customSwatch,
            {
              backgroundColor: themePreset === 'custom' && customBackground
                ? customBackground
                : colors.secondary,
              borderColor: themePreset === 'custom' ? colors.primary : colors.border,
              borderWidth: themePreset === 'custom' ? 2.5 : 1,
            },
          ]}
          activeOpacity={0.8}
        >
          <Feather name="droplet" size={18} color={colors.primary} />
        </TouchableOpacity>
      </ScrollView>

      <View style={[styles.preview, { backgroundColor: colors.background, borderColor: colors.border }]}>
        <View style={[styles.previewCard, { backgroundColor: colors.card }, colors.cardShadow]}>
          <Text style={[styles.previewTitle, { color: colors.foreground }]}>{t('settings.themePreview')}</Text>
          <Text style={[styles.previewSub, { color: colors.mutedForeground }]}>{t('settings.themePreviewSub')}</Text>
        </View>
      </View>

      <Modal visible={customOpen} transparent animationType="fade" onRequestClose={() => setCustomOpen(false)}>
        <Pressable style={styles.overlay} onPress={() => setCustomOpen(false)}>
          <Pressable style={[styles.modal, { backgroundColor: colors.card }]} onPress={e => e.stopPropagation()}>
            <Text style={[styles.modalTitle, { color: colors.foreground }]}>{t('settings.customColor')}</Text>
            <View style={styles.swatchGrid}>
              {CUSTOM_SWATCHES.map(hex => (
                <TouchableOpacity
                  key={hex}
                  onPress={() => setHexInput(hex)}
                  style={[
                    styles.gridSwatch,
                    {
                      backgroundColor: hex,
                      borderColor: hexInput === hex ? colors.primary : colors.border,
                      borderWidth: hexInput === hex ? 2 : 1,
                    },
                  ]}
                />
              ))}
            </View>
            <TextInput
              style={[styles.input, { color: colors.foreground, borderColor: colors.border, backgroundColor: colors.secondary }]}
              value={hexInput}
              onChangeText={setHexInput}
              placeholder="#F4F6F8"
              placeholderTextColor={colors.mutedForeground}
              autoCapitalize="characters"
              maxLength={7}
            />
            <View style={[styles.previewBar, { backgroundColor: normalizeHex(hexInput) ?? colors.background }]} />
            <TouchableOpacity
              onPress={applyCustom}
              style={[styles.applyBtn, { backgroundColor: colors.primary, borderRadius: colors.radiusMd }]}
            >
              <Text style={[styles.applyText, { color: colors.primaryForeground }]}>{t('common.apply')}</Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingVertical: 4,
  },
  swatch: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  customSwatch: {
    borderStyle: 'dashed',
  },
  check: {
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  preview: {
    marginTop: spacing.md,
    padding: spacing.md,
    borderRadius: 16,
    borderWidth: 1,
  },
  previewCard: {
    padding: spacing.lg,
    borderRadius: 14,
  },
  previewTitle: {
    fontSize: 15,
    fontFamily: 'Inter_600SemiBold',
  },
  previewSub: {
    fontSize: 13,
    fontFamily: 'Inter_400Regular',
    marginTop: 4,
  },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    padding: 24,
  },
  modal: {
    borderRadius: 20,
    padding: 20,
  },
  modalTitle: {
    fontSize: 18,
    fontFamily: 'Inter_600SemiBold',
    marginBottom: 16,
  },
  swatchGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
  },
  gridSwatch: {
    width: 36,
    height: 36,
    borderRadius: 18,
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    fontFamily: 'Inter_500Medium',
    marginBottom: 12,
  },
  previewBar: {
    height: 40,
    borderRadius: 10,
    marginBottom: 16,
  },
  applyBtn: {
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  applyText: {
    fontSize: 15,
    fontFamily: 'Inter_600SemiBold',
  },
});
