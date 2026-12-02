import type { User } from 'firebase/auth';

import { normalizeBase64Photo } from '@/utils/photoUri';
import { getWorkerBaseUrl, isWorkerConfigured } from '@/utils/workerUrl';

export { isWorkerConfigured as isPhotoUploadConfigured };

function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function isWorkerPhotoUrl(url: string): boolean {
  const base = getWorkerBaseUrl();
  if (!base) return false;
  try {
    const workerHost = new URL(base).host;
    return url.startsWith('http') && new URL(url).host === workerHost && url.includes('/photos/');
  } catch {
    return false;
  }
}

export async function uploadPhotoFromBase64(
  workspaceId: string,
  entryType: 'income' | 'purchases',
  entryId: string,
  base64: string,
  user: User,
): Promise<string> {
  const base = getWorkerBaseUrl();
  if (!base) {
    throw new Error('Photo upload worker is not configured');
  }

  const idToken = await user.getIdToken();
  const bytes = base64ToBytes(normalizeBase64Photo(base64));

  const response = await fetch(`${base.replace(/\/$/, '')}/upload`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${idToken}`,
      'Content-Type': 'image/jpeg',
      'X-Workspace-Id': workspaceId,
      'X-Entry-Type': entryType,
      'X-Entry-Id': entryId,
    },
    body: bytes as unknown as BodyInit,
  });

  if (!response.ok) {
    const text = await response.text().catch(() => '');
    throw new Error(text || `Upload failed (${response.status})`);
  }

  const data = (await response.json()) as { url: string };
  return data.url;
}

export async function deletePhoto(
  workspaceId: string,
  entryType: 'income' | 'purchases',
  entryId: string,
  user: User,
): Promise<void> {
  const base = getWorkerBaseUrl();
  if (!base) return;

  const idToken = await user.getIdToken();
  await fetch(`${base.replace(/\/$/, '')}/photo`, {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${idToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ workspaceId, entryType, entryId }),
  });
}
