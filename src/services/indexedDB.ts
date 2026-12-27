const DB_NAME = 'orakel-trading';
const DB_VERSION = 3;
const TRADES_STORE = 'trades';
const PENDING_OPS_STORE = 'pending_ops';
const GOALS_STORE = 'weekly_goals';

export type SyncStatus = 'synced' | 'pending' | 'error';

export interface LocalTrade {
  id: string;
  user_id: string;
  date: string;
  actif: string;
  setup: string;
  direction: string;
  prix_entree: number;
  stop_loss: number;
  take_profit: number;
  risque_pourcentage: number;
  taille_position: number;
  resultat: string;
  r_multiple: number;
  trade_respecte: boolean;
  emotion: string;
  note_avant: string;
  note_apres: string;
  image_url: string | null;
  tags: string[];
  heure?: string | null;
  created_at?: string;
  sync_status: SyncStatus;
}

interface PendingOperationBase {
  id: string;
  /** Account that made the change. An operation is only ever sent for this account. */
  user_id: string;
  trade_id: string;
  timestamp: number;
}

export type PendingOperation = PendingOperationBase & (
  | { type: 'insert'; data: LocalTrade }
  | { type: 'update'; data: Partial<LocalTrade> }
  | { type: 'delete' }
);

export interface LocalWeeklyGoals {
  user_id: string;
  trades_target: number;
  winrate_target: number;
  r_target: number;
  sync_status: SyncStatus;
  updated_at: number;
}

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = (event) => {
      const db = request.result;
      const upgrade = request.transaction!;
      if (!db.objectStoreNames.contains(TRADES_STORE)) {
        const store = db.createObjectStore(TRADES_STORE, { keyPath: 'id' });
        store.createIndex('user_id', 'user_id', { unique: false });
        store.createIndex('sync_status', 'sync_status', { unique: false });
      }
      if (!db.objectStoreNames.contains(GOALS_STORE)) {
        db.createObjectStore(GOALS_STORE, { keyPath: 'user_id' });
      }
      if (!db.objectStoreNames.contains(PENDING_OPS_STORE)) {
        const ops = db.createObjectStore(PENDING_OPS_STORE, { keyPath: 'id' });
        ops.createIndex('trade_id', 'trade_id', { unique: false });
      }
      const ops = upgrade.objectStore(PENDING_OPS_STORE);
      if (!ops.indexNames.contains('user_id')) {
        ops.createIndex('user_id', 'user_id', { unique: false });
      }
      if (event.oldVersion > 0 && event.oldVersion < 3) assignOwnersToLegacyOps(upgrade);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/**
 * Before v3, pending operations did not record who made them. Work out the owner from the
 * trade itself, or from the only account known on this device. What stays ambiguous can only
 * be a deletion: it is dropped, so the trade comes back from the server instead of the
 * deletion being sent under the wrong account.
 */
function assignOwnersToLegacyOps(upgrade: IDBTransaction) {
  const opsStore = upgrade.objectStore(PENDING_OPS_STORE);
  const trades = upgrade.objectStore(TRADES_STORE).getAll() as IDBRequest<LocalTrade[]>;
  const goals = upgrade.objectStore(GOALS_STORE).getAll() as IDBRequest<LocalWeeklyGoals[]>;
  const ops = opsStore.getAll() as IDBRequest<(PendingOperation & { data?: Partial<LocalTrade> })[]>;
  // Requests of a transaction complete in order: the first two are done when this one is.
  ops.onsuccess = () => {
    const ownerOf = new Map(trades.result.map(t => [t.id, t.user_id]));
    ops.result.forEach(op => { if (op.data?.user_id) ownerOf.set(op.trade_id, op.data.user_id); });
    const users = new Set([...ownerOf.values(), ...goals.result.map(g => g.user_id)]);
    const onlyUser = users.size === 1 ? [...users][0] : undefined;
    ops.result.forEach(op => {
      const user_id = ownerOf.get(op.trade_id) ?? onlyUser;
      if (user_id) opsStore.put({ ...op, user_id });
      else opsStore.delete(op.id);
    });
  };
}

function req<T>(r: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

/** Runs `work` in one transaction: everything it writes is saved, or nothing is. */
async function withTx<T>(
  stores: string[],
  mode: IDBTransactionMode,
  work: (tx: IDBTransaction) => Promise<T>,
): Promise<T> {
  const db = await openDB();
  try {
    const tx = db.transaction(stores, mode);
    const done = new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
    done.catch(() => {}); // reported by the await below, or superseded by the error of `work`
    let result: T;
    try {
      result = await work(tx);
    } catch (err) {
      try { tx.abort(); } catch { /* already finished */ }
      throw err;
    }
    await done;
    return result;
  } finally {
    db.close();
  }
}

const readUserTrades = (tx: IDBTransaction, userId: string) =>
  req<LocalTrade[]>(tx.objectStore(TRADES_STORE).index('user_id').getAll(userId));

const readUserOps = (tx: IDBTransaction, userId: string) =>
  req<PendingOperation[]>(tx.objectStore(PENDING_OPS_STORE).index('user_id').getAll(userId));

const readGoals = (tx: IDBTransaction, userId: string) =>
  req<LocalWeeklyGoals | undefined>(tx.objectStore(GOALS_STORE).get(userId));

// --- Trades ---

export function getAllLocalTrades(userId: string): Promise<LocalTrade[]> {
  return withTx([TRADES_STORE], 'readonly', tx => readUserTrades(tx, userId));
}

/** The fields that really change, so that an edit does not overwrite those edited elsewhere. */
function changedFields(trade: LocalTrade, data: Partial<LocalTrade>): Partial<LocalTrade> {
  const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
  return Object.fromEntries(
    Object.entries(data).filter(([key, value]) => !same(trade[key as keyof LocalTrade], value)),
  );
}

/** Applies a change to the local trade and queues it for the server, as one unit. */
export function recordLocalChange(op: PendingOperation): Promise<void> {
  return withTx([TRADES_STORE, PENDING_OPS_STORE], 'readwrite', async tx => {
    const trades = tx.objectStore(TRADES_STORE);
    if (op.type === 'insert') {
      trades.put({ ...op.data, sync_status: 'pending' });
    } else if (op.type === 'update') {
      const existing = await req<LocalTrade | undefined>(trades.get(op.trade_id));
      if (existing) {
        const data = changedFields(existing, op.data);
        if (Object.keys(data).length === 0) return;
        trades.put({ ...existing, ...data, id: existing.id, sync_status: 'pending' });
        op = { ...op, data };
      }
    } else {
      trades.delete(op.trade_id);
    }
    tx.objectStore(PENDING_OPS_STORE).put(op);
  });
}

/**
 * Makes the local trades of a user match the server, except for trades with changes that
 * are still waiting to be sent. `remote` must be the complete list.
 */
export function mergeRemoteTrades(userId: string, remote: LocalTrade[]): Promise<void> {
  return withTx([TRADES_STORE, PENDING_OPS_STORE], 'readwrite', async tx => {
    const trades = tx.objectStore(TRADES_STORE);
    const pendingIds = new Set((await readUserOps(tx, userId)).map(op => op.trade_id));
    const local = await readUserTrades(tx, userId);
    const remoteIds = new Set(remote.map(t => t.id));
    remote.forEach(t => { if (!pendingIds.has(t.id)) trades.put(t); });
    local.forEach(t => { if (!remoteIds.has(t.id) && !pendingIds.has(t.id)) trades.delete(t.id); });
  });
}

// --- Pending operations ---

export async function getPendingOps(userId: string): Promise<PendingOperation[]> {
  const ops = await withTx([PENDING_OPS_STORE], 'readonly', tx => readUserOps(tx, userId));
  return ops.sort((a, b) => a.timestamp - b.timestamp);
}

/** Removes operations on one trade that the server has accepted. */
export function completePendingOps(accepted: PendingOperation[]): Promise<void> {
  return withTx([TRADES_STORE, PENDING_OPS_STORE], 'readwrite', async tx => {
    const trades = tx.objectStore(TRADES_STORE);
    const ops = tx.objectStore(PENDING_OPS_STORE);
    const tradeId = accepted[0].trade_id;
    accepted.forEach(op => ops.delete(op.id));
    const remaining = await req(ops.index('trade_id').count(tradeId));
    const trade = await req<LocalTrade | undefined>(trades.get(tradeId));
    if (trade && remaining === 0) trades.put({ ...trade, sync_status: 'synced' });
  });
}

/** Number of changes made on this device that the server does not have yet. */
export function countUnsynced(userId: string): Promise<number> {
  return withTx([PENDING_OPS_STORE, GOALS_STORE], 'readonly', async tx => {
    const ops = await req(tx.objectStore(PENDING_OPS_STORE).index('user_id').count(userId));
    const goals = await readGoals(tx, userId);
    return ops + (goals?.sync_status === 'pending' ? 1 : 0);
  });
}

// --- Weekly goals ---

export function getLocalGoals(userId: string): Promise<LocalWeeklyGoals | undefined> {
  return withTx([GOALS_STORE], 'readonly', tx => readGoals(tx, userId));
}

export function putLocalGoals(goals: LocalWeeklyGoals): Promise<void> {
  return withTx([GOALS_STORE], 'readwrite', async tx => { tx.objectStore(GOALS_STORE).put(goals); });
}

/** Marks goals as sent, unless they were edited again in the meantime. */
export function markGoalsSynced(sent: LocalWeeklyGoals): Promise<void> {
  return withTx([GOALS_STORE], 'readwrite', async tx => {
    const current = await readGoals(tx, sent.user_id);
    if (current?.updated_at === sent.updated_at) {
      tx.objectStore(GOALS_STORE).put({ ...current, sync_status: 'synced' });
    }
  });
}

/** Stores goals read from the server, unless a local edit is waiting to be sent. */
export function mergeRemoteGoals(remote: LocalWeeklyGoals): Promise<void> {
  return withTx([GOALS_STORE], 'readwrite', async tx => {
    const current = await readGoals(tx, remote.user_id);
    if (current?.sync_status !== 'pending') tx.objectStore(GOALS_STORE).put(remote);
  });
}

// --- Sign-out ---

/**
 * Removes a user's data from this device. Changes the server does not have yet are kept,
 * and sent the next time this user signs in here. Returns how many were kept.
 */
export function purgeLocalData(userId: string): Promise<number> {
  return withTx([TRADES_STORE, PENDING_OPS_STORE, GOALS_STORE], 'readwrite', async tx => {
    const ops = await readUserOps(tx, userId);
    const pendingIds = new Set(ops.map(op => op.trade_id));
    const trades = await readUserTrades(tx, userId);
    trades.forEach(t => { if (!pendingIds.has(t.id)) tx.objectStore(TRADES_STORE).delete(t.id); });
    const goalsPending = (await readGoals(tx, userId))?.sync_status === 'pending';
    if (!goalsPending) tx.objectStore(GOALS_STORE).delete(userId);
    return ops.length + (goalsPending ? 1 : 0);
  });
}

/** Removes everything a user has on this device, even what was never sent: the account is gone. */
export function eraseLocalData(userId: string): Promise<void> {
  return withTx([TRADES_STORE, PENDING_OPS_STORE, GOALS_STORE], 'readwrite', async tx => {
    (await readUserTrades(tx, userId)).forEach(t => tx.objectStore(TRADES_STORE).delete(t.id));
    (await readUserOps(tx, userId)).forEach(op => tx.objectStore(PENDING_OPS_STORE).delete(op.id));
    tx.objectStore(GOALS_STORE).delete(userId);
  });
}
