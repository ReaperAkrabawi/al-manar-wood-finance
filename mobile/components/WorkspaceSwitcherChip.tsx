import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, type ViewStyle } from 'react-native';
import { Feather } from '@expo/vector-icons';

import { WorkspaceSwitcherSheet } from '@/components/WorkspaceSwitcherSheet';
import { useSettings } from '@/context/SettingsContext';
import { useWorkspace } from '@/context/WorkspaceContext';
import { useColors } from '@/hooks/useColors';

interface WorkspaceSwitcherChipProps {
  variant?: 'hero' | 'muted';
  style?: ViewStyle;
  onBeforeOpen?: () => void;
}

export function WorkspaceSwitcherChip({
  variant = 'hero',
  style,
  onBeforeOpen,
}: WorkspaceSwitcherChipProps) {
  const colors = useColors();
  const { isRTL } = useSettings();
  const { workspace, userWorkspaces } = useWorkspace();
  const [sheetOpen, setSheetOpen] = useState(false);

  if (userWorkspaces.length <= 1) return null;

  const isHero = variant === 'hero';
  const chevron = isRTL ? 'chevron-left' : 'chevron-down';

  function openSheet() {
    onBeforeOpen?.();
    setSheetOpen(true);
  }

  return (
    <>
      <TouchableOpacity
        onPress={openSheet}
        activeOpacity={0.8}
        style={[
          styles.chip,
          isHero ? styles.chipHero : styles.chipMuted,
          style,
        ]}
      >
        <Feather
          name="briefcase"
          size={14}
          color={isHero ? 'rgba(255,255,255,0.9)' : colors.mutedForeground}
        />
        <Text
          style={[
            styles.label,
            isHero ? styles.labelHero : { color: colors.foreground },
          ]}
          numberOfLines={1}
        >
          {workspace?.name ?? 'Workspace'}
        </Text>
        <Feather
          name={chevron}
          size={14}
          color={isHero ? 'rgba(255,255,255,0.75)' : colors.mutedForeground}
        />
      </TouchableOpacity>

      <WorkspaceSwitcherSheet visible={sheetOpen} onClose={() => setSheetOpen(false)} />
    </>
  );
}

/** Opens the workspace switcher sheet programmatically (e.g. from Settings row). */
export function WorkspaceSwitcherTrigger({
  children,
}: {
  children: (props: { open: () => void; hasMultiple: boolean }) => React.ReactNode;
}) {
  const { userWorkspaces } = useWorkspace();
  const [sheetOpen, setSheetOpen] = useState(false);
  const hasMultiple = userWorkspaces.length > 1;

  return (
    <>
      {children({ open: () => setSheetOpen(true), hasMultiple })}
      {hasMultiple ? (
        <WorkspaceSwitcherSheet visible={sheetOpen} onClose={() => setSheetOpen(false)} />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    maxWidth: '100%',
  },
  chipHero: {
    marginTop: 10,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
  },
  chipMuted: {
    marginTop: 0,
    paddingHorizontal: 0,
    paddingVertical: 0,
  },
  label: {
    fontSize: 13,
    fontFamily: 'Inter_500Medium',
    flexShrink: 1,
  },
  labelHero: {
    color: 'rgba(255,255,255,0.95)',
  },
});
