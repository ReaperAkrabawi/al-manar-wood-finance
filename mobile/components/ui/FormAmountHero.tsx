import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import type { GradientKey } from '@/constants/gradients';
import { useColors } from '@/hooks/useColors';

interface FormAmountHeroProps {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  gradientKey?: GradientKey;
  autoFocus?: boolean;
}

export function FormAmountHero({
  label,
  value,
  onChangeText,
  placeholder,
  gradientKey = 'incomeForm',
  autoFocus,
}: FormAmountHeroProps) {
  const colors = useColors();
  const stops = colors.gradients[gradientKey];

  return (
    <View style={styles.wrap}>
      <LinearGradient
        colors={[...stops]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.card}
      >
        <Text style={styles.label}>{label}</Text>
        <View style={styles.row}>
          <Text style={styles.currency}>JD</Text>
          <TextInput
            style={styles.input}
            value={value}
            onChangeText={onChangeText}
            keyboardType="decimal-pad"
            placeholder={placeholder}
            placeholderTextColor="rgba(255,255,255,0.4)"
            autoFocus={autoFocus}
          />
        </View>
      </LinearGradient>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignSelf: 'stretch',
    width: '100%',
    marginBottom: 16,
    borderRadius: 24,
    overflow: 'hidden',
  },
  card: {
    padding: 24,
  },
  label: {
    fontSize: 12,
    fontFamily: 'Inter_700Bold',
    letterSpacing: 1,
    textTransform: 'uppercase',
    color: 'rgba(255,255,255,0.8)',
    marginBottom: 12,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    direction: 'ltr',
  },
  currency: {
    fontSize: 28,
    fontFamily: 'Inter_700Bold',
    color: '#FFFFFF',
  },
  input: {
    flex: 1,
    minWidth: 0,
    fontSize: 40,
    fontFamily: 'Inter_700Bold',
    color: '#FFFFFF',
    padding: 0,
    textAlign: 'left',
  },
});
