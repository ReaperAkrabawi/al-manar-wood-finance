import { useEffect, useMemo } from 'react';
import { AppState, Platform } from 'react-native';

import { useAuth } from '@/context/AuthContext';
import { useSettings } from '@/context/SettingsContext';
import { useWorkspace } from '@/context/WorkspaceContext';
import { removePushToken, setupPushNotifications } from '@/services/pushNotifications';

export function usePushNotifications() {
  const { user } = useAuth();
  const { transactionNotifications } = useSettings();
  const { userWorkspaces, workspaceId } = useWorkspace();
  const workspaceIds = useMemo(() => {
    const ids = userWorkspaces.map(w => w.id);
    if (workspaceId && !ids.includes(workspaceId)) ids.push(workspaceId);
    return ids;
  }, [userWorkspaces, workspaceId]);

  useEffect(() => {
    if (Platform.OS !== 'android' || !user) return;

    if (transactionNotifications) {
      setupPushNotifications(user.uid, workspaceIds).catch(err => {
        console.error('Push notification setup failed:', err);
      });
    } else {
      removePushToken(user.uid, workspaceIds).catch(err => {
        console.error('Push token removal failed:', err);
      });
    }
  }, [user, transactionNotifications, workspaceIds, workspaceId]);

  useEffect(() => {
    if (Platform.OS !== 'android' || !user || !transactionNotifications) return;

    const sub = AppState.addEventListener('change', state => {
      if (state === 'active') {
        setupPushNotifications(user.uid, workspaceIds).catch(() => undefined);
      }
    });
    return () => sub.remove();
  }, [user, transactionNotifications, workspaceIds]);
}
