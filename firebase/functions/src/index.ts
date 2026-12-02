import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';
import { onDocumentWritten } from 'firebase-functions/v2/firestore';
import { onCall, HttpsError } from 'firebase-functions/v2/https';

initializeApp();

const SUBCOLLECTIONS = ['income', 'purchases', 'wages', 'withdrawals', 'templates'] as const;
const TRANSACTION_COLLECTIONS = ['income', 'purchases', 'wages', 'withdrawals'] as const;
type TransactionCollection = (typeof TRANSACTION_COLLECTIONS)[number];

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';

function formatAmount(amount: unknown): string {
  const n = typeof amount === 'number' ? amount : Number(amount);
  if (!Number.isFinite(n)) return '0.00';
  return n.toFixed(2);
}

function entryLabel(type: TransactionCollection, data: FirebaseFirestore.DocumentData): string {
  if (type === 'purchases') return String(data.name ?? 'Purchase');
  if (type === 'wages') return String(data.worker ?? 'Wage');
  return String(data.desc ?? 'Entry');
}

function notificationTitle(type: TransactionCollection, deleted = false): string {
  if (deleted) {
    if (type === 'income') return 'Income deleted';
    if (type === 'purchases') return 'Purchase deleted';
    if (type === 'wages') return 'Wage deleted';
    return 'Withdrawal deleted';
  }
  if (type === 'income') return 'New income';
  if (type === 'purchases') return 'New purchase';
  if (type === 'wages') return 'New wage';
  return 'New withdrawal';
}

async function sendExpoPush(messages: Array<Record<string, unknown>>): Promise<void> {
  if (messages.length === 0) return;
  const chunkSize = 100;
  for (let i = 0; i < messages.length; i += chunkSize) {
    const chunk = messages.slice(i, i + chunkSize);
    const res = await fetch(EXPO_PUSH_URL, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(chunk),
    });
    if (!res.ok) {
      console.error('Expo push failed:', res.status, await res.text());
    }
  }
}

async function collectPushTokens(db: Firestore, uids: string[]): Promise<string[]> {
  const tokens: string[] = [];
  for (const uid of uids) {
    const tokensSnap = await db.collection(`users/${uid}/pushTokens`).get();
    for (const tokenDoc of tokensSnap.docs) {
      const token = tokenDoc.data().token as string | undefined;
      if (token) tokens.push(token);
    }
  }
  return tokens;
}

async function collectWorkspacePushTokens(
  db: Firestore,
  workspaceId: string,
  createdBy?: string,
  createdByDeviceId?: string,
): Promise<string[]> {
  const tokens = new Set<string>();

  const addTarget = (deviceId: string, uid: string | undefined, token: string | undefined) => {
    if (!token || token.includes('pipeline-test-only')) return;
    if (deviceId.startsWith('_push_test') || deviceId.startsWith('_pipeline_test')) return;
    if (createdByDeviceId && deviceId === createdByDeviceId) return;
    if (!createdByDeviceId && createdBy && uid === createdBy) return;
    tokens.add(token);
  };

  const targetsSnap = await db.collection(`workspaces/${workspaceId}/pushTargets`).get();
  for (const targetDoc of targetsSnap.docs) {
    const data = targetDoc.data();
    addTarget(targetDoc.id, data.uid as string | undefined, data.token as string | undefined);
  }

  const membersSnap = await db.collection(`workspaces/${workspaceId}/members`).get();
  for (const member of membersSnap.docs) {
    const tokensSnap = await db.collection(`users/${member.id}/pushTokens`).get();
    for (const tokenDoc of tokensSnap.docs) {
      const data = tokenDoc.data();
      addTarget(tokenDoc.id, member.id, data.token as string | undefined);
    }
  }

  return [...tokens];
}

async function sendPushToTokens(
  tokens: string[],
  payload: { title: string; body: string; channelId: string; data: Record<string, string> },
): Promise<void> {
  const messages = tokens.map(token => ({
    to: token,
    sound: 'default',
    title: payload.title,
    body: payload.body,
    channelId: payload.channelId,
    data: payload.data,
  }));
  await sendExpoPush(messages);
}

async function sendPushToUids(
  db: Firestore,
  uids: string[],
  payload: { title: string; body: string; channelId: string; data: Record<string, string> },
): Promise<void> {
  const tokens = await collectPushTokens(db, uids);
  await sendPushToTokens(tokens, payload);
}

async function sumCollection(db: Firestore, workspaceId: string, collectionName: string): Promise<number> {
  const snap = await db.collection(`workspaces/${workspaceId}/${collectionName}`).get();
  return snap.docs.reduce((sum, d) => sum + (Number(d.data().amount) || 0), 0);
}

async function computeNetBalance(db: Firestore, workspaceId: string): Promise<number> {
  const [income, purchases, wages, withdrawals] = await Promise.all([
    sumCollection(db, workspaceId, 'income'),
    sumCollection(db, workspaceId, 'purchases'),
    sumCollection(db, workspaceId, 'wages'),
    sumCollection(db, workspaceId, 'withdrawals'),
  ]);
  return income - purchases - wages - withdrawals;
}

async function checkLowBalance(db: Firestore, workspaceId: string): Promise<void> {
  const wsRef = db.doc(`workspaces/${workspaceId}`);
  const wsSnap = await wsRef.get();
  if (!wsSnap.exists) return;

  const data = wsSnap.data()!;
  const threshold = data.settings?.lowBalanceThreshold as number | undefined;
  if (threshold === undefined || threshold === null || !Number.isFinite(threshold)) return;

  const net = await computeNetBalance(db, workspaceId);
  const wasLow = data.lowBalanceAlertActive === true;
  const isLow = net < threshold;

  if (isLow && !wasLow) {
    const ownerId = data.ownerId as string | undefined;
    if (ownerId) {
      const wsName = String(data.name ?? 'Workspace');
      await sendPushToUids(db, [ownerId], {
        title: 'Low balance alert',
        body: `${wsName} · Net balance JD ${net.toFixed(2)} is below JD ${threshold.toFixed(2)}`,
        channelId: 'transactions',
        data: { workspaceId, type: 'low_balance' },
      });
    }
    await wsRef.update({ lowBalanceAlertActive: true });
  } else if (!isLow && wasLow) {
    await wsRef.update({ lowBalanceAlertActive: false });
  }
}

async function notifyWorkspaceMembers(
  db: Firestore,
  workspaceId: string,
  type: TransactionCollection,
  entryId: string,
  data: FirebaseFirestore.DocumentData,
  deleted = false,
): Promise<void> {
  const actorUid = (deleted
    ? (data.deletedBy as string | undefined) ?? (data.createdBy as string | undefined)
    : (data.createdBy as string | undefined));
  const actorDeviceId = (deleted
    ? (data.deletedByDeviceId as string | undefined) ?? (data.createdByDeviceId as string | undefined)
    : (data.createdByDeviceId as string | undefined));
  const label = entryLabel(type, data);
  const amount = formatAmount(data.amount);
  const date = String(data.date ?? '');
  const title = notificationTitle(type, deleted);

  const wsSnap = await db.doc(`workspaces/${workspaceId}`).get();
  const wsName = String(wsSnap.data()?.name ?? 'Workspace');
  const body = `${wsName} · ${label} · JD ${amount} · ${date}`;

  const tokens = await collectWorkspacePushTokens(db, workspaceId, actorUid, actorDeviceId);
  const logPrefix = deleted ? 'Transaction delete push' : 'Transaction push';
  console.log(`${logPrefix} workspace=${workspaceId} tokens=${tokens.length}`);

  await sendPushToTokens(tokens, {
    title,
    body,
    channelId: 'transactions',
    data: { workspaceId, type, entryId, action: deleted ? 'deleted' : 'added' },
  });
}

async function handleTransactionWritten(
  event: {
    params: { workspaceId: string; docId: string };
    data?: { before: FirebaseFirestore.DocumentSnapshot; after: FirebaseFirestore.DocumentSnapshot };
  },
  type: TransactionCollection,
): Promise<void> {
  const db = getFirestore();
  const workspaceId = event.params.workspaceId;
  const before = event.data?.before;
  const after = event.data?.after;

  if (after?.exists && !before?.exists) {
    await notifyWorkspaceMembers(db, workspaceId, type, event.params.docId, after.data()!, false);
  } else if (before?.exists && !after?.exists) {
    await notifyWorkspaceMembers(db, workspaceId, type, event.params.docId, before.data()!, true);
  }

  await checkLowBalance(db, workspaceId);
}

function transactionWrittenTrigger(type: TransactionCollection) {
  return onDocumentWritten(`workspaces/{workspaceId}/${type}/{docId}`, event =>
    handleTransactionWritten(event, type),
  );
}

export const onIncomeCreated = transactionWrittenTrigger('income');
export const onPurchaseCreated = transactionWrittenTrigger('purchases');
export const onWageCreated = transactionWrittenTrigger('wages');
export const onWithdrawalCreated = transactionWrittenTrigger('withdrawals');

async function deleteCollectionDocs(db: Firestore, colRef: FirebaseFirestore.CollectionReference) {
  const snap = await colRef.get();
  if (snap.empty) return;
  const batch = db.batch();
  snap.docs.forEach(docSnap => batch.delete(docSnap.ref));
  await batch.commit();
}

async function deleteWorkspacePhotos(
  workspaceId: string,
  workerUrl?: string,
  workerSecret?: string,
) {
  if (!workerUrl || !workerSecret) return;
  try {
    await fetch(`${workerUrl.replace(/\/$/, '')}/internal/workspace/${workspaceId}/photos`, {
      method: 'DELETE',
      headers: { 'X-Internal-Secret': workerSecret },
    });
  } catch {
    // Best-effort R2 cleanup
  }
}

async function deleteWorkspaceCompletely(
  db: Firestore,
  workspaceId: string,
  workerUrl?: string,
  workerSecret?: string,
) {
  const wsRef = db.doc(`workspaces/${workspaceId}`);
  const wsSnap = await wsRef.get();
  const inviteCode = wsSnap.data()?.inviteCode as string | undefined;

  for (const sub of SUBCOLLECTIONS) {
    await deleteCollectionDocs(db, wsRef.collection(sub));
  }
  await deleteCollectionDocs(db, wsRef.collection('members'));
  if (inviteCode) {
    await db.doc(`invites/${inviteCode}`).delete().catch(() => undefined);
  }
  await wsRef.delete();
  await deleteWorkspacePhotos(workspaceId, workerUrl, workerSecret);
}

async function transferOwnership(db: Firestore, workspaceId: string, deletingUid: string) {
  const membersSnap = await db.collection(`workspaces/${workspaceId}/members`).get();
  const others = membersSnap.docs.filter(d => d.id !== deletingUid);
  if (others.length === 0) return null;

  others.sort((a, b) => {
    const aJoined = (a.data().joinedAt as string | undefined) ?? '';
    const bJoined = (b.data().joinedAt as string | undefined) ?? '';
    return aJoined.localeCompare(bJoined);
  });

  const nextOwner = others[0]!;
  await db.doc(`workspaces/${workspaceId}`).update({ ownerId: nextOwner.id });
  await db.doc(`workspaces/${workspaceId}/members/${nextOwner.id}`).update({ role: 'owner' });
  return nextOwner.id;
}

async function listUserMemberships(db: Firestore, uid: string) {
  const snap = await db.collectionGroup('members').get();
  return snap.docs.filter(d => d.id === uid);
}

export const deleteAccount = onCall(async request => {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'Must be signed in');
  }

  const uid = request.auth.uid;
  const db = getFirestore();
  const workerUrl = process.env.WORKER_URL;
  const workerSecret = process.env.WORKER_INTERNAL_SECRET;

  const memberships = await listUserMemberships(db, uid);
  const processed = new Set<string>();

  for (const memberDoc of memberships) {
    const workspaceId = memberDoc.ref.parent.parent?.id;
    if (!workspaceId || processed.has(workspaceId)) continue;
    processed.add(workspaceId);

    const wsRef = db.doc(`workspaces/${workspaceId}`);
    const wsSnap = await wsRef.get();
    if (!wsSnap.exists) {
      await memberDoc.ref.delete().catch(() => undefined);
      continue;
    }

    const ownerId = wsSnap.data()?.ownerId as string | undefined;
    const allMembers = await wsRef.collection('members').get();
    const isOwner = ownerId === uid;
    const isSoleMember = allMembers.size <= 1;

    if (isOwner && isSoleMember) {
      await deleteWorkspaceCompletely(db, workspaceId, workerUrl, workerSecret);
    } else if (isOwner && !isSoleMember) {
      await transferOwnership(db, workspaceId, uid);
      await memberDoc.ref.delete();
    } else {
      await memberDoc.ref.delete();
    }
  }

  await db.doc(`users/${uid}`).delete().catch(() => undefined);
  await getAuth().deleteUser(uid);

  return { ok: true };
});
