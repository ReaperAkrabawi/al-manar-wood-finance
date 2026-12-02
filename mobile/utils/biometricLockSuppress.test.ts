import assert from 'node:assert/strict';
import test from 'node:test';

import { LockSuppressCounter, shouldLockOnAppStateChange } from './biometricLockSuppress';

test('LockSuppressCounter acquire/release', () => {
  const counter = new LockSuppressCounter();
  assert.equal(counter.isSuppressed(), false);
  const release = counter.acquire();
  assert.equal(counter.isSuppressed(), true);
  release();
  assert.equal(counter.isSuppressed(), false);
});

test('LockSuppressCounter nested acquire', () => {
  const counter = new LockSuppressCounter();
  const a = counter.acquire();
  const b = counter.acquire();
  assert.equal(counter.isSuppressed(), true);
  a();
  assert.equal(counter.isSuppressed(), true);
  b();
  assert.equal(counter.isSuppressed(), false);
});

test('shouldLockOnAppStateChange ignores inactive (mic permission dialog)', () => {
  assert.equal(shouldLockOnAppStateChange('active', 'inactive'), false);
  assert.equal(shouldLockOnAppStateChange('active', 'background'), true);
  assert.equal(shouldLockOnAppStateChange('inactive', 'background'), false);
});
