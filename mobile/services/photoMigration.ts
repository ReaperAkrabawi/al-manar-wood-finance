import {
  collection,
  doc,
  getDoc,
  getDocs,
  updateDoc,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';

import { getFirebaseDb } from '@/lib/firebase';
import { isPhotoUploadConfigured, uploadPhotoFromBase64 } from '@/services/photoUpload';
import { isBase64Photo } from '@/utils/photoUri';

export interface PhotoMigrationResult {
  migrated: number;
  failed: number;
}

async function migrateCollection(
  workspaceId: string,
  entryType: 'income' | 'purchases',
  user: User,
): Promise<{ migrated: number; failed: number }> {
  const db = getFirebaseDb();
  const snap = await getDocs(collection(db, 'workspaces', workspaceId, entryType));
  let migrated = 0;
  let failed = 0;

  for (const docSnap of snap.docs) {
    const photo = docSnap.data().photo as string | undefined;
    if (!photo || !isBase64Photo(photo)) continue;

    try {
      const url = await uploadPhotoFromBase64(workspaceId, entryType, docSnap.id, photo, user);
      await updateDoc(doc(db, 'workspaces', workspaceId, entryType, docSnap.id), {
        photo: url,
        updatedAt: new Date().toISOString(),
      });
      migrated++;
    } catch (err) {
      console.error(`Photo migration failed for ${entryType}/${docSnap.id}:`, err);
      failed++;
    }
  }

  return { migrated, failed };
}

/** Upload legacy base64 photos stored in Firestore to Cloudflare R2. */
export async function runPhotoMigration(
  workspaceId: string,
  user: User,
): Promise<PhotoMigrationResult> {
  if (!isPhotoUploadConfigured()) return { migrated: 0, failed: 0 };

  const db = getFirebaseDb();
  const wsRef = doc(db, 'workspaces', workspaceId);
  const wsSnap = await getDoc(wsRef);
  if (wsSnap.data()?.photosMigratedAt) return { migrated: 0, failed: 0 };

  const income = await migrateCollection(workspaceId, 'income', user);
  const purchases = await migrateCollection(workspaceId, 'purchases', user);
  const migrated = income.migrated + purchases.migrated;
  const failed = income.failed + purchases.failed;

  if (failed === 0) {
    await updateDoc(wsRef, { photosMigratedAt: new Date().toISOString() });
  }

  return { migrated, failed };
}
