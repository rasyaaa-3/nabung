// Tombstone = penanda bahwa sebuah item sudah dihapus.
// Dibutuhkan supaya item yang dihapus di satu perangkat tidak "hidup lagi"
// saat perangkat lain mengirim data lamanya.

export const SYNC_KINDS = ['transactions', 'budgets', 'wishlist'] as const;

export type SyncKind = (typeof SYNC_KINDS)[number];

export type Tombstones = Record<SyncKind, Record<string, number>>;

const STORAGE_KEY = 'nabung-sync-tombstones';
const MAX_AGE_MS = 1000 * 60 * 60 * 24 * 180;

export function createEmptyTombstones(): Tombstones {
  return { transactions: {}, budgets: {}, wishlist: {} };
}

function readMap(value: unknown): Record<string, number> {
  const map: Record<string, number> = {};
  if (!value || typeof value !== 'object' || Array.isArray(value)) return map;

  for (const [id, timestamp] of Object.entries(value)) {
    if (typeof timestamp === 'number' && Number.isFinite(timestamp)) {
      map[id] = timestamp;
    }
  }

  return map;
}

export function normalizeTombstones(value: unknown): Tombstones {
  const source = (value ?? {}) as Record<string, unknown>;
  return {
    transactions: readMap(source.transactions),
    budgets: readMap(source.budgets),
    wishlist: readMap(source.wishlist),
  };
}

export function getTombstones(): Tombstones {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createEmptyTombstones();
    return normalizeTombstones(JSON.parse(raw));
  } catch {
    return createEmptyTombstones();
  }
}

export function saveTombstones(tombstones: Tombstones): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tombstones));
  } catch {
    // Abaikan kalau storage penuh / diblokir.
  }
}

export function recordDeletions(
  kind: SyncKind,
  ids: string[],
  at = Date.now()
): void {
  if (ids.length === 0) return;

  const tombstones = getTombstones();
  for (const id of ids) {
    if (id) tombstones[kind][id] = at;
  }
  saveTombstones(tombstones);
}

export function recordDeletion(kind: SyncKind, id: string): void {
  recordDeletions(kind, [id]);
}

export function mergeTombstones(
  base: Tombstones,
  incoming: Tombstones
): Tombstones {
  const merged = createEmptyTombstones();

  for (const kind of SYNC_KINDS) {
    merged[kind] = { ...base[kind] };
    for (const [id, timestamp] of Object.entries(incoming[kind])) {
      merged[kind][id] = Math.max(merged[kind][id] ?? 0, timestamp);
    }
  }

  return merged;
}

export function pruneTombstones(
  tombstones: Tombstones,
  now = Date.now()
): Tombstones {
  const pruned = createEmptyTombstones();

  for (const kind of SYNC_KINDS) {
    for (const [id, timestamp] of Object.entries(tombstones[kind])) {
      if (now - timestamp < MAX_AGE_MS) {
        pruned[kind][id] = timestamp;
      }
    }
  }

  return pruned;
}
