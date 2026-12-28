import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { IDBFactory } from 'fake-indexeddb';
import { server, SESSION_KEY, storeSession, supabase } from '@/test/fakeSupabase';
import { countUnsynced, getAllLocalTrades, recordLocalChange, type LocalTrade } from '@/services/indexedDB';
import { AuthProvider, useAuth } from './useAuth';

vi.mock('@/integrations/supabase/client', async () => ({
  supabase: (await import('@/test/fakeSupabase')).supabase,
}));

const setOnline = (online: boolean) => {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(online);
  server.online = online;
};
const open = () => renderHook(() => useAuth(), { wrapper: AuthProvider });
const openSignedIn = async () => {
  storeSession('alice');
  const app = open();
  await waitFor(() => expect(app.result.current.user?.id).toBe('alice'));
  return app;
};
const addTrade = () => recordLocalChange({
  id: 'op', user_id: 'alice', trade_id: 't', type: 'insert', timestamp: 1, data: { id: 't', user_id: 'alice' } as LocalTrade,
});

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
  server.reset();
  localStorage.clear();
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => { vi.restoreAllMocks(); });

describe('opening the app', () => {
  it('asks to sign in on a new device', async () => {
    const { result } = open();
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.user).toBeNull();
    expect(result.current.sessionReady).toBe(false);
  });

  it('opens the journal offline with an expired session', async () => {
    (await openSignedIn()).unmount();
    storeSession('alice', { expired: true });
    setOnline(false);

    const { result } = open();
    await waitFor(() => expect(result.current.user?.id).toBe('alice'), { timeout: 500 });
    expect(result.current.loading).toBe(false);
    expect(result.current.sessionReady).toBe(false);
  });

  it('asks to sign in when the server ends the session', async () => {
    const { result } = await openSignedIn();
    await act(async () => { await supabase.auth.signOut(); });
    expect(result.current.user).toBeNull();
    expect(result.current.sessionReady).toBe(false);
    expect(localStorage.getItem('orakel:last-user')).toBeNull();
  });

  it('keeps the same user object when the token is renewed', async () => {
    const { result } = await openSignedIn();
    const before = result.current.user;
    await act(async () => { await supabase.auth.refreshSession(); });
    expect(result.current.user).toBe(before);
    expect(result.current.sessionReady).toBe(true);
  });

  it('marks the server session ready when the offline account reconnects', async () => {
    (await openSignedIn()).unmount();
    storeSession('alice', { expired: true });
    setOnline(false);
    const { result } = open();
    await waitFor(() => expect(result.current.user?.id).toBe('alice'));
    expect(result.current.sessionReady).toBe(false);
    setOnline(true);
    await act(async () => { await result.current.signIn('alice@test.io', 'test-password'); });
    await waitFor(() => expect(result.current.sessionReady).toBe(true));
    expect(result.current.user?.id).toBe('alice');
  });
});

describe('signing out', () => {
  it('sends what is waiting, then clears the device', async () => {
    const { result } = await openSignedIn();
    await addTrade();
    await act(async () => { expect(await result.current.signOut()).toEqual({ unsynced: 0 }); });

    expect(server.trades.has('t')).toBe(true);
    expect(await getAllLocalTrades('alice')).toEqual([]);
    expect(result.current.user).toBeNull();
  });

  it('works offline, keeps unsent changes, and does not reopen the account', async () => {
    const app = await openSignedIn();
    await addTrade();
    setOnline(false);
    await act(async () => { expect(await app.result.current.signOut()).toEqual({ unsynced: 1 }); });

    expect(app.result.current.user).toBeNull();
    expect(await countUnsynced('alice')).toBe(1);
    expect(localStorage.getItem(SESSION_KEY)).toBeNull();
    app.unmount();

    const { result } = open();
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.user).toBeNull();
  });
});

describe('deleting the account', () => {
  it('erases it from the server and from the device, even what was never sent', async () => {
    const app = await openSignedIn();
    server.trades.set('old', { id: 'old', user_id: 'alice' });
    server.trades.set('other', { id: 'other', user_id: 'bob' });
    await addTrade();
    await act(async () => { await app.result.current.deleteAccount(); });

    expect([...server.trades.keys()]).toEqual(['other']);
    expect(await getAllLocalTrades('alice')).toEqual([]);
    expect(await countUnsynced('alice')).toBe(0);
    expect(localStorage.getItem(SESSION_KEY)).toBeNull();
    expect(app.result.current.user).toBeNull();
  });

  it('keeps everything when it is refused', async () => {
    const { result } = await openSignedIn();
    await addTrade();
    server.intercept = ({ table }) => (table.startsWith('rpc/') ? { status: 400, message: 'admin_account' } : undefined);
    await act(async () => { await expect(result.current.deleteAccount()).rejects.toMatchObject({ message: 'admin_account' }); });

    expect(result.current.user?.id).toBe('alice');
    expect(await countUnsynced('alice')).toBe(1);
    expect(localStorage.getItem(SESSION_KEY)).not.toBeNull();
  });
});
