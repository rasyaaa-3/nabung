import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type SyncStatus = 'off' | 'idle' | 'syncing' | 'error';

interface SyncState {
  enabled: boolean;
  roomCode: string;
  status: SyncStatus;
  lastSyncedAt: number | null;
  lastError: string;
  enableSync: (roomCode: string) => void;
  disableSync: () => void;
  setStatus: (status: SyncStatus) => void;
  markSynced: (at: number) => void;
  setError: (message: string) => void;
}

export const useSyncStore = create<SyncState>()(
  persist(
    (set) => ({
      enabled: false,
      roomCode: '',
      status: 'off',
      lastSyncedAt: null,
      lastError: '',

      enableSync: (roomCode) =>
        set({ enabled: true, roomCode, status: 'idle', lastError: '' }),

      disableSync: () =>
        set({
          enabled: false,
          roomCode: '',
          status: 'off',
          lastError: '',
          lastSyncedAt: null,
        }),

      setStatus: (status) => set({ status }),

      markSynced: (at) =>
        set({ status: 'idle', lastSyncedAt: at, lastError: '' }),

      setError: (message) => set({ status: 'error', lastError: message }),
    }),
    {
      name: 'nabung-sync',
      partialize: (state) => ({
        enabled: state.enabled,
        roomCode: state.roomCode,
        lastSyncedAt: state.lastSyncedAt,
      }),
    }
  )
);
