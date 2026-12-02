import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { doc, onSnapshot, updateDoc } from 'firebase/firestore';
import { I18nManager, Platform, useColorScheme } from 'react-native';

import { useWorkspace } from '@/context/WorkspaceContext';
import { getFirebaseDb, isFirebaseConfigured } from '@/lib/firebase';
import {
  isBiometricLoginEnabled,
  migrateLegacyPin,
} from '@/services/biometricAuth';
import { LockSuppressCounter } from '@/utils/biometricLockSuppress';
import type {
  AppLanguage,
  AppSettings,
  LocalThemeSettings,
  ThemeMode,
  ThemePreset,
  WorkspaceSettings,
} from '@/types';

const LEGACY_KEY = 'almanar_settings';
const LOCAL_THEME_KEY = 'almanar_local_theme';
const LOCAL_NOTIFICATIONS_KEY = 'almanar_transaction_notifications';

const SYNCED_KEYS: (keyof WorkspaceSettings)[] = [
  'incomeGoal',
  'lowBalanceThreshold',
  'darkMode',
  'language',
];

interface SettingsContextValue {
  settings: AppSettings;
  updateSettings: (updates: Partial<AppSettings>) => Promise<void>;
  isDark: boolean;
  isRTL: boolean;
  language: AppLanguage;
  themePreset: ThemePreset;
  customBackground?: string;
  themeMode: ThemeMode;
  setThemeMode: (mode: ThemeMode) => Promise<void>;
  setThemePreset: (preset: ThemePreset) => Promise<void>;
  setCustomBackground: (hex: string) => Promise<void>;
  resetTheme: () => Promise<void>;
  biometricEnabled: boolean;
  isBiometricLocked: boolean;
  unlockBiometric: () => void;
  lockBiometric: () => void;
  acquireBiometricLockSuppress: () => () => void;
  refreshBiometricEnabled: () => Promise<void>;
  pinMigrated: boolean;
  clearPinMigrated: () => void;
  syncing: boolean;
  transactionNotifications: boolean;
  setTransactionNotifications: (enabled: boolean) => Promise<void>;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

function applyRTL(language: AppLanguage) {
  const shouldRTL = language === 'ar';
  I18nManager.allowRTL(true);
  if (I18nManager.isRTL !== shouldRTL) {
    I18nManager.forceRTL(shouldRTL);
  }
}

function pickSynced(settings: AppSettings): WorkspaceSettings {
  return {
    incomeGoal: settings.incomeGoal,
    lowBalanceThreshold: settings.lowBalanceThreshold,
    darkMode: settings.darkMode,
    language: settings.language,
  };
}

async function loadLocalTheme(): Promise<LocalThemeSettings> {
  try {
    const raw = await AsyncStorage.getItem(LOCAL_THEME_KEY);
    if (raw) return JSON.parse(raw) as LocalThemeSettings;
  } catch {}
  return {};
}

async function saveLocalTheme(theme: LocalThemeSettings): Promise<void> {
  await AsyncStorage.setItem(LOCAL_THEME_KEY, JSON.stringify(theme));
}

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useColorScheme();
  const { workspaceId } = useWorkspace();
  const [synced, setSynced] = useState<WorkspaceSettings>({});
  const [localTheme, setLocalTheme] = useState<LocalThemeSettings>({});
  const [biometricEnabled, setBiometricEnabled] = useState(false);
  const [isBiometricLocked, setIsBiometricLocked] = useState(false);
  const [pinMigrated, setPinMigrated] = useState(false);
  const [syncing, setSyncing] = useState(true);
  const [transactionNotifications, setTransactionNotificationsState] = useState(true);
  const lockSuppressRef = useRef(new LockSuppressCounter());
  const lastUnlockedAtRef = useRef(0);

  const acquireBiometricLockSuppress = useCallback(
    () => lockSuppressRef.current.acquire(),
    [],
  );

  const refreshBiometricEnabled = useCallback(async () => {
    if (Platform.OS === 'web') {
      setBiometricEnabled(false);
      setIsBiometricLocked(false);
      return;
    }
    const enabled = await isBiometricLoginEnabled();
    setBiometricEnabled(enabled);
  }, []);

  useEffect(() => {
    (async () => {
      const migrated = await migrateLegacyPin();
      if (migrated) setPinMigrated(true);
      const theme = await loadLocalTheme();
      setLocalTheme(theme);
      try {
        const notifRaw = await AsyncStorage.getItem(LOCAL_NOTIFICATIONS_KEY);
        if (notifRaw !== null) {
          setTransactionNotificationsState(notifRaw === 'true');
        }
      } catch {}
      if (Platform.OS === 'web') {
        setBiometricEnabled(false);
        setIsBiometricLocked(false);
        return;
      }
      const enabled = await isBiometricLoginEnabled();
      setBiometricEnabled(enabled);
      // Don't overwrite an unlock that already happened while this async init ran
      // (e.g. user signed in / unlocked during cold start).
      if (enabled) {
        if (lastUnlockedAtRef.current === 0) {
          setIsBiometricLocked(true);
        }
      } else {
        setIsBiometricLocked(false);
      }
    })();
  }, []);

  useEffect(() => {
    if (!isFirebaseConfigured || !workspaceId) {
      (async () => {
        try {
          const legacy = await AsyncStorage.getItem(LEGACY_KEY);
          if (legacy) {
            const parsed: AppSettings = JSON.parse(legacy);
            setSynced(pickSynced(parsed));
            applyRTL(parsed.language ?? 'en');
          }
        } catch {}
        setSyncing(false);
      })();
      return;
    }

    setSyncing(true);
    const db = getFirebaseDb();
    const unsub = onSnapshot(
      doc(db, 'workspaces', workspaceId),
      snap => {
        const wsSettings = (snap.data()?.settings ?? {}) as WorkspaceSettings;
        setSynced(wsSettings);
        if (wsSettings.language) applyRTL(wsSettings.language);
        setSyncing(false);
      },
      err => {
        console.error('Firestore listener error (settings):', err);
        setSyncing(false);
      },
    );
    return unsub;
  }, [workspaceId]);

  async function updateSettings(updates: Partial<AppSettings>) {
    const syncedUpdates: Partial<WorkspaceSettings> = {};
    for (const key of SYNCED_KEYS) {
      if (key in updates) {
        (syncedUpdates as Record<string, unknown>)[key] = updates[key];
      }
    }

    if (Object.keys(syncedUpdates).length > 0) {
      const nextSynced = { ...synced, ...syncedUpdates };
      setSynced(nextSynced);
      if (syncedUpdates.language !== undefined) {
        applyRTL(syncedUpdates.language ?? 'en');
      }

      if (workspaceId && isFirebaseConfigured) {
        const db = getFirebaseDb();
        await updateDoc(doc(db, 'workspaces', workspaceId), {
          settings: nextSynced,
        });
      } else {
        const legacyRaw = await AsyncStorage.getItem(LEGACY_KEY);
        const legacy = legacyRaw ? JSON.parse(legacyRaw) : {};
        await AsyncStorage.setItem(LEGACY_KEY, JSON.stringify({ ...legacy, ...syncedUpdates }));
      }
    }
  }

  const setThemeMode = useCallback(async (mode: ThemeMode) => {
    const next = { ...localTheme, themeMode: mode };
    setLocalTheme(next);
    await saveLocalTheme(next);
  }, [localTheme]);

  const setThemePreset = useCallback(async (preset: ThemePreset) => {
    const next = { ...localTheme, themePreset: preset };
    setLocalTheme(next);
    await saveLocalTheme(next);
  }, [localTheme]);

  const setCustomBackground = useCallback(async (hex: string) => {
    const next = { ...localTheme, themePreset: 'custom' as ThemePreset, customBackground: hex };
    setLocalTheme(next);
    await saveLocalTheme(next);
  }, [localTheme]);

  const resetTheme = useCallback(async () => {
    const next: LocalThemeSettings = { themeMode: 'system', themePreset: 'default' };
    setLocalTheme(next);
    await saveLocalTheme(next);
  }, []);

  const setTransactionNotifications = useCallback(async (enabled: boolean) => {
    setTransactionNotificationsState(enabled);
    await AsyncStorage.setItem(LOCAL_NOTIFICATIONS_KEY, enabled ? 'true' : 'false');
  }, []);

  const unlockBiometric = useCallback(() => {
    lastUnlockedAtRef.current = Date.now();
    setIsBiometricLocked(false);
  }, []);

  const lockBiometric = useCallback(() => {
    if (lockSuppressRef.current.isSuppressed()) return;
    if (Date.now() - lastUnlockedAtRef.current < 2000) return;
    if (biometricEnabled) setIsBiometricLocked(true);
  }, [biometricEnabled]);

  function clearPinMigrated() {
    setPinMigrated(false);
  }

  const settings: AppSettings = { ...synced };
  const language: AppLanguage = settings.language ?? 'en';
  const isRTL = language === 'ar';

  const themeMode: ThemeMode = localTheme.themeMode ?? 'system';
  const isDark =
    themeMode === 'dark'
      ? true
      : themeMode === 'light'
        ? false
        : systemScheme === 'dark';

  const themePreset: ThemePreset = localTheme.themePreset ?? 'default';

  return (
    <SettingsContext.Provider
      value={{
        settings,
        updateSettings,
        isDark,
        isRTL,
        language,
        themePreset,
        customBackground: localTheme.customBackground,
        themeMode,
        setThemeMode,
        setThemePreset,
        setCustomBackground,
        resetTheme,
        biometricEnabled,
        isBiometricLocked,
        unlockBiometric,
        lockBiometric,
        acquireBiometricLockSuppress,
        refreshBiometricEnabled,
        pinMigrated,
        clearPinMigrated,
        syncing,
        transactionNotifications,
        setTransactionNotifications,
      }}
    >
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings() {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings must be used within SettingsProvider');
  return ctx;
}
