import React, { useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useSettings } from '@/context/SettingsContext';
import { useToast } from '@/context/ToastContext';
import { useWorkspace } from '@/context/WorkspaceContext';
import { useColors } from '@/hooks/useColors';
import { useTranslation } from '@/hooks/useTranslation';

interface WorkspaceSwitcherSheetProps {
  visible: boolean;
  onClose: () => void;
}

export function WorkspaceSwitcherSheet({ visible, onClose }: WorkspaceSwitcherSheetProps) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { showToast } = useToast();
  const { t } = useTranslation();
  const { isRTL } = useSettings();
  const { userWorkspaces, workspaceId, switchWorkspace } = useWorkspace();
  const [switchingId, setSwitchingId] = useState<string | null>(null);

  async function handleSelect(wsId: string) {
    if (wsId === workspaceId || switchingId) return;
    setSwitchingId(wsId);
    try {
      await switchWorkspace(wsId);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      showToast(t('workspace.switched'));
      onClose();
    } catch {
      showToast(t('workspace.switchFailed'), 'error');
    } finally {
      setSwitchingId(null);
    }
  }

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable
          style={[styles.sheet, { backgroundColor: colors.card, paddingBottom: insets.bottom + 16 }]}
          onPress={e => e.stopPropagation()}
        >
          <View style={styles.handleRow}>
            <View style={[styles.handle, { backgroundColor: colors.border }]} />
          </View>

          <Text style={[styles.title, { color: colors.foreground }]}>{t('workspace.switcherTitle')}</Text>
          <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>{t('workspace.switcherSub')}</Text>

          <ScrollView showsVerticalScrollIndicator={false} style={styles.list}>
            {userWorkspaces.map(ws => {
              const isActive = ws.id === workspaceId;
              const isLoading = switchingId === ws.id;
              return (
                <TouchableOpacity
                  key={ws.id}
                  onPress={() => handleSelect(ws.id)}
                  disabled={isActive || !!switchingId}
                  style={[
                    styles.row,
                    {
                      borderColor: isActive ? colors.income : colors.border,
                      backgroundColor: isActive ? colors.incomeLight : colors.secondary,
                      opacity: switchingId && !isLoading ? 0.6 : 1,
                    },
                  ]}
                  activeOpacity={0.8}
                >
                  <View style={[styles.iconWrap, { backgroundColor: isActive ? colors.income + '25' : colors.card }]}>
                    <Feather name="briefcase" size={18} color={isActive ? colors.income : colors.mutedForeground} />
                  </View>
                  <View style={styles.rowInfo}>
                    <Text style={[styles.rowTitle, { color: colors.foreground }]} numberOfLines={1}>{ws.name}</Text>
                    <Text style={[styles.rowSub, { color: colors.mutedForeground }]}>
                      {ws.role === 'owner' ? t('workspace.roleOwner') : t('workspace.roleMember')}
                    </Text>
                  </View>
                  {isLoading ? (
                    <ActivityIndicator size="small" color={colors.income} />
                  ) : isActive ? (
                    <Feather name="check-circle" size={20} color={colors.income} />
                  ) : (
                    <Feather name={isRTL ? 'chevron-left' : 'chevron-right'} size={18} color={colors.mutedForeground} />
                  )}
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 16,
    maxHeight: '70%',
  },
  handleRow: { alignItems: 'center', paddingVertical: 10 },
  handle: { width: 40, height: 4, borderRadius: 2 },
  title: {
    fontSize: 18,
    fontFamily: 'Inter_700Bold',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 13,
    fontFamily: 'Inter_400Regular',
    marginBottom: 16,
    lineHeight: 18,
  },
  list: { flexGrow: 0 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 10,
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowInfo: { flex: 1, gap: 2 },
  rowTitle: { fontSize: 15, fontFamily: 'Inter_600SemiBold' },
  rowSub: { fontSize: 12, fontFamily: 'Inter_400Regular' },
});
