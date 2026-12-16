import AsyncStorage from '@react-native-async-storage/async-storage';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';

import { SyncEngine, type Meta, type StoreApi, type SyncStatus } from './engine';
import { FirestoreRemote } from './firestore';
import { useStore } from '@/data/store';
import { auth, db, signInWithGoogle, signOutGoogle } from '@/lib/firebase';

const META_KEY = 'nihongo-sync-meta';
const storage = {
  load: async () => {
    const raw = await AsyncStorage.getItem(META_KEY);
    return raw ? (JSON.parse(raw) as Meta) : null;
  },
  save: (m: Meta) => AsyncStorage.setItem(META_KEY, JSON.stringify(m)),
};

let engine: SyncEngine | null = null;
/** undefined until Firebase has said whether someone is signed in. */
let user: User | null | undefined = undefined;
let status: SyncStatus = { state: 'off', pending: 0, conflicts: [] };
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

let started = false;
/** Starts watching the signed-in account; syncs while someone is signed in. */
export function startSync() {
  if (started) return;
  started = true;
  onAuthStateChanged(auth, async (u) => {
    user = u;
    notify();
    engine?.stop();
    engine = null;
    if (!u) return;
    engine = new SyncEngine(useStore as unknown as StoreApi, new FirestoreRemote(db, u.uid), storage, { device: Platform.OS === 'web' ? 'web' : 'móvil' });
    engine.onStatus((s) => {
      status = s;
      notify();
    });
    // Wait for the local store before comparing it with the cloud.
    if (!useStore.getState().hydrated) await new Promise<void>((r) => {
      const un = useStore.subscribe((s) => s.hydrated && (un(), r()));
    });
    await engine.start(u.uid);
  });
}

export function useAuthUser() {
  return useSyncExternalStore(subscribe, () => user);
}
export function useSyncStatus() {
  return useSyncExternalStore(subscribe, () => status);
}

export async function signIn() {
  await signInWithGoogle();
}
/** Signs out, stops syncing and clears this device's copy (it lives in the account). */
export async function signOut() {
  await engine?.reset();
  await signOutGoogle();
  useStore.getState().resetAll();
}
export const resolveConflict = (id: string, keep: 'local' | 'remote') => engine?.resolve(id, keep);
