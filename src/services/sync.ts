import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { useBudgetStore } from '../stores/useBudgetStore';
import { useSyncStore } from '../stores/useSyncStore';
import { useTransactionStore } from '../stores/useTransactionStore';
import { useWishlistStore } from '../stores/useWishlistStore';
import type { Budget, Transaction, WishlistItem } from '../types';
import {
  getTombstones,
  mergeTombstones,
  normalizeTombstones,
  pruneTombstones,
  saveTombstones,
  type Tombstones,
} from './syncTombstones';

const SUPABASE_URL = (
  import.meta.env.VITE_SUPABASE_URL as string | undefined
)?.trim();
const SUPABASE_ANON_KEY = (
  import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
)?.trim();
const TABLE = 'nabung_sync';

export const isSyncConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

interface SyncItem {
  id: string;
  createdAt?: number;
  updatedAt?: number;
}

export interface SyncSnapshot {
  version: 1;
  transactions: Transaction[];
  budgets: Budget[];
  wishlist: WishlistItem[];
  tombstones: Tombstones;
}

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CODE_LENGTH = 12;

let client: SupabaseClient | null = null;
let running = false;
let rerun = false;
let debounceTimer: number | null = null;
let applying = false;
let started = false;

function getClient(): SupabaseClient {
  if (!client) {
    client = createClient(SUPABASE_URL!, SUPABASE_ANON_KEY!);
  }
  return client;
}

export function generateRoomCode(): string {
  const bytes = new Uint8Array(CODE_LENGTH);
  crypto.getRandomValues(bytes);

  let code = '';
  for (const byte of bytes) {
    code += CODE_ALPHABET[byte % CODE_ALPHABET.length];
  }
  return code;
}

export function normalizeRoomCode(value: string): string {
  return value.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function formatRoomCode(value: string): string {
  return normalizeRoomCode(value).replace(/(.{4})/g, '$1 ').trim();
}

function stamp(item: SyncItem): number {
  if (typeof item.updatedAt === 'number' && Number.isFinite(item.updatedAt)) {
    return item.updatedAt;
  }
  if (typeof item.createdAt === 'number' && Number.isFinite(item.createdAt)) {
    return item.createdAt;
  }
  return 0;
}

function readItems<T extends SyncItem>(value: unknown): T[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (item): item is T =>
      Boolean(item) &&
      typeof item === 'object' &&
      typeof (item as { id?: unknown }).id === 'string'
  );
}

export function normalizeSnapshot(raw: unknown): SyncSnapshot {
  const source =
    raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};

  return {
    version: 1,
    transactions: readItems<Transaction>(source.transactions),
    budgets: readItems<Budget>(source.budgets),
    wishlist: readItems<WishlistItem>(source.wishlist),
    tombstones: normalizeTombstones(source.tombstones),
  };
}

export function buildSnapshot(): SyncSnapshot {
  return {
    version: 1,
    transactions: useTransactionStore.getState().transactions,
    budgets: useBudgetStore.getState().budgets,
    wishlist: useWishlistStore.getState().items,
    tombstones: pruneTombstones(getTombstones()),
  };
}

function mergeById<T extends SyncItem>(local: T[], remote: T[]): T[] {
  const merged = new Map<string, T>();

  for (const item of remote) merged.set(item.id, item);

  for (const item of local) {
    const current = merged.get(item.id);
    if (!current || stamp(item) >= stamp(current)) {
      merged.set(item.id, item);
    }
  }

  return [...merged.values()];
}

function dropDeleted<T extends SyncItem>(
  items: T[],
  tombstones: Record<string, number>
): T[] {
  return items.filter((item) => {
    const deletedAt = tombstones[item.id];
    return !deletedAt || stamp(item) > deletedAt;
  });
}

function dedupeBudgets(
  budgets: Budget[],
  tombstones: Record<string, number>
): Budget[] {
  const byCategoryMonth = new Map<string, Budget>();

  for (const budget of budgets) {
    const key = `${budget.category}|${budget.month}`;
    const current = byCategoryMonth.get(key);

    if (!current) {
      byCategoryMonth.set(key, budget);
      continue;
    }

    const [keep, drop] =
      stamp(budget) > stamp(current) ? [budget, current] : [current, budget];

    byCategoryMonth.set(key, keep);
    tombstones[drop.id] = Math.max(
      tombstones[drop.id] ?? 0,
      stamp(drop) + 1
    );
  }

  return [...byCategoryMonth.values()];
}

function byCreatedAtDesc(a: SyncItem, b: SyncItem): number {
  return (b.createdAt ?? 0) - (a.createdAt ?? 0);
}

function byId(a: { id: string }, b: { id: string }): number {
  return a.id.localeCompare(b.id);
}

export function mergeSnapshots(
  local: SyncSnapshot,
  remote: SyncSnapshot
): SyncSnapshot {
  const tombstones = pruneTombstones(
    mergeTombstones(local.tombstones, remote.tombstones)
  );

  const transactions = dropDeleted(
    mergeById(local.transactions, remote.transactions),
    tombstones.transactions
  ).sort(byCreatedAtDesc);

  const wishlist = dropDeleted(
    mergeById(local.wishlist, remote.wishlist),
    tombstones.wishlist
  ).sort(byCreatedAtDesc);

  const budgets = dropDeleted(
    mergeById(local.budgets, remote.budgets),
    tombstones.budgets
  );

  return {
    version: 1,
    transactions,
    budgets: dedupeBudgets(budgets, tombstones.budgets).sort((a, b) => {
      if (a.month !== b.month) return b.month.localeCompare(a.month);
      return a.category.localeCompare(b.category);
    }),
    wishlist,
    tombstones,
  };
}

function stableStringify(value: unknown): string {
  if (value === undefined) return 'null';
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map(stableStringify).join(',')}]`;
  }

  const object = value as Record<string, unknown>;
  const entries = Object.keys(object)
    .sort()
    .map((key) => `${JSON.stringify(key)}:${stableStringify(object[key])}`);

  return `{${entries.join(',')}}`;
}

function canonical(snapshot: SyncSnapshot): string {
  return stableStringify({
    transactions: [...snapshot.transactions].sort(byId),
    budgets: [...snapshot.budgets].sort(byId),
    wishlist: [...snapshot.wishlist].sort(byId),
    tombstones: snapshot.tombstones,
  });
}

function applySnapshot(snapshot: SyncSnapshot): void {
  applying = true;
  try {
    useTransactionStore.setState({ transactions: snapshot.transactions });
    useBudgetStore.setState({ budgets: snapshot.budgets });
    useWishlistStore.setState({ items: snapshot.wishlist });
    saveTombstones(snapshot.tombstones);
  } finally {
    applying = false;
  }
}

function describeError(error: unknown): string {
  const err = error as {
    message?: unknown;
    error_description?: unknown;
    hint?: unknown;
    details?: unknown;
    code?: unknown;
  } | null;

  const message =
    (typeof err?.message === 'string' && err.message) ||
    (typeof err?.error_description === 'string' && err.error_description) ||
    (error instanceof Error ? error.message : '') ||
    (typeof error === 'string' ? error : '');

  const lower = message.toLowerCase();

  if (
    lower.includes('failed to fetch') ||
    lower.includes('fetch failed') ||
    lower.includes('networkerror') ||
    lower.includes('network request failed')
  ) {
    return 'Tidak bisa terhubung ke Supabase. Cek koneksi internet kamu.';
  }
  if (
    lower.includes('does not exist') ||
    lower.includes('could not find the table') ||
    lower.includes('schema cache')
  ) {
    return 'Tabel sinkron belum dibuat di Supabase. Jalankan supabase/schema.sql dulu.';
  }
  if (
    lower.includes('permission denied') ||
    lower.includes('row-level security') ||
    err?.code === '42501'
  ) {
    return 'Akses database ditolak. Pastikan schema Supabase terbaru sudah dijalankan (termasuk GRANT untuk anon/authenticated).';
  }
  if (lower.includes('invalid api key') || lower.includes('invalid jwt')) {
    return 'Kunci Supabase tidak valid. Periksa VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY.';
  }

  return message || 'Sinkronisasi gagal. Coba lagi.';
}

async function pushSnapshot(
  supabase: SupabaseClient,
  roomCode: string,
  snapshot: SyncSnapshot
): Promise<void> {
  const { error } = await supabase.from(TABLE).upsert(
    {
      room_id: roomCode,
      data: snapshot,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'room_id' }
  );

  if (error) throw error;
}

export async function syncNow(): Promise<void> {
  const state = useSyncStore.getState();
  if (!state.enabled || !state.roomCode) return;

  if (!isSyncConfigured) {
    state.setError(
      'Sinkronisasi belum dikonfigurasi. Isi VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY.'
    );
    return;
  }

  if (running) {
    rerun = true;
    return;
  }

  running = true;
  state.setStatus('syncing');

  try {
    const supabase = getClient();
    const { data, error } = await supabase
      .from(TABLE)
      .select('data, updated_at')
      .eq('room_id', state.roomCode)
      .maybeSingle();

    if (error) throw error;

    const local = buildSnapshot();

    if (!data) {
      await pushSnapshot(supabase, state.roomCode, local);
      useSyncStore.getState().markSynced(Date.now());
      return;
    }

    const remote = normalizeSnapshot(data.data);
    const merged = mergeSnapshots(local, remote);

    if (canonical(merged) !== canonical(remote)) {
      await pushSnapshot(supabase, state.roomCode, merged);
    }

    if (canonical(merged) !== canonical(local)) {
      applySnapshot(merged);
    }

    useSyncStore.getState().markSynced(Date.now());
  } catch (error) {
    console.error('Sync error:', error);
    useSyncStore.getState().setError(describeError(error));
  } finally {
    running = false;
    if (rerun) {
      rerun = false;
      scheduleSync(0);
    }
  }
}

function scheduleSync(delay = 1200): void {
  if (!useSyncStore.getState().enabled) return;
  if (debounceTimer !== null) window.clearTimeout(debounceTimer);

  debounceTimer = window.setTimeout(() => {
    debounceTimer = null;
    void syncNow();
  }, delay);
}

export function startAutoSync(): void {
  if (started) return;
  started = true;

  const onLocalChange = () => {
    if (!applying) scheduleSync();
  };

  useTransactionStore.subscribe(onLocalChange);
  useBudgetStore.subscribe(onLocalChange);
  useWishlistStore.subscribe(onLocalChange);

  const syncIfEnabled = () => {
    if (useSyncStore.getState().enabled) void syncNow();
  };

  window.addEventListener('focus', syncIfEnabled);
  window.addEventListener('online', syncIfEnabled);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') syncIfEnabled();
  });

  // Jaring pengaman: tarik perubahan terbaru tiap 60 detik.
  window.setInterval(syncIfEnabled, 60_000);

  syncIfEnabled();
}
