import { Feather } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useColors } from '@/hooks/useColors';

export interface FormFieldRow {
  icon: keyof typeof Feather.glyphMap;
  iconBg: string;
  iconColor: string;
  children: React.ReactNode;
}

interface FormFieldCardProps {
  rows: FormFieldRow[];
}

export function FormFieldCard({ rows }: FormFieldCardProps) {
  const colors = useColors();

  return (
    <View style={[styles.card, { backgroundColor: colors.card }]}>
      {rows.map((row, i) => (
        <React.Fragment key={i}>
          {i > 0 && <View style={[styles.divider, { backgroundColor: colors.border }]} />}
          <View style={styles.row}>
            <View style={[styles.iconWrap, { backgroundColor: row.iconBg }]}>
              <Feather name={row.icon} size={16} color={row.iconColor} />
            </View>
            <View style={styles.field}>{row.children}</View>
          </View>
        </React.Fragment>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    alignSelf: 'stretch',
    width: '100%',
    borderRadius: 24,
    padding: 4,
    marginBottom: 16,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  field: {
    flex: 1,
    minHeight: 36,
  },
  divider: {
    height: 1,
    marginHorizontal: 14,
  },
});
