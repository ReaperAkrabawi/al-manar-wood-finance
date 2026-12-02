import type { Env } from './index';

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';

export type TransactionType = 'income' | 'purchases' | 'wages' | 'withdrawals';
export type TransactionAction = 'added' | 'deleted';

export interface NotifyTransactionBody {
  workspaceId: string;
  type: TransactionType;
  action?: TransactionAction;
  entryId: string;
  amount: number;
  date: string;
  createdByDeviceId?: string;
  desc?: string;
  name?: string;
  worker?: string;
}

function firestoreBase(projectId: string) {
  return `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents`;
}

function readStringField(fields: Record<string, { stringValue?: string }> | undefined, key: string): string {
  return fields?.[key]?.stringValue ?? '';
}

async function firestoreGet(path: string, idToken: string): Promise<Response> {
  return fetch(path, { headers: { Authorization: `Bearer ${idToken}` } });
}

function entryLabel(body: NotifyTransactionBody): string {
  if (body.type === 'purchases') return body.name?.trim() || 'Purchase';
  if (body.type === 'wages') return body.worker?.trim() || 'Wage';
  return body.desc?.trim() || 'Entry';
}

function notificationTitle(type: TransactionType, action: TransactionAction = 'added'): string {
  if (action === 'deleted') {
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
  const res = await fetch(EXPO_PUSH_URL, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(messages),
  });
  if (!res.ok) {
    console.error('Expo push failed:', res.status, await res.text());
  }
}

export async function notifyWorkspaceTransaction(
  env: Env,
  callerUid: string,
  idToken: string,
  body: NotifyTransactionBody,
): Promise<void> {
  const base = firestoreBase(env.FIREBASE_PROJECT_ID);
  const { workspaceId } = body;

  const wsRes = await firestoreGet(`${base}/workspaces/${workspaceId}`, idToken);
  if (!wsRes.ok) throw new Error('Workspace not found');
  const wsJson = await wsRes.json() as { fields?: Record<string, { stringValue?: string }> };
  const wsName = readStringField(wsJson.fields, 'name') || 'Workspace';

  const targetsRes = await firestoreGet(`${base}/workspaces/${workspaceId}/pushTargets`, idToken);
  if (!targetsRes.ok) return;
  const targetsJson = await targetsRes.json() as {
    documents?: Array<{ name: string; fields?: Record<string, { stringValue?: string }> }>;
  };

  const tokens: string[] = [];
  for (const doc of targetsJson.documents ?? []) {
    const deviceId = doc.name.split('/').pop() ?? '';
    if (deviceId.startsWith('_push_test') || deviceId.startsWith('_pipeline_test')) continue;
    if (body.createdByDeviceId && deviceId === body.createdByDeviceId) continue;
    const uid = readStringField(doc.fields, 'uid');
    const token = readStringField(doc.fields, 'token');
    if (!token || token.includes('pipeline-test-only')) continue;
    if (!body.createdByDeviceId && uid === callerUid) continue;
    tokens.push(token);
  }

  if (tokens.length === 0) return;

  const amount = Number.isFinite(body.amount) ? body.amount.toFixed(2) : '0.00';
  const label = entryLabel(body);
  const action = body.action ?? 'added';
  const title = notificationTitle(body.type, action);
  const messageBody = `${wsName} · ${label} · JD ${amount} · ${body.date}`;

  await sendExpoPush(
    tokens.map(token => ({
      to: token,
      sound: 'default',
      title,
      body: messageBody,
      channelId: 'transactions',
      data: {
        workspaceId,
        type: body.type,
        entryId: body.entryId,
        action,
      },
    })),
  );
}
