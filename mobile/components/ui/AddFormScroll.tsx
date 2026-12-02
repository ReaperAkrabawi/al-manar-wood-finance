import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

interface AddFormScrollProps {
  children: React.ReactNode;
  bottomInset?: number;
}

export function AddFormScroll({ children, bottomInset = 0 }: AddFormScrollProps) {
  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={[styles.content, { paddingBottom: bottomInset }]}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.body}>{children}</View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
    width: '100%',
  },
  content: {
    flexGrow: 1,
    alignItems: 'stretch',
    width: '100%',
  },
  body: {
    width: '100%',
    alignSelf: 'stretch',
    paddingHorizontal: 16,
    paddingTop: 16,
  },
});
