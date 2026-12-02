import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  onAuthStateChanged,
  reauthenticateWithCredential,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth';
import { doc, setDoc } from 'firebase/firestore';

import { callDeleteAccount, getFirebaseAuth, getFirebaseDb, isFirebaseConfigured } from '@/lib/firebase';
import { clearLocalAccountData } from '@/services/accountCleanup';

interface AuthContextValue {
  user: User | null;
  initializing: boolean;
  isConfigured: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, displayName?: string) => Promise<void>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  deleteAccount: (password: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [initializing, setInitializing] = useState(true);

  useEffect(() => {
    if (!isFirebaseConfigured) {
      setInitializing(false);
      return;
    }

    let unsub: (() => void) | undefined;
    try {
      const auth = getFirebaseAuth();
      unsub = onAuthStateChanged(auth, nextUser => {
        setUser(nextUser);
        setInitializing(false);
      });
    } catch (err) {
      console.error('Firebase auth init failed:', err);
      setInitializing(false);
    }
    return () => unsub?.();
  }, []);

  async function ensureUserDoc(uid: string, email: string, displayName?: string) {
    const db = getFirebaseDb();
    await setDoc(
      doc(db, 'users', uid),
      {
        email,
        displayName: displayName ?? email.split('@')[0],
        updatedAt: new Date().toISOString(),
      },
      { merge: true },
    );
  }

  async function signIn(email: string, password: string) {
    if (!isFirebaseConfigured) return;
    const auth = getFirebaseAuth();
    await signInWithEmailAndPassword(auth, email.trim(), password);
  }

  async function signUp(email: string, password: string, displayName?: string) {
    if (!isFirebaseConfigured) return;
    const auth = getFirebaseAuth();
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
    try {
      await ensureUserDoc(cred.user.uid, email.trim(), displayName);
    } catch {
      // Auth succeeded; user doc can be created later
    }
  }

  async function signOut() {
    if (!isFirebaseConfigured) return;
    const auth = getFirebaseAuth();
    await firebaseSignOut(auth);
  }

  async function resetPassword(email: string) {
    if (!isFirebaseConfigured) return;
    const auth = getFirebaseAuth();
    await sendPasswordResetEmail(auth, email.trim());
  }

  async function deleteAccount(password: string) {
    if (!isFirebaseConfigured) throw new Error('Not configured');
    const auth = getFirebaseAuth();
    const currentUser = auth.currentUser;
    if (!currentUser?.email) throw new Error('Not signed in');

    const credential = EmailAuthProvider.credential(currentUser.email, password);
    await reauthenticateWithCredential(currentUser, credential);
    await callDeleteAccount();
    await clearLocalAccountData();
    try {
      await firebaseSignOut(auth);
    } catch {
      // Auth user may already be deleted server-side
    }
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        initializing,
        isConfigured: isFirebaseConfigured,
        signIn,
        signUp,
        signOut,
        resetPassword,
        deleteAccount,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
