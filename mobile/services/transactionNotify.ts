import { getAuth } from 'firebase/auth';

import { getWorkerBaseUrl, isWorkerConfigured } from '@/utils/workerUrl';

export type TransactionNotifyType = 'income' | 'purchases' | 'wages' | 'withdrawals';
export type TransactionNotifyAction = 'added' | 'deleted';

export interface NotifyTransactionParams {
  workspaceId: string;
  type: TransactionNotifyType;
  action?: TransactionNotifyAction;
  entryId: string;
  amount: number;
  date: string;
  createdByDeviceId?: string;
  desc?: string;
  name?: string;
  worker?: string;
}

async function notifyTransactionChange(params: NotifyTransactionParams): Promise<void> {
  if (!isWorkerConfigured()) return;

  const user = getAuth().currentUser;
  if (!user) return;

  const base = getWorkerBaseUrl()!.replace(/\/$/, '');
  const token = await user.getIdToken();

  await fetch(`${base}/notify/transaction`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ action: 'added', ...params }),
  }).catch(err => {
    console.warn('Transaction notify failed:', err);
  });
}

export async function notifyTransactionDeleted(params: NotifyTransactionParams): Promise<void> {
  await notifyTransactionChange({ ...params, action: 'deleted' });
}
