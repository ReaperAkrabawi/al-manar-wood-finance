import { FirebaseError } from 'firebase/app';

export function formatJoinWorkspaceError(
  err: unknown,
  t: (key: 'workspace.alreadyMember' | 'workspace.invalidCode' | 'workspace.permissionDenied' | 'workspace.joinFailed') => string,
): string {
  if (err instanceof FirebaseError && err.code === 'permission-denied') {
    return t('workspace.permissionDenied');
  }
  if (err instanceof Error) {
    if (err.message === 'Already a member') return t('workspace.alreadyMember');
    if (err.message === 'Invalid invite code') return t('workspace.invalidCode');
    if (
      err.message.includes('Missing or insufficient permissions')
      || err.message.includes('permission-denied')
    ) {
      return t('workspace.permissionDenied');
    }
  }
  return t('workspace.joinFailed');
}
