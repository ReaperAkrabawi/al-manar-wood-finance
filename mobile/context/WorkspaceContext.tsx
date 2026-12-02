import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  collection,
  collectionGroup,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  deleteField,
  where,
  writeBatch,
} from 'firebase/firestore';

import { useAuth } from '@/context/AuthContext';
import { getFirebaseDb, isFirebaseConfigured } from '@/lib/firebase';
import type { UserWorkspaceSummary, Workspace, WorkspaceMember, WorkspaceRole } from '@/types';
import { genId, genInviteCode } from '@/utils/id';

interface WorkspaceContextValue {
  workspaceId: string | null;
  workspace: Workspace | null;
  role: WorkspaceRole | null;
  memberCount: number;
  members: WorkspaceMember[];
  userWorkspaces: UserWorkspaceSummary[];
  loading: boolean;
  createWorkspace: (name: string) => Promise<string>;
  joinWorkspace: (inviteCode: string) => Promise<void>;
  switchWorkspace: (wsId: string) => Promise<void>;
  createInvite: () => Promise<string>;
  refreshWorkspace: () => Promise<void>;
  refreshUserWorkspaces: () => Promise<void>;
  ensureInviteCode: () => Promise<string | null>;
  renameWorkspace: (name: string) => Promise<void>;
  leaveWorkspace: () => Promise<boolean>;
  removeMember: (memberUid: string) => Promise<void>;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

function logSnapshotError(label: string, err: Error) {
  console.error(`Firestore listener error (${label}):`, err);
}

async function findWorkspaceByInviteCode(code: string): Promise<string | null> {
  const db = getFirebaseDb();
  const inviteSnap = await getDoc(doc(db, 'invites', code));
  if (!inviteSnap.exists()) return null;

  const data = inviteSnap.data();
  const wsId = data?.workspaceId as string | undefined;
  if (!wsId) return null;

  if (data?.permanent || !data?.used) return wsId;
  if (data?.used && data?.permanent) return wsId;

  return null;
}

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [workspaceId, setWorkspaceId] = useState<string | null>(null);
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [role, setRole] = useState<WorkspaceRole | null>(null);
  const [memberCount, setMemberCount] = useState(0);
  const [members, setMembers] = useState<WorkspaceMember[]>([]);
  const [userWorkspaces, setUserWorkspaces] = useState<UserWorkspaceSummary[]>([]);
  const [loading, setLoading] = useState(true);

  const refreshUserWorkspaces = useCallback(async () => {
    if (!user || !isFirebaseConfigured) {
      setUserWorkspaces([]);
      return;
    }
    try {
      const db = getFirebaseDb();
      const snap = await getDocs(
        query(collectionGroup(db, 'members'), where('uid', '==', user.uid)),
      );
      const list: UserWorkspaceSummary[] = [];
      for (const memberDoc of snap.docs) {
        const wsId = memberDoc.ref.parent.parent?.id;
        if (!wsId) continue;
        if (!memberDoc.data().uid) {
          await updateDoc(memberDoc.ref, { uid: user.uid });
        }
        const wsSnap = await getDoc(doc(db, 'workspaces', wsId));
        if (!wsSnap.exists()) continue;
        list.push({
          id: wsId,
          name: wsSnap.data().name ?? 'Workspace',
          role: memberDoc.data().role as WorkspaceRole,
        });
      }
      list.sort((a, b) => a.name.localeCompare(b.name));
      if (list.length === 0) {
        const userSnap = await getDoc(doc(db, 'users', user.uid));
        const activeId = userSnap.data()?.activeWorkspaceId as string | undefined;
        if (activeId) {
          const memberSnap = await getDoc(doc(db, 'workspaces', activeId, 'members', user.uid));
          if (memberSnap.exists()) {
            if (!memberSnap.data().uid) {
              await updateDoc(memberSnap.ref, { uid: user.uid });
            }
            const wsSnap = await getDoc(doc(db, 'workspaces', activeId));
            if (wsSnap.exists()) {
              list.push({
                id: activeId,
                name: wsSnap.data().name ?? 'Workspace',
                role: memberSnap.data().role as WorkspaceRole,
              });
            }
          }
        }
      }
      setUserWorkspaces(list);
    } catch (err) {
      console.error('Failed to load user workspaces:', err);
      setUserWorkspaces([]);
    }
  }, [user]);

  const loadActiveWorkspace = useCallback(async (uid: string) => {
    const db = getFirebaseDb();
    const userSnap = await getDoc(doc(db, 'users', uid));
    const activeId = userSnap.data()?.activeWorkspaceId as string | undefined;
    if (!activeId) {
      setWorkspaceId(null);
      setWorkspace(null);
      setRole(null);
      setMemberCount(0);
      setMembers([]);
      setLoading(false);
      return;
    }

    const memberSnap = await getDoc(doc(db, 'workspaces', activeId, 'members', uid));
    if (!memberSnap.exists()) {
      setWorkspaceId(null);
      setWorkspace(null);
      setRole(null);
      setMemberCount(0);
      setMembers([]);
      setLoading(false);
      return;
    }

    if (!memberSnap.data().uid) {
      await updateDoc(doc(db, 'workspaces', activeId, 'members', uid), { uid });
    }

    setWorkspaceId(activeId);
    setRole(memberSnap.data().role as WorkspaceRole);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (!isFirebaseConfigured) {
      setLoading(false);
      return;
    }
    if (!user) {
      setWorkspaceId(null);
      setWorkspace(null);
      setRole(null);
      setMemberCount(0);
      setMembers([]);
      setUserWorkspaces([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    loadActiveWorkspace(user.uid);
    refreshUserWorkspaces();
  }, [user, loadActiveWorkspace, refreshUserWorkspaces]);

  useEffect(() => {
    if (!workspaceId) {
      setWorkspace(null);
      setMembers([]);
      return;
    }

    const db = getFirebaseDb();
    const unsubWorkspace = onSnapshot(
      doc(db, 'workspaces', workspaceId),
      async snap => {
        if (!snap.exists()) return;
        const data = snap.data();
        let inviteCode = data.inviteCode as string | undefined;
        if (!inviteCode && user && role === 'owner') {
          inviteCode = genInviteCode();
          await updateDoc(doc(db, 'workspaces', workspaceId), { inviteCode });
          await setDoc(doc(db, 'invites', inviteCode), {
            workspaceId,
            permanent: true,
            createdAt: new Date().toISOString(),
          }, { merge: true });
        }
        setWorkspace({
          id: snap.id,
          name: data.name ?? 'Workspace',
          ownerId: data.ownerId ?? '',
          createdAt: data.createdAt ?? '',
          settings: data.settings ?? {},
          inviteCode,
        });
      },
      err => logSnapshotError('workspace', err),
    );

    const unsubMembers = onSnapshot(
      collection(db, 'workspaces', workspaceId, 'members'),
      snap => {
        setMemberCount(snap.size);
        const list: WorkspaceMember[] = snap.docs.map(d => ({
          uid: d.id,
          role: d.data().role as WorkspaceRole,
          joinedAt: d.data().joinedAt ?? '',
          email: d.data().email,
        }));
        list.sort((a, b) => a.joinedAt.localeCompare(b.joinedAt));
        setMembers(list);
      },
      err => logSnapshotError('members', err),
    );

    return () => {
      unsubWorkspace();
      unsubMembers();
    };
  }, [workspaceId, user, role]);

  async function createWorkspace(name: string): Promise<string> {
    if (!user) throw new Error('Not authenticated');
    const db = getFirebaseDb();
    const id = genId();
    const now = new Date().toISOString();
    const inviteCode = genInviteCode();

    const batch = writeBatch(db);
    batch.set(doc(db, 'workspaces', id), {
      name: name.trim() || 'My Workshop',
      ownerId: user.uid,
      createdAt: now,
      settings: {},
      inviteCode,
    });
    batch.set(doc(db, 'workspaces', id, 'members', user.uid), {
      uid: user.uid,
      role: 'owner',
      joinedAt: now,
      email: user.email ?? undefined,
    });
    batch.set(doc(db, 'invites', inviteCode), {
      workspaceId: id,
      permanent: true,
      createdBy: user.uid,
      createdAt: now,
    });
    batch.set(doc(db, 'users', user.uid), {
      activeWorkspaceId: id,
      email: user.email,
    }, { merge: true });
    await batch.commit();

    setWorkspaceId(id);
    setRole('owner');
    setLoading(false);
    await refreshUserWorkspaces();
    return id;
  }

  async function switchWorkspace(wsId: string): Promise<void> {
    if (!user) throw new Error('Not authenticated');
    const db = getFirebaseDb();
    const memberSnap = await getDoc(doc(db, 'workspaces', wsId, 'members', user.uid));
    if (!memberSnap.exists()) throw new Error('Not a member');

    await setDoc(doc(db, 'users', user.uid), {
      activeWorkspaceId: wsId,
      email: user.email,
    }, { merge: true });

    setWorkspaceId(wsId);
    setRole(memberSnap.data().role as WorkspaceRole);
    setLoading(false);
  }

  async function joinWorkspace(inviteCode: string): Promise<void> {
    if (!user) throw new Error('Not authenticated');
    const code = inviteCode.trim().toUpperCase();
    const db = getFirebaseDb();
    const wsId = await findWorkspaceByInviteCode(code);
    if (!wsId) throw new Error('Invalid invite code');

    const existing = await getDoc(doc(db, 'workspaces', wsId, 'members', user.uid));
    if (existing.exists()) {
      await switchWorkspace(wsId);
      return;
    }

    const now = new Date().toISOString();
    const batch = writeBatch(db);
    batch.set(doc(db, 'workspaces', wsId, 'members', user.uid), {
      uid: user.uid,
      role: 'member',
      joinedAt: now,
      email: user.email ?? undefined,
    });
    batch.set(doc(db, 'users', user.uid), {
      activeWorkspaceId: wsId,
      email: user.email,
    }, { merge: true });
    await batch.commit();

    setWorkspaceId(wsId);
    setRole('member');
    setLoading(false);
    await refreshUserWorkspaces();
  }

  async function ensureInviteCode(): Promise<string | null> {
    if (workspace?.inviteCode) return workspace.inviteCode;
    if (!workspaceId || role !== 'owner') return null;
    return createInvite();
  }

  async function createInvite(): Promise<string> {
    if (!user || !workspaceId) throw new Error('No workspace');
    if (role !== 'owner') throw new Error('Only workspace owner can create invites');

    if (workspace?.inviteCode) return workspace.inviteCode;

    const db = getFirebaseDb();
    let code = genInviteCode();
    for (let i = 0; i < 5; i++) {
      const existing = await getDoc(doc(db, 'invites', code));
      if (!existing.exists()) break;
      code = genInviteCode();
    }

    await updateDoc(doc(db, 'workspaces', workspaceId), { inviteCode: code });
    await setDoc(doc(db, 'invites', code), {
      workspaceId,
      permanent: true,
      createdBy: user.uid,
      createdAt: new Date().toISOString(),
    });

    return code;
  }

  async function refreshWorkspace() {
    if (user) {
      setLoading(true);
      await loadActiveWorkspace(user.uid);
      await refreshUserWorkspaces();
    }
  }

  async function renameWorkspace(name: string): Promise<void> {
    if (!user || !workspaceId) throw new Error('No workspace');
    if (role !== 'owner') throw new Error('Only owner can rename');
    const trimmed = name.trim();
    if (!trimmed) throw new Error('Name required');
    const db = getFirebaseDb();
    await updateDoc(doc(db, 'workspaces', workspaceId), { name: trimmed });
    await refreshUserWorkspaces();
  }

  async function removeMember(memberUid: string): Promise<void> {
    if (!user || !workspaceId) throw new Error('No workspace');
    if (role !== 'owner') throw new Error('Only owner can remove members');
    if (memberUid === user.uid) throw new Error('Cannot remove yourself');
    const db = getFirebaseDb();
    await deleteDoc(doc(db, 'workspaces', workspaceId, 'members', memberUid));
    await refreshUserWorkspaces();
  }

  async function leaveWorkspace(): Promise<boolean> {
    if (!user || !workspaceId) throw new Error('No workspace');
    const db = getFirebaseDb();
    const wsRef = doc(db, 'workspaces', workspaceId);
    const wsSnap = await getDoc(wsRef);
    if (!wsSnap.exists()) throw new Error('Workspace not found');

    const membersSnap = await getDocs(collection(db, 'workspaces', workspaceId, 'members'));
    const isOwner = role === 'owner';
    const isSoleMember = membersSnap.size <= 1;

    if (isOwner && isSoleMember) {
      throw new Error('SOLE_OWNER');
    }

    if (isOwner && !isSoleMember) {
      const others = membersSnap.docs.filter(d => d.id !== user.uid);
      others.sort((a, b) => {
        const aJoined = (a.data().joinedAt as string | undefined) ?? '';
        const bJoined = (b.data().joinedAt as string | undefined) ?? '';
        return aJoined.localeCompare(bJoined);
      });
      const nextOwner = others[0]!;
      await updateDoc(wsRef, { ownerId: nextOwner.id });
      await updateDoc(doc(db, 'workspaces', workspaceId, 'members', nextOwner.id), { role: 'owner' });
    }

    await deleteDoc(doc(db, 'workspaces', workspaceId, 'members', user.uid));

    const remaining = userWorkspaces.filter(w => w.id !== workspaceId);
    if (remaining.length > 0) {
      await switchWorkspace(remaining[0]!.id);
      await refreshUserWorkspaces();
      return false;
    }

    await updateDoc(doc(db, 'users', user.uid), {
      activeWorkspaceId: deleteField(),
      email: user.email,
    });
    setWorkspaceId(null);
    setWorkspace(null);
    setRole(null);
    setMemberCount(0);
    setMembers([]);
    await refreshUserWorkspaces();
    return true;
  }

  return (
    <WorkspaceContext.Provider
      value={{
        workspaceId,
        workspace,
        role,
        memberCount,
        members,
        userWorkspaces,
        loading,
        createWorkspace,
        joinWorkspace,
        switchWorkspace,
        createInvite,
        refreshWorkspace,
        refreshUserWorkspaces,
        ensureInviteCode,
        renameWorkspace,
        leaveWorkspace,
        removeMember,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace() {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error('useWorkspace must be used within WorkspaceProvider');
  return ctx;
}
