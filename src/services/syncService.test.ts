import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import { AuthApiError } from '@supabase/supabase-js';
import { server, storeSession, supabase } from '@/test/fakeSupabase';
import {
  countUnsynced, getAllLocalTrades, getLocalGoals, getPendingOps, purgeLocalData, putLocalGoals,
  recordLocalChange, type LocalTrade, type PendingOperation,
} from './indexedDB';
import { fullSync, getSyncStatus, startAutoSync } from './syncService';

vi.mock('@/integrations/supabase/client', async () => ({
  supabase: (await import('@/test/fakeSupabase')).supabase,
}));

const ALICE = 'alice';
const BOB = 'bob';

const trade = (id: string, changes: Partial<LocalTrade> = {}): LocalTrade => ({
  id, user_id: ALICE, date: '2026-12-22', actif: 'XAUUSD', setup: 'FVG', direction: 'Sell',
  prix_entree: 2650, stop_loss: 2660, take_profit: 2620, risque_pourcentage: 0.5, taille_position: 0.3,
  resultat: 'Gain', r_multiple: 3, trade_respecte: true, emotion: 'Discipline', note_avant: 'plan',
  note_apres: '', image_url: null, tags: [], sync_status: 'synced', ...changes,
});

let clock = 0;
const base = (user_id: string, trade_id: string) => ({ id: `op-${++clock}`, user_id, trade_id, timestamp: clock });
const add = (id: string, changes: Partial<LocalTrade> = {}) => {
  const data = trade(id, changes);
  return recordLocalChange({ ...base(data.user_id, id), type: 'insert', data });
};
const edit = (id: string, data: Partial<LocalTrade>) => recordLocalChange({ ...base(ALICE, id), type: 'update', data });
const remove = (id: string) => recordLocalChange({ ...base(ALICE, id), type: 'delete' });

const seedServer = (...trades: LocalTrade[]) => trades.forEach(({ sync_status: _, ...row }) => server.trades.set(row.id, row));
const localIds = async (user = ALICE) => (await getAllLocalTrades(user)).map(t => t.id).sort();
const setOnline = (online: boolean) => {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(online);
  server.online = online;
};

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
  server.reset();
  localStorage.clear();
  storeSession(ALICE);
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => { vi.restoreAllMocks(); });

describe('sending local changes', () => {
  it('sends additions, edits and deletions made offline', async () => {
    seedServer(trade('old'));
    await fullSync(ALICE);
    setOnline(false);
    await add('new');
    await edit('new', { r_multiple: 5 });
    await remove('old');
    await fullSync(ALICE);
    expect(getSyncStatus()).toEqual({ state: 'offline', pending: 3 });

    setOnline(true);
    await fullSync(ALICE);

    expect([...server.trades.keys()]).toEqual(['new']);
    expect(server.trades.get('new')).toMatchObject({ user_id: ALICE, r_multiple: 5, note_avant: 'plan' });
    expect(await localIds()).toEqual(['new']);
    expect((await getAllLocalTrades(ALICE))[0].sync_status).toBe('synced');
    expect(getSyncStatus()).toEqual({ state: 'synced', pending: 0 });
  });

  it('never sends local-only fields', async () => {
    await add('a');
    await edit('a', { emotion: 'Peur' });
    await fullSync(ALICE);
    server.requests.filter(r => r.method !== 'GET').forEach(r => expect(r.body).not.toHaveProperty('sync_status'));
  });

  it('sends only the fields that changed', async () => {
    seedServer(trade('a'));
    await fullSync(ALICE);
    // Changed on another device since
    server.trades.set('a', { ...server.trades.get('a')!, note_apres: 'from my phone' });
    const { sync_status: _, ...form } = trade('a', { r_multiple: 5, heure: null });
    await edit('a', form);
    await fullSync(ALICE);

    expect(server.requests.find(r => r.method === 'PATCH')!.body).toEqual({ r_multiple: 5 });
    expect((await getAllLocalTrades(ALICE))[0]).toMatchObject({ r_multiple: 5, note_apres: 'from my phone' });
  });

  it('sends nothing when an edit changes nothing', async () => {
    seedServer(trade('a'));
    await fullSync(ALICE);
    await edit('a', trade('a'));
    expect(await countUnsynced(ALICE)).toBe(0);
  });

  it('is not blocked by an addition whose response was lost', async () => {
    let lost = false;
    server.intercept = ({ method }) => {
      if (method !== 'POST' || lost) return undefined;
      lost = true;
      return 'response-lost';
    };
    await add('a');
    await fullSync(ALICE);
    expect(server.trades.has('a')).toBe(true);
    expect(getSyncStatus()).toEqual({ state: 'error', pending: 1 });

    // Edited on another device before this one tries again
    server.trades.set('a', { ...server.trades.get('a')!, note_apres: 'from my phone' });
    await add('b');
    await fullSync(ALICE);

    expect([...server.trades.keys()].sort()).toEqual(['a', 'b']);
    expect(server.trades.get('a')).toMatchObject({ note_apres: 'from my phone' });
    expect(getSyncStatus()).toEqual({ state: 'synced', pending: 0 });
  });

  it('reports a refused trade, still sends the others, and recovers once it is corrected', async () => {
    server.intercept = ({ body }) =>
      Number(body?.r_multiple) > 1000 ? { status: 400, message: 'numeric field overflow' } : undefined;
    await add('bad', { r_multiple: 9999 });
    await add('good');
    await fullSync(ALICE);

    expect([...server.trades.keys()]).toEqual(['good']);
    expect(await localIds()).toEqual(['bad', 'good']);
    expect(getSyncStatus()).toEqual({ state: 'error', pending: 1 });

    await edit('bad', { r_multiple: 2 });
    await fullSync(ALICE);

    expect(server.trades.get('bad')).toMatchObject({ r_multiple: 2 });
    expect(getSyncStatus()).toEqual({ state: 'synced', pending: 0 });
  });

  it.each([['network', 'network'], ['server', { status: 503 }]] as const)(
    'keeps everything and reports an error on a %s failure', async (_name, failure) => {
      server.intercept = ({ method }) => (method === 'POST' ? failure : undefined);
      await add('a');
      await add('b');
      await fullSync(ALICE);

      expect(server.writes()).toEqual(['POST trades']); // no point in trying the second one
      expect(await localIds()).toEqual(['a', 'b']);
      expect(getSyncStatus()).toEqual({ state: 'error', pending: 2 });
    });

  it('sends a change made while a sync is running', async () => {
    await add('a');
    const first = fullSync(ALICE);
    await add('b');
    await Promise.all([first, fullSync(ALICE)]);

    expect([...server.trades.keys()].sort()).toEqual(['a', 'b']);
    expect(server.writes()).toEqual(['POST trades', 'POST trades']);
    expect(getSyncStatus()).toEqual({ state: 'synced', pending: 0 });
  });
});

describe('automatic sync', () => {
  it('reports an invalid refresh token without deleting the local queue', async () => {
    await add('waiting');
    vi.spyOn(supabase.auth, 'getSession').mockResolvedValueOnce({
      data: { session: null },
      error: new AuthApiError('Invalid Refresh Token', 400, 'refresh_token_not_found'),
    });
    await fullSync(ALICE);
    expect(getSyncStatus()).toEqual({ state: 'auth-required', pending: 1 });
    expect(server.requests).toEqual([]);
    expect(await localIds()).toEqual(['waiting']);
    await fullSync(ALICE);
    expect(getSyncStatus()).toEqual({ state: 'synced', pending: 0 });
    expect(server.trades.has('waiting')).toBe(true);
  });

  it('keeps offline trades and goals, then resumes when the same account signs in', async () => {
    setOnline(false);
    await add('waiting');
    await putLocalGoals({ user_id: ALICE, trades_target: 8, winrate_target: 70, r_target: 5, sync_status: 'pending', updated_at: 1 });
    await fullSync(ALICE);
    expect(getSyncStatus()).toEqual({ state: 'offline', pending: 2 });
    localStorage.clear();
    setOnline(true);
    const stop = startAutoSync(ALICE, false);
    try {
      await vi.waitFor(() => expect(getSyncStatus()).toEqual({ state: 'auth-required', pending: 2 }));
      expect(server.requests).toEqual([]);
      expect(await localIds()).toEqual(['waiting']);
      await supabase.auth.signInWithPassword({ email: 'alice@test.io', password: 'test-password' });
      await vi.waitFor(() => expect(getSyncStatus()).toEqual({ state: 'synced', pending: 0 }));
      expect(server.trades.has('waiting')).toBe(true);
      expect(server.goals.get(ALICE)).toMatchObject({ trades_target: 8, winrate_target: 70, r_target: 5 });
    } finally { stop(); }
  });

  it('tries again by itself after a failure, then stops when the user leaves', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
    try {
      server.intercept = () => ({ status: 503 });
      await add('a');
      const stop = startAutoSync(ALICE);
      await vi.waitFor(() => expect(getSyncStatus().state).toBe('error'));

      server.intercept = null;
      await vi.advanceTimersByTimeAsync(5000);
      await vi.waitFor(() => expect(getSyncStatus()).toEqual({ state: 'synced', pending: 0 }));
      expect(server.trades.has('a')).toBe(true);

      stop();
      const before = server.requests.length;
      await vi.advanceTimersByTimeAsync(10 * 60 * 1000);
      expect(server.requests.length).toBe(before);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('several accounts on one device', () => {
  it("never sends one account's changes under another", async () => {
    await add('a1');
    await edit('a1', { r_multiple: 4 });
    storeSession(BOB);
    await fullSync(BOB);
    expect(server.trades.size).toBe(0);
    expect(getSyncStatus()).toEqual({ state: 'synced', pending: 0 });

    storeSession(ALICE);
    await fullSync(ALICE);
    expect(server.trades.get('a1')).toMatchObject({ user_id: ALICE, r_multiple: 4 });
  });

  it('stops when the session is no longer the one of the account being synced', async () => {
    await add('a1');
    storeSession(BOB);
    await fullSync(ALICE);
    expect(server.requests).toEqual([]);
    expect(await countUnsynced(ALICE)).toBe(1);
  });

  it('clears the device on sign-out, except what the server does not have', async () => {
    seedServer(trade('sent'));
    await fullSync(ALICE);
    await add('waiting');
    await add('b1', { user_id: BOB });

    expect(await purgeLocalData(ALICE)).toBe(1);
    expect(await localIds()).toEqual(['waiting']);
    expect(await localIds(BOB)).toEqual(['b1']);
  });
});

describe('refreshing from the server', () => {
  it.each([1000, 400])('reads every trade when the server returns at most %i rows', async (maxRows) => {
    server.maxRows = maxRows;
    seedServer(...Array.from({ length: 2300 }, (_, i) => trade(`t${String(i).padStart(5, '0')}`)));
    await fullSync(ALICE);
    expect(await localIds()).toHaveLength(2300);
    expect(getSyncStatus().state).toBe('synced');
  });

  it('keeps the time of a trade and when it was recorded', async () => {
    seedServer(trade('a', { heure: '14:30:00', created_at: '2026-12-22T10:00:00.123456+00:00' }));
    await fullSync(ALICE);
    expect((await getAllLocalTrades(ALICE))[0]).toMatchObject({ heure: '14:30', created_at: '2026-12-22T10:00:00.123456+00:00' });
  });

  it('removes trades deleted on another device', async () => {
    seedServer(trade('a'), trade('b'));
    await fullSync(ALICE);
    server.trades.delete('a');
    await fullSync(ALICE);
    expect(await localIds()).toEqual(['b']);
  });

  it('keeps local trades when a page fails', async () => {
    server.maxRows = 1;
    seedServer(trade('a'), trade('b'));
    await fullSync(ALICE);
    let reads = 0;
    server.intercept = ({ method, table }) => (method === 'GET' && table === 'trades' && ++reads === 2 ? { status: 500 } : undefined);
    await fullSync(ALICE);
    expect(await localIds()).toEqual(['a', 'b']);
    expect(getSyncStatus().state).toBe('error');
  });

  it('keeps local trades when the session is gone', async () => {
    seedServer(trade('a'));
    await fullSync(ALICE);
    localStorage.clear();
    await fullSync(ALICE);
    expect(await localIds()).toEqual(['a']);
    expect(getSyncStatus().state).toBe('auth-required');
  });
});

describe('weekly goals', () => {
  const goals = (updated_at: number, trades_target: number) => ({
    user_id: ALICE, trades_target, winrate_target: 60, r_target: 3, sync_status: 'pending' as const, updated_at,
  });

  it('sends local goals and reports a failure', async () => {
    await putLocalGoals(goals(1, 8));
    server.intercept = ({ method, table }) => (method === 'POST' && table === 'weekly_goals' ? { status: 500 } : undefined);
    await fullSync(ALICE);
    expect(getSyncStatus()).toEqual({ state: 'error', pending: 1 });

    server.intercept = null;
    await fullSync(ALICE);
    expect(server.goals.get(ALICE)).toMatchObject({ trades_target: 8 });
    expect(getSyncStatus()).toEqual({ state: 'synced', pending: 0 });
  });

  it('does not lose goals edited while the previous ones are being sent', async () => {
    await putLocalGoals(goals(1, 8));
    let edited: Promise<void> | undefined;
    server.intercept = ({ method, table }) => {
      if (method === 'POST' && table === 'weekly_goals') edited ??= putLocalGoals(goals(2, 12));
      return undefined;
    };
    await fullSync(ALICE);
    await edited;
    await fullSync(ALICE);
    expect(server.goals.get(ALICE)).toMatchObject({ trades_target: 12 });
    expect(await getLocalGoals(ALICE)).toMatchObject({ trades_target: 12, sync_status: 'synced' });
  });
});

describe('upgrade from the previous local database', () => {
  const openV2 = (fill: (tx: IDBTransaction) => void) => new Promise<void>((resolve, reject) => {
    const request = indexedDB.open('orakel-trading', 2);
    request.onupgradeneeded = () => {
      const trades = request.result.createObjectStore('trades', { keyPath: 'id' });
      trades.createIndex('user_id', 'user_id');
      trades.createIndex('sync_status', 'sync_status');
      request.result.createObjectStore('pending_ops', { keyPath: 'id' }).createIndex('trade_id', 'trade_id');
      request.result.createObjectStore('weekly_goals', { keyPath: 'user_id' });
      fill(request.transaction!);
    };
    request.onsuccess = () => { request.result.close(); resolve(); };
    request.onerror = () => reject(request.error);
  });
  type LegacyOp = Omit<PendingOperation, 'user_id'> & { data?: Partial<LocalTrade> };
  const put = (tx: IDBTransaction, trades: LocalTrade[], ops: LegacyOp[]) => {
    trades.forEach(t => tx.objectStore('trades').put(t));
    ops.forEach(op => tx.objectStore('pending_ops').put(op));
  };

  it('keeps waiting changes and sends them for the right account', async () => {
    seedServer(trade('a-old'));
    await openV2(tx => put(tx, [trade('a-new'), trade('a-old'), trade('b-new', { user_id: BOB })], [
      { id: '1', type: 'insert', trade_id: 'a-new', data: trade('a-new'), timestamp: 1 },
      { id: '2', type: 'update', trade_id: 'a-old', data: { r_multiple: 7 }, timestamp: 2 },
      { id: '3', type: 'insert', trade_id: 'b-new', data: trade('b-new', { user_id: BOB }), timestamp: 3 },
      { id: '4', type: 'delete', trade_id: 'unknown', timestamp: 4 },
    ]));
    expect((await getPendingOps(ALICE)).map(op => op.id)).toEqual(['1', '2']);
    expect((await getPendingOps(BOB)).map(op => op.id)).toEqual(['3']);

    await fullSync(ALICE);
    expect(server.trades.get('a-old')).toMatchObject({ r_multiple: 7 });
    expect([...server.trades.values()].every(t => t.user_id === ALICE)).toBe(true);
  });

  it('keeps a deletion when only one account used the device', async () => {
    await openV2(tx => put(tx, [trade('kept')], [{ id: '1', type: 'delete', trade_id: 'gone', timestamp: 1 }]));
    expect((await getPendingOps(ALICE)).map(op => op.trade_id)).toEqual(['gone']);
  });
});
