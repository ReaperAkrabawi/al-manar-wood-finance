import * as Application from 'expo-application';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import type { PermissionResponse } from 'expo-modules-core';
import { PermissionStatus } from 'expo-modules-core';
import { deleteDoc, doc, setDoc } from 'firebase/firestore';
import { Platform } from 'react-native';

import { getFirebaseDb, isFirebaseConfigured } from '@/lib/firebase';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

function getDeviceId(): string {
  if (Platform.OS === 'android' && Application.getAndroidId()) {
    return Application.getAndroidId()!;
  }
  return Constants.installationId ?? Constants.sessionId ?? 'default-device';
}

async function resolveDeviceId(): Promise<string> {
  if (Platform.OS === 'ios') {
    const iosId = await Application.getIosIdForVendorAsync();
    if (iosId) return iosId;
  }
  return getDeviceId();
}

export async function getPushDeviceId(): Promise<string> {
  return resolveDeviceId();
}

export async function registerForPushNotifications(): Promise<string | null> {
  if (Platform.OS === 'web' || !Device.isDevice) return null;
  if (!isFirebaseConfigured) return null;

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('transactions', {
      name: 'Transactions',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
    });
  }

  const existing = await Notifications.getPermissionsAsync() as PermissionResponse;
  let allowed = existing.status === PermissionStatus.GRANTED;
  if (!allowed) {
    const requested = await Notifications.requestPermissionsAsync() as PermissionResponse;
    allowed = requested.status === PermissionStatus.GRANTED;
  }
  if (!allowed) return null;

  const projectId = Constants.expoConfig?.extra?.eas?.projectId
    ?? Constants.easConfig?.projectId;
  if (!projectId) {
    console.warn('Expo project ID missing — cannot register push token');
    return null;
  }

  const tokenData = await Notifications.getExpoPushTokenAsync({ projectId });
  return tokenData.data;
}

export async function savePushToken(uid: string, token: string, workspaceIds: string[] = []): Promise<void> {
  const db = getFirebaseDb();
  const deviceId = await resolveDeviceId();
  const payload = {
    token,
    platform: Platform.OS,
    updatedAt: new Date().toISOString(),
  };
  await setDoc(doc(db, 'users', uid, 'pushTokens', deviceId), payload);

  const target = { uid, token, platform: Platform.OS, updatedAt: payload.updatedAt };
  await Promise.all(
    workspaceIds.map(wsId =>
      setDoc(doc(db, 'workspaces', wsId, 'pushTargets', deviceId), target),
    ),
  );
}

export async function removePushToken(uid: string, workspaceIds: string[] = []): Promise<void> {
  if (!isFirebaseConfigured) return;
  const db = getFirebaseDb();
  const deviceId = await resolveDeviceId();
  await deleteDoc(doc(db, 'users', uid, 'pushTokens', deviceId)).catch(() => undefined);
  await Promise.all(
    workspaceIds.map(wsId =>
      deleteDoc(doc(db, 'workspaces', wsId, 'pushTargets', deviceId)).catch(() => undefined),
    ),
  );
}

export async function setupPushNotifications(uid: string, workspaceIds: string[] = []): Promise<boolean> {
  const token = await registerForPushNotifications();
  if (!token) {
    console.warn('Push setup skipped: no token (permission denied, emulator, or missing project ID)');
    return false;
  }
  await savePushToken(uid, token, workspaceIds);
  console.log('Push token saved for workspaces:', workspaceIds.join(', ') || '(none)');
  return true;
}
