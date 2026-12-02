#!/usr/bin/env node
/**
 * Add a user to a workspace (member doc + activeWorkspaceId).
 * Uses Firebase CLI login credentials.
 * Usage: node scripts/add-workspace-member.cjs <workspaceId> <userUid> [email]
 */
const path = require('path');
const { initializeApp } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');
const { getFirestore } = require('firebase-admin/firestore');

async function loadFirebaseCliCredentials() {
  const toolsRoot = path.dirname(require.resolve('firebase-tools/package.json'));
  const auth = require(path.join(toolsRoot, 'lib/auth'));
  const { getCredentialPathAsync } = require(path.join(toolsRoot, 'lib/defaultCredentials'));
  const account = auth.getGlobalDefaultAccount();
  if (!account) {
    throw new Error('Not logged in. Run: npx firebase login');
  }
  const credPath = await getCredentialPathAsync(account);
  if (!credPath) {
    throw new Error('Could not load Firebase CLI credentials');
  }
  process.env.GOOGLE_APPLICATION_CREDENTIALS = credPath;
}

async function main() {
  const [workspaceId, userUid, emailArg] = process.argv.slice(2);
  if (!workspaceId || !userUid) {
    console.error('Usage: node scripts/add-workspace-member.cjs <workspaceId> <userUid> [email]');
    process.exit(1);
  }

  await loadFirebaseCliCredentials();
  initializeApp({ projectId: 'almanar-finance' });
  const db = getFirestore();
  const auth = getAuth();

  const wsRef = db.doc(`workspaces/${workspaceId}`);
  const memberRef = db.doc(`workspaces/${workspaceId}/members/${userUid}`);
  const userRef = db.doc(`users/${userUid}`);

  const wsSnap = await wsRef.get();
  if (!wsSnap.exists) {
    console.error(`Workspace not found: ${workspaceId}`);
    process.exit(1);
  }

  let email = emailArg?.trim() || undefined;
  if (!email) {
    try {
      const userRecord = await auth.getUser(userUid);
      email = userRecord.email ?? undefined;
      console.log(`Found Auth user: ${email ?? '(no email)'}`);
    } catch {
      console.warn('Auth user not found — member doc will be created without email');
    }
  }

  const existing = await memberRef.get();
  if (existing.exists) {
    console.log(`Already a member (role: ${existing.data()?.role ?? 'unknown'})`);
  } else {
    const now = new Date().toISOString();
    await memberRef.set({
      uid: userUid,
      role: 'member',
      joinedAt: now,
      ...(email ? { email } : {}),
    });
    console.log(`Added member to "${wsSnap.data()?.name ?? workspaceId}"`);
  }

  await userRef.set(
    {
      activeWorkspaceId: workspaceId,
      ...(email ? { email } : {}),
    },
    { merge: true },
  );
  console.log(`Set activeWorkspaceId = ${workspaceId}`);
  console.log('Done. User should close and reopen the app.');
}

main().catch(err => {
  console.error(err.message || err);
  process.exit(1);
});
