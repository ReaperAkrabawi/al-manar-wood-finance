import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  setDoc,
} from 'firebase/firestore';

import { useWorkspace } from '@/context/WorkspaceContext';
import { getFirebaseDb, isFirebaseConfigured } from '@/lib/firebase';
import type { ListItem } from '@/types';
import { genId } from '@/utils/id';
import { toFirestoreDoc } from '@/utils/firestore';

const PURCHASE_CACHE_KEY = 'almanar_purchase_lists';
const WAGE_CACHE_KEY = 'almanar_wage_lists';

interface ListsContextValue {
  purchaseLists: ListItem[];
  wageLists: ListItem[];
  loading: boolean;
  addPurchaseListItem: (name: string) => Promise<void>;
  deletePurchaseListItem: (id: string) => Promise<void>;
  addWageListItem: (name: string) => Promise<void>;
  deleteWageListItem: (id: string) => Promise<void>;
}

const ListsContext = createContext<ListsContextValue | null>(null);

function sortByName(items: ListItem[]): ListItem[] {
  return [...items].sort((a, b) => a.name.localeCompare(b.name));
}

export function ListsProvider({ children }: { children: React.ReactNode }) {
  const { workspaceId } = useWorkspace();
  const [purchaseLists, setPurchaseLists] = useState<ListItem[]>([]);
  const [wageLists, setWageLists] = useState<ListItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isFirebaseConfigured || !workspaceId) {
      (async () => {
        try {
          const [pRaw, wRaw] = await Promise.all([
            AsyncStorage.getItem(PURCHASE_CACHE_KEY),
            AsyncStorage.getItem(WAGE_CACHE_KEY),
          ]);
          if (pRaw) setPurchaseLists(sortByName(JSON.parse(pRaw)));
          if (wRaw) setWageLists(sortByName(JSON.parse(wRaw)));
        } catch {}
        setLoading(false);
      })();
      return;
    }

    setLoading(true);
    const db = getFirebaseDb();
    let purchaseReady = false;
    let wageReady = false;
    const maybeDone = () => {
      if (purchaseReady && wageReady) setLoading(false);
    };

    const unsubPurchase = onSnapshot(
      collection(db, 'workspaces', workspaceId, 'purchaseLists'),
      snap => {
        const items = snap.docs.map(d => ({ id: d.id, ...d.data() } as ListItem));
        const sorted = sortByName(items);
        setPurchaseLists(sorted);
        AsyncStorage.setItem(PURCHASE_CACHE_KEY, JSON.stringify(sorted)).catch(() => {});
        purchaseReady = true;
        maybeDone();
      },
      err => {
        console.error('Firestore listener error (purchaseLists):', err);
        purchaseReady = true;
        maybeDone();
      },
    );

    const unsubWage = onSnapshot(
      collection(db, 'workspaces', workspaceId, 'wageLists'),
      snap => {
        const items = snap.docs.map(d => ({ id: d.id, ...d.data() } as ListItem));
        const sorted = sortByName(items);
        setWageLists(sorted);
        AsyncStorage.setItem(WAGE_CACHE_KEY, JSON.stringify(sorted)).catch(() => {});
        wageReady = true;
        maybeDone();
      },
      err => {
        console.error('Firestore listener error (wageLists):', err);
        wageReady = true;
        maybeDone();
      },
    );

    return () => {
      unsubPurchase();
      unsubWage();
    };
  }, [workspaceId]);

  const addPurchaseListItem = useCallback(async (name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    const id = genId();
    const item: ListItem = { id, name: trimmed, createdAt: new Date().toISOString() };
    if (isFirebaseConfigured && workspaceId) {
      const db = getFirebaseDb();
      await setDoc(
        doc(db, 'workspaces', workspaceId, 'purchaseLists', id),
        toFirestoreDoc({ ...item } as Record<string, unknown>),
      );
    } else {
      const next = sortByName([...purchaseLists, item]);
      setPurchaseLists(next);
      await AsyncStorage.setItem(PURCHASE_CACHE_KEY, JSON.stringify(next));
    }
  }, [purchaseLists, workspaceId]);

  const deletePurchaseListItem = useCallback(async (id: string) => {
    if (isFirebaseConfigured && workspaceId) {
      const db = getFirebaseDb();
      await deleteDoc(doc(db, 'workspaces', workspaceId, 'purchaseLists', id));
    } else {
      const next = purchaseLists.filter(i => i.id !== id);
      setPurchaseLists(next);
      await AsyncStorage.setItem(PURCHASE_CACHE_KEY, JSON.stringify(next));
    }
  }, [purchaseLists, workspaceId]);

  const addWageListItem = useCallback(async (name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    const id = genId();
    const item: ListItem = { id, name: trimmed, createdAt: new Date().toISOString() };
    if (isFirebaseConfigured && workspaceId) {
      const db = getFirebaseDb();
      await setDoc(
        doc(db, 'workspaces', workspaceId, 'wageLists', id),
        toFirestoreDoc({ ...item } as Record<string, unknown>),
      );
    } else {
      const next = sortByName([...wageLists, item]);
      setWageLists(next);
      await AsyncStorage.setItem(WAGE_CACHE_KEY, JSON.stringify(next));
    }
  }, [wageLists, workspaceId]);

  const deleteWageListItem = useCallback(async (id: string) => {
    if (isFirebaseConfigured && workspaceId) {
      const db = getFirebaseDb();
      await deleteDoc(doc(db, 'workspaces', workspaceId, 'wageLists', id));
    } else {
      const next = wageLists.filter(i => i.id !== id);
      setWageLists(next);
      await AsyncStorage.setItem(WAGE_CACHE_KEY, JSON.stringify(next));
    }
  }, [wageLists, workspaceId]);

  return (
    <ListsContext.Provider
      value={{
        purchaseLists,
        wageLists,
        loading,
        addPurchaseListItem,
        deletePurchaseListItem,
        addWageListItem,
        deleteWageListItem,
      }}
    >
      {children}
    </ListsContext.Provider>
  );
}

export function useLists() {
  const ctx = useContext(ListsContext);
  if (!ctx) throw new Error('useLists must be used within ListsProvider');
  return ctx;
}
