import assert from 'node:assert/strict';
import test from 'node:test';
import { FirebaseError } from 'firebase/app';

import { formatJoinWorkspaceError } from './workspaceErrors';

const t = (key: string) => key;

test('formatJoinWorkspaceError maps permission denied', () => {
  const err = new FirebaseError('permission-denied', 'Missing or insufficient permissions.');
  assert.equal(formatJoinWorkspaceError(err, t), 'workspace.permissionDenied');
});

test('formatJoinWorkspaceError maps invalid code', () => {
  assert.equal(formatJoinWorkspaceError(new Error('Invalid invite code'), t), 'workspace.invalidCode');
});

test('formatJoinWorkspaceError maps already member', () => {
  assert.equal(formatJoinWorkspaceError(new Error('Already a member'), t), 'workspace.alreadyMember');
});

test('formatJoinWorkspaceError falls back to join failed', () => {
  assert.equal(formatJoinWorkspaceError(new Error('Something else'), t), 'workspace.joinFailed');
});
