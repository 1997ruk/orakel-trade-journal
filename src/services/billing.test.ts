import { beforeEach, describe, expect, it, vi } from 'vitest';
import { billingError, canUse, fetchAccess, formatPrice, readCachedAccess, subscriberState, type Access } from './billing';

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc } }));

const inDays = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString();
const access = (changes: Partial<Access> = {}): Access => ({
  enabled: true, is_admin: false, expires_at: null, price: 5, currency: 'USD', days: 30, tools: ['stats', 'market', 'pdf'], ...changes,
});

beforeEach(() => { localStorage.clear(); });

describe('who can use a premium tool', () => {
  it.each([
    ['someone who has not paid', access(), false],
    ['someone whose access is over', access({ expires_at: inDays(-1) }), false],
    ['someone who has paid', access({ expires_at: inDays(1) }), true],
    ['an administrator', access({ is_admin: true }), true],
    ['everyone while there is no number to pay to', access({ enabled: false }), true],
    ['everyone when the tool is free', access({ tools: ['pdf'] }), true],
  ])('%s', (_who, value, expected) => {
    expect(canUse(value, 'stats')).toBe(expected);
  });
});

describe('access', () => {
  it('is remembered for the same account only', async () => {
    rpc.mockResolvedValue({ data: access({ expires_at: inDays(3) }), error: null });
    const fetched = await fetchAccess('alice');
    expect(readCachedAccess('alice')).toEqual(fetched);
    expect(readCachedAccess('bob')).toBeNull();
  });

  it('stays open while the database is not ready for payments', async () => {
    rpc.mockResolvedValue({ data: null, error: { code: 'PGRST202', message: 'not found' } });
    expect(canUse(await fetchAccess('alice'), 'stats')).toBe(true);
  });

  it('is not opened by a failed request, which keeps what was known', async () => {
    rpc.mockResolvedValueOnce({ data: access(), error: null });
    await fetchAccess('alice');
    rpc.mockResolvedValue({ data: null, error: { code: '', message: 'Failed to fetch' } });
    await expect(fetchAccess('alice')).rejects.toBeTruthy();
    expect(canUse(readCachedAccess('alice')!, 'stats')).toBe(false);
  });
});

it.each([
  ['admin', { is_admin: true, expires_at: inDays(-3) }],
  ['active', { is_admin: false, expires_at: inDays(20) }],
  ['expiring', { is_admin: false, expires_at: inDays(6) }],
  ['expired', { is_admin: false, expires_at: inDays(-1) }],
  ['none', { is_admin: false, expires_at: null as unknown as string }],
])('shows a subscriber as %s', (expected, subscriber) => {
  expect(subscriberState(subscriber)).toBe(expected);
});

it('explains refusals, and prices', () => {
  expect(billingError({ message: 'reference_already_used' })).toMatch(/déjà été envoyée/);
  expect(billingError({ message: 'whatever' })).toMatch(/connexion/);
  expect(formatPrice(5, 'USD')).toBe('5 $');
});
