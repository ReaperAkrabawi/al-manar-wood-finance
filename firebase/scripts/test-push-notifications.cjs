#!/usr/bin/env node
/**
 * Push notification pipeline test (live Firebase + Expo).
 *
 * Usage:
 *   node scripts/test-push-notifications.cjs <workspaceId>
 *   node scripts/test-push-notifications.cjs --auto
 *   node scripts/test-push-notifications.cjs <workspaceId> --creator-uid <uid> --creator-device-id <id>
 */
const { execSync } = require('child_process');
const path = require('path');

const functionsDir = path.resolve(__dirname, '../functions');
const admin = require(path.join(functionsDir, 'node_modules/firebase-admin'));

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';
const LOG_WAIT_MS = 12000;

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

function parseArgs(argv) {
  const args = {
    workspaceId: null,
    auto: false,
    creatorUid: '_push_test_creator',
    creatorDeviceId: '_push_test_device',
    skipExpoTicket: false,
  };
  const positional = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--auto') args.auto = true;
    else if (a === '--skip-expo-ticket') args.skipExpoTicket = true;
    else if (a === '--creator-uid') args.creatorUid = argv[++i];
    else if (a === '--creator-device-id') args.creatorDeviceId = argv[++i];
    else if (!a.startsWith('--')) positional.push(a);
  }
  if (positional[0]) args.workspaceId = positional[0];
  return args;
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function findWorkspaceWithPushTargets(db) {
  const wsSnap = await db.collection('workspaces').limit(50).get();
  for (const wsDoc of wsSnap.docs) {
    const targets = await ensurePushTargets(db, wsDoc.id);
    if (targets.length > 0) return wsDoc.id;
  }
  return null;
}

async function listPushTargets(db, workspaceId) {
  const snap = await db.collection(`workspaces/${workspaceId}/pushTargets`).get();
  return snap.docs.map(doc => ({
    deviceId: doc.id,
    uid: doc.data().uid,
    token: doc.data().token,
    platform: doc.data().platform,
  }));
}

async function collectMemberPushTokens(db, workspaceId) {
  const members = await db.collection(`workspaces/${workspaceId}/members`).get();
  const targets = [];
  for (const member of members.docs) {
    const uid = member.id;
    const tokensSnap = await db.collection(`users/${uid}/pushTokens`).get();
    for (const tokenDoc of tokensSnap.docs) {
      const data = tokenDoc.data();
      if (!data.token) continue;
      targets.push({
        deviceId: tokenDoc.id,
        uid,
        token: data.token,
        platform: data.platform,
      });
    }
  }
  return targets;
}

async function ensurePushTargets(db, workspaceId) {
  let targets = await listPushTargets(db, workspaceId);
  if (targets.length > 0) return targets;

  const fromUsers = await collectMemberPushTokens(db, workspaceId);
  if (fromUsers.length === 0) return [];

  console.log(`No pushTargets — mirroring ${fromUsers.length} token(s) from users/*/pushTokens`);
  const batch = db.batch();
  for (const t of fromUsers) {
    const ref = db.doc(`workspaces/${workspaceId}/pushTargets/${t.deviceId}`);
    batch.set(ref, {
      uid: t.uid,
      token: t.token,
      platform: t.platform ?? 'android',
      updatedAt: new Date().toISOString(),
    });
  }
  await batch.commit();
  return listPushTargets(db, workspaceId);
}

async function testExpoTicket(token) {
  const res = await fetch(EXPO_PUSH_URL, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify([{
      to: token,
      sound: 'default',
      title: 'Al Manar push test',
      body: 'Automated pipeline check — you can ignore this.',
      channelId: 'transactions',
      data: { type: 'test' },
    }]),
  });
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`Expo push HTTP ${res.status}: ${text}`);
  }
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error(`Expo push invalid JSON: ${text}`);
  }
  const tickets = json.data ?? json;
  const ticket = Array.isArray(tickets) ? tickets[0] : tickets;
  if (!ticket || ticket.status !== 'ok') {
    const details = ticket?.details ?? ticket?.message ?? text;
    throw new Error(`Expo ticket not ok: ${JSON.stringify(details)}`);
  }
  console.log('✓ Expo ticket status: ok');
}

function fetchFunctionLogs() {
  const firebaseDir = path.resolve(__dirname, '..');
  try {
    return execSync(
      'npx firebase-tools functions:log --only onPurchaseCreated 2>&1',
      { cwd: firebaseDir, encoding: 'utf8', maxBuffer: 4 * 1024 * 1024 },
    );
  } catch (err) {
    return err.stdout?.toString() ?? err.message ?? '';
  }
}

function assertLogContains(logs, pattern, label) {
  if (!pattern.test(logs)) {
    console.error(`\n❌ ${label} — expected log matching ${pattern}`);
    console.error('Recent logs:\n', logs.slice(-3000));
    throw new Error(label);
  }
  console.log(`✓ ${label}`);
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const envExpoToken = process.env.EXPO_PUSH_TOKEN?.trim();

  await loadFirebaseCliCredentials();
  admin.initializeApp({ projectId: 'almanar-finance' });
  const db = admin.firestore();

  let workspaceId = args.workspaceId;
  if (args.auto || !workspaceId) {
    workspaceId = await findWorkspaceWithPushTargets(db);
    if (!workspaceId) {
      console.error('❌ No workspace with pushTargets found.');
      console.error('Open the Android app, sign in, enable Transaction alerts, allow notifications, then retry.');
      process.exit(1);
    }
    console.log(`Using workspace with pushTargets: ${workspaceId}`);
  }

  const wsSnap = await db.doc(`workspaces/${workspaceId}`).get();
  if (!wsSnap.exists) {
    console.error(`❌ Workspace not found: ${workspaceId}`);
    process.exit(1);
  }

  console.log(`\n=== Push notification test: ${wsSnap.data()?.name ?? workspaceId} ===\n`);

  let targets = await ensurePushTargets(db, workspaceId);
  if (targets.length === 0 && envExpoToken) {
    const deviceId = '_push_test_device';
    const uid = args.creatorUid;
    await db.doc(`workspaces/${workspaceId}/pushTargets/${deviceId}`).set({
      uid,
      token: envExpoToken,
      platform: 'android',
      updatedAt: new Date().toISOString(),
    });
    targets = await listPushTargets(db, workspaceId);
    console.log(`Seeded pushTarget from EXPO_PUSH_TOKEN env (${deviceId})`);
  }
  targets = targets.length ? targets : await ensurePushTargets(db, workspaceId);
  if (targets.length === 0 && args.skipExpoTicket) {
    const deviceId = '_pipeline_test_device';
    await db.doc(`workspaces/${workspaceId}/pushTargets/${deviceId}`).set({
      uid: '_pipeline_test_uid',
      token: 'ExponentPushToken[pipeline-test-only]',
      platform: 'android',
      updatedAt: new Date().toISOString(),
    });
    targets = await listPushTargets(db, workspaceId);
    console.log('Seeded synthetic pushTarget for pipeline-only test');
  }
  if (targets.length === 0) {
    console.error('❌ No pushTargets in workspace.');
    console.error('On the receiving Android phone: open app → Settings → enable Transaction alerts → allow notifications.');
    process.exit(1);
  }
  console.log(`✓ pushTargets found: ${targets.length}`);
  for (const t of targets) {
    const masked = t.token ? `${t.token.slice(0, 20)}…` : '(no token)';
    console.log(`  - device=${t.deviceId} uid=${t.uid} platform=${t.platform ?? '?'} token=${masked}`);
  }

  const testToken = targets.find(t => t.token)?.token;
  if (!testToken) {
    console.error('❌ pushTargets exist but none have a token field.');
    process.exit(1);
  }

  console.log('\n--- Direct Expo delivery ---');
  if (args.skipExpoTicket) {
    console.log('⊘ Skipped (--skip-expo-ticket); install APK and re-run without this flag for device delivery');
  } else {
    await testExpoTicket(testToken);
  }

  const testDocId = `_push_test_${Date.now()}`;
  const purchaseRef = db.doc(`workspaces/${workspaceId}/purchases/${testDocId}`);
  const now = new Date().toISOString();
  const testPurchase = {
    id: testDocId,
    name: 'Push test purchase',
    amount: 1,
    date: now.split('T')[0],
    category: 'test',
    createdBy: args.creatorUid,
    createdByDeviceId: args.creatorDeviceId,
    createdAt: now,
    updatedAt: now,
  };

  console.log('\n--- Add pipeline (Firestore → Cloud Function) ---');
  await purchaseRef.set(testPurchase);
  console.log(`Wrote test purchase ${testDocId}, waiting ${LOG_WAIT_MS / 1000}s for function…`);
  await sleep(LOG_WAIT_MS);
  const addLogs = fetchFunctionLogs();
  assertLogContains(
    addLogs,
    new RegExp(`Transaction push workspace=${workspaceId} tokens=[1-9]`),
    'Add: Cloud Function sent push (tokens>=1)',
  );

  console.log('\n--- Delete pipeline (Firestore → Cloud Function) ---');
  await purchaseRef.update({
    deletedBy: args.creatorUid,
    deletedByDeviceId: args.creatorDeviceId,
  });
  await purchaseRef.delete();
  console.log(`Deleted test purchase, waiting ${LOG_WAIT_MS / 1000}s for function…`);
  await sleep(LOG_WAIT_MS);
  const deleteLogs = fetchFunctionLogs();
  assertLogContains(
    deleteLogs,
    new RegExp(`Transaction delete push workspace=${workspaceId} tokens=[1-9]`),
    'Delete: Cloud Function sent push (tokens>=1)',
  );

  console.log('\n✅ All automated push checks passed.\n');

  for (const deviceId of ['_pipeline_test_device', '_push_test_device']) {
    await db.doc(`workspaces/${workspaceId}/pushTargets/${deviceId}`).delete().catch(() => undefined);
  }
}

main().catch(err => {
  console.error(`\n❌ ${err.message || err}\n`);
  process.exit(1);
});
