import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import MovedNotice from './MovedNotice';
import { SITE_URL } from '@/lib/site';

const { auth, fullSync, countUnsynced } = vi.hoisted(() => ({
  auth: { user: null as { id: string } | null, loading: false },
  fullSync: vi.fn(async () => {}),
  countUnsynced: vi.fn(async () => 0),
}));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => auth }));
vi.mock('@/services/syncService', () => ({ fullSync }));
vi.mock('@/services/indexedDB', () => ({ countUnsynced }));

const LOVABLE = 'orakel-trade-journal.lovable.app';
const replace = vi.fn();
const visit = (path: string, hostname = LOVABLE) => {
  const { pathname, search, hash } = new URL(path, `https://${hostname}`);
  vi.stubGlobal('location', { hostname, pathname, search, hash, replace });
};
const leave = () => act(async () => { fireEvent.click(screen.getByRole('button')); });

beforeEach(() => {
  auth.user = { id: 'u1' };
  auth.loading = false;
  vi.clearAllMocks();
  visit('/dashboard');
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

it('stays silent on the new address', () => {
  auth.user = null;
  const { container } = render(<MovedNotice host={new URL(SITE_URL).hostname} />);
  expect(container.innerHTML).toBe('');
  expect(replace).not.toHaveBeenCalled();
});

it.each([LOVABLE, 'orakel-trade-journal.vercel.app'])('sends visitors of %s to the same page of the new address', host => {
  auth.user = null;
  visit('/admin?tab=payments#a', host);
  render(<MovedNotice />);
  expect(replace).toHaveBeenCalledExactlyOnceWith(`${SITE_URL}/admin?tab=payments#a`);
});

it('waits to know whether someone is signed in', () => {
  auth.user = null;
  auth.loading = true;
  render(<MovedNotice />);
  expect(replace).not.toHaveBeenCalled();
});

it('lets a password be chosen from a link already sent', () => {
  auth.user = null;
  visit('/reset-password#access_token=x');
  render(<MovedNotice />);
  expect(replace).not.toHaveBeenCalled();
});

it('sends the trades before leaving', async () => {
  render(<MovedNotice />);
  expect(replace).not.toHaveBeenCalled();
  await leave();
  expect(fullSync).toHaveBeenCalledWith('u1');
  expect(replace).toHaveBeenCalledExactlyOnceWith(`${SITE_URL}/dashboard`);
});

it('never leaves unsent trades behind', async () => {
  countUnsynced.mockResolvedValueOnce(2);
  render(<MovedNotice />);
  await leave();
  expect(replace).not.toHaveBeenCalled();
  expect(screen.getByRole('status').textContent).toContain('2 modifications à envoyer');
  await leave();
  expect(replace).toHaveBeenCalledOnce();
});
