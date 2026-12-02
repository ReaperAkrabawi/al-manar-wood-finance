import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import { useColors } from '@/hooks/useColors';

interface QuickAction {
  label: string;
  icon: keyof typeof Feather.glyphMap;
  route: string;
  color: string;
}

interface QuickActionGridProps {
  actions: QuickAction[];
}

export function QuickActionGrid({ actions }: QuickActionGridProps) {
  const colors = useColors();

  return (
    <View style={styles.row}>
      {actions.map(a => (
        <TouchableOpacity
          key={a.route}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            router.push(a.route as any);
          }}
          style={styles.item}
          activeOpacity={0.8}
        >
          <View style={[styles.iconCircle, { backgroundColor: a.color }]}>
            <Feather name={a.icon} size={22} color="#FFFFFF" />
          </View>
          <Text style={[styles.label, { color: colors.foreground }]} numberOfLines={1}>
            {a.label}
          </Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: 8,
  },
  item: {
    flex: 1,
    alignItems: 'center',
    gap: 8,
  },
  iconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontSize: 11,
    fontFamily: 'Inter_600SemiBold',
    textAlign: 'center',
  },
});
