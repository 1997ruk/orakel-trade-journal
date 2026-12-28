import { supabase } from '@/integrations/supabase/client';
import type { TablesInsert, TablesUpdate } from '@/integrations/supabase/types';
import {
  completePendingOps,
  countUnsynced,
  getLocalGoals,
  getPendingOps,
  markGoalsSynced,
  mergeRemoteGoals,
  mergeRemoteTrades,
  type LocalTrade,
  type PendingOperation,
} from './indexedDB';

export type SyncState = 'offline' | 'syncing' | 'synced' | 'error' | 'auth-required';

export interface SyncStatusInfo {
  state: SyncState;
  /** Changes made on this device that the server does not have yet. */
  pending: number;
}

type SyncListener = (status: SyncStatusInfo) => void;

const SYNC_INTERVAL_MS = 5 * 60 * 1000;
const FIRST_RETRY_MS = 5 * 1000;
const PAGE_SIZE = 1000;

let listeners: SyncListener[] = [];
let current: SyncStatusInfo = { state: navigator.onLine ? 'synced' : 'offline', pending: 0 };

export function getSyncStatus() { return current; }

export function onSyncStatusChange(fn: SyncListener) {
  listeners.push(fn);
  return () => { listeners = listeners.filter(l => l !== fn); };
}

async function publish(state: SyncState, userId: string) {
  const pending = await countUnsynced(userId).catch(() => current.pending);
  current = { state, pending };
  listeners.forEach(fn => fn(current));
}

/** A request the server did not accept. */
class SyncError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = 'SyncError';
  }

  /** The server refused this change in particular: the others can still go through. */
  get isRejection() {
    const retryable = this.status === 401 || this.status === 408 || this.status === 429;
    return this.status >= 400 && this.status < 500 && !retryable;
  }
}

function assertOk({ error, status }: { error: { message: string } | null; status: number }) {
  if (error) throw new SyncError(error.message, status);
}

/**
 * Without a session, Supabase answers as an anonymous visitor: an empty list and no error,
 * which would read as "every trade was deleted". With another account's session, updates
 * would silently match nothing.
 */
async function assertSession(userId: string) {
  const { data: { session }, error } = await supabase.auth.getSession();
  if (error) throw error;
  if (session?.user.id !== userId) throw new SessionRequiredError();
}

class SessionRequiredError extends Error {
  constructor() { super('No active session for this account'); }
}

// --- Sync ---

let running: Promise<void> | null = null;
let nextUserId: string | null = null;

/**
 * Sends local changes, then refreshes local data from the server. Runs one at a time: a call
 * made during a sync triggers another pass, and resolves once that pass is done.
 */
export function fullSync(userId: string): Promise<void> {
  if (running) {
    nextUserId = userId;
    return running;
  }
  running = (async () => {
    try {
      let target: string | null = userId;
      while (target) {
        nextUserId = null;
        await runSync(target);
        target = nextUserId;
      }
    } finally {
      running = null;
    }
  })();
  return running;
}

async function runSync(userId: string) {
  if (!navigator.onLine) {
    await publish('offline', userId);
    return;
  }
  try {
    await assertSession(userId);
    await publish('syncing', userId);
    const allAccepted = await pushPendingOps(userId);
    await pullTrades(userId);
    await syncWeeklyGoals(userId);
    await publish(allAccepted ? 'synced' : 'error', userId);
  } catch (err) {
    const needsSession = err instanceof SessionRequiredError ||
      (err instanceof SyncError && err.status === 401) ||
      (typeof err === 'object' && err !== null && 'code' in err &&
        ['refresh_token_not_found', 'refresh_token_already_used', 'session_not_found'].includes(String(err.code)));
    if (!needsSession) console.error('Sync failed', err);
    await publish(!navigator.onLine ? 'offline' : needsSession ? 'auth-required' : 'error', userId);
  }
}

/**
 * Sends the pending changes, one trade at a time. A trade the server refuses stays in the
 * queue without holding back the others. Returns whether all were accepted.
 */
async function pushPendingOps(userId: string): Promise<boolean> {
  const refusedTrades = new Set<string>();
  for (;;) {
    // Read again each time: another tab may have sent the next changes already.
    const pending = await getPendingOps(userId);
    const next = pending.find(op => !refusedTrades.has(op.trade_id));
    if (!next) return refusedTrades.size === 0;
    const ops = pending.filter(op => op.trade_id === next.trade_id);
    await assertSession(userId);
    try {
      await sendTradeChanges(userId, next.trade_id, ops);
    } catch (err) {
      if (!(err instanceof SyncError && err.isRejection)) throw err;
      console.error('Trade refused by the server', next.trade_id, err);
      refusedTrades.add(next.trade_id);
      continue;
    }
    await completePendingOps(ops);
  }
}

/**
 * Sends the net result of several changes to one trade, so that correcting a refused trade,
 * or deleting it, is enough to unblock it.
 */
async function sendTradeChanges(userId: string, tradeId: string, ops: PendingOperation[]) {
  const table = () => supabase.from('trades');

  if (ops.some(op => op.type === 'delete')) {
    assertOk(await table().delete().eq('id', tradeId).eq('user_id', userId));
    return;
  }

  let created: LocalTrade | undefined;
  let changes: Partial<LocalTrade> | undefined;
  for (const op of ops) {
    if (op.type === 'insert') created = op.data;
    if (op.type === 'update') changes = { ...changes, ...op.data };
  }

  if (created) {
    const { sync_status: _status, ...trade } = { ...created, ...changes };
    const row: TablesInsert<'trades'> = { ...trade, id: tradeId, user_id: userId };
    // An earlier attempt may have been saved with its response lost: sending it again must
    // succeed, without overwriting what happened to the trade since.
    assertOk(await table().upsert(row, { onConflict: 'id', ignoreDuplicates: true }));
  }
  if (changes) {
    const { id: _id, user_id: _user, sync_status: _status, ...rest } = changes;
    const row: TablesUpdate<'trades'> = rest;
    assertOk(await table().update(row).eq('id', tradeId).eq('user_id', userId));
  }
}

async function pullTrades(userId: string) {
  await assertSession(userId);
  const remote = await fetchAllTrades(userId);
  await assertSession(userId);
  await mergeRemoteTrades(userId, remote);
}

/** The server caps the rows of one response (1000 by default), so read page by page. */
async function fetchAllTrades(userId: string): Promise<LocalTrade[]> {
  const trades: LocalTrade[] = [];
  let lastId: string | null = null;
  for (;;) {
    let query = supabase.from('trades').select('*', { count: 'exact' }).eq('user_id', userId);
    if (lastId) query = query.gt('id', lastId);
    const response = await query.order('id').limit(PAGE_SIZE);
    assertOk(response);
    const rows = response.data ?? [];
    for (const { updated_at: _updated, ...row } of rows) {
      trades.push({
        ...row,
        note_avant: row.note_avant ?? '',
        note_apres: row.note_apres ?? '',
        tags: row.tags ?? [],
        heure: row.heure?.slice(0, 5) ?? null, // the server adds the seconds
        sync_status: 'synced',
      });
    }
    // `count` is the number of rows from this page on, whatever the server's cap is.
    if (rows.length === 0 || (response.count !== null && rows.length >= response.count)) return trades;
    lastId = rows[rows.length - 1].id;
  }
}

export function startAutoSync(userId: string, sessionReady = true) {
  let stopped = false;
  const sync = () => { if (!stopped) void fullSync(userId); };
  const onOffline = () => { void publish('offline', userId); };
  window.addEventListener('online', sync);
  window.addEventListener('offline', onOffline);
  const interval = setInterval(() => { if (navigator.onLine) sync(); }, SYNC_INTERVAL_MS);

  // After a failure, try again soon, then less and less often. This also covers coming back
  // online with an expired session, which Supabase does not renew right away.
  let retry: ReturnType<typeof setTimeout> | undefined;
  let authRetry: ReturnType<typeof setTimeout> | undefined;
  // Defer outside the auth callback: getSession uses the same auth lock.
  const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
    if ((event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') && session?.user.id === userId) {
      clearTimeout(authRetry);
      authRetry = setTimeout(sync, 0);
    }
    if (event === 'SIGNED_OUT') {
      clearTimeout(retry);
      clearTimeout(authRetry);
      void publish(navigator.onLine ? 'auth-required' : 'offline', userId);
    }
  });
  let retryDelay = FIRST_RETRY_MS;
  const stopListening = onSyncStatusChange(({ state }) => {
    clearTimeout(retry);
    if (state === 'synced') retryDelay = FIRST_RETRY_MS;
    if (state === 'error') {
      retry = setTimeout(sync, retryDelay);
      retryDelay = Math.min(retryDelay * 2, SYNC_INTERVAL_MS);
    }
  });

  if (sessionReady || !navigator.onLine) sync();
  else void publish('auth-required', userId);

  return () => {
    stopped = true;
    window.removeEventListener('online', sync);
    window.removeEventListener('offline', onOffline);
    clearInterval(interval);
    clearTimeout(retry);
    clearTimeout(authRetry);
    subscription.unsubscribe();
    stopListening();
  };
}

// --- Weekly goals sync ---

async function syncWeeklyGoals(userId: string): Promise<void> {
  await assertSession(userId);
  const local = await getLocalGoals(userId);

  if (local?.sync_status === 'pending') {
    assertOk(await supabase.from('weekly_goals').upsert({
      user_id: userId,
      trades_target: local.trades_target,
      winrate_target: local.winrate_target,
      r_target: local.r_target,
    }, { onConflict: 'user_id' }));
    await markGoalsSynced(local);
    return;
  }

  const response = await supabase
    .from('weekly_goals')
    .select('trades_target, winrate_target, r_target')
    .eq('user_id', userId)
    .maybeSingle();
  assertOk(response);
  if (response.data) {
    await mergeRemoteGoals({
      user_id: userId,
      ...response.data,
      sync_status: 'synced',
      updated_at: Date.now(),
    });
  }
}
