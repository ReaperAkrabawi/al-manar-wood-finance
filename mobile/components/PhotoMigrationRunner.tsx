import React, { useEffect, useRef } from 'react';

import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { useWorkspace } from '@/context/WorkspaceContext';
import { useTranslation } from '@/hooks/useTranslation';
import { isFirebaseConfigured } from '@/lib/firebase';

export function PhotoMigrationRunner() {
  const { user } = useAuth();
  const { workspaceId } = useWorkspace();
  const { showToast } = useToast();
  const { t } = useTranslation();
  const ranRef = useRef<string | null>(null);

  useEffect(() => {
    if (!isFirebaseConfigured || !user || !workspaceId) return;

    const key = `${user.uid}:${workspaceId}`;
    if (ranRef.current === key) return;
    ranRef.current = key;

    (async () => {
      const sync = await import('@/services/syncMigration');
      await sync.runSyncMigration(user.uid, workspaceId, user).catch(() => {});

      const photos = await import('@/services/photoMigration');
      const result = await photos.runPhotoMigration(workspaceId, user).catch(() => ({
        migrated: 0,
        failed: 0,
      }));

      if (result.migrated > 0) {
        showToast(t('toasts.photosMigrated', { count: result.migrated }));
      }
    })();
  }, [user, workspaceId, showToast, t]);

  return null;
}
