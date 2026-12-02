import { Feather } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';

import type { GradientKey } from '@/constants/gradients';
import { useColors } from '@/hooks/useColors';

interface FormHeaderProps {
  title: string;
  onSave: () => void;
  onSaveLongPress?: () => void;
  saveLabel?: string;
  gradientKey?: GradientKey;
}

export function FormHeader({
  title,
  onSave,
  onSaveLongPress,
  saveLabel = 'Save',
  gradientKey = 'income',
}: FormHeaderProps) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const saveColor = colors.gradients[gradientKey][1];

  return (
    <View style={[styles.header, { paddingTop: insets.top + 8, backgroundColor: colors.background }]}>
      <TouchableOpacity onPress={() => router.back()} hitSlop={12} style={styles.backBtn}>
        <Feather name="x" size={22} color={colors.foreground} />
      </TouchableOpacity>
      <Text style={[styles.title, { color: colors.foreground }]}>{title}</Text>
      <TouchableOpacity
        onPress={onSave}
        onLongPress={onSaveLongPress}
        style={[styles.saveBtn, { backgroundColor: saveColor }]}
        activeOpacity={0.8}
      >
        <Text style={styles.saveText}>{saveLabel}</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  backBtn: {
    width: 40,
    alignItems: 'flex-start',
  },
  title: {
    flex: 1,
    fontSize: 17,
    fontFamily: 'Inter_600SemiBold',
    textAlign: 'center',
  },
  saveBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 999,
    minWidth: 64,
    alignItems: 'center',
  },
  saveText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontFamily: 'Inter_600SemiBold',
  },
});
