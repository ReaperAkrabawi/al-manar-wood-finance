import AsyncStorage from '@react-native-async-storage/async-storage';
import type { FirebaseApp } from 'firebase/app';
import {
  getAuth,
  initializeAuth,
  // RN auth entry (via metro) exports this; default web typings do not.
  // @ts-expect-error React Native persistence helper
  getReactNativePersistence,
  type Auth,
} from 'firebase/auth';

/**
 * Persist auth with AsyncStorage so sessions survive app restarts.
 * Falls back to getAuth if Auth was already initialized (Fast Refresh).
 */
export function initAuth(app: FirebaseApp): Auth {
  try {
    return initializeAuth(app, {
      persistence: getReactNativePersistence(AsyncStorage),
    });
  } catch {
    return getAuth(app);
  }
}
