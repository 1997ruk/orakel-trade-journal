import { beforeEach, describe, expect, it, vi } from 'vitest';
import { checkPurchase, consumePurchase, signIn } from '../../supabase/functions/verify-play-purchase/google';
import { buyPremium, fetchPlayProduct, redeemWaitingPurchases } from './playBilling';

const { play, invoke, native } = vi.hoisted(() => ({
  play: { purchaseProduct: vi.fn(), getPurchases: vi.fn(), getProduct: vi.fn(), isBillingSupported: vi.fn() },
  invoke: vi.fn(),
  native: vi.fn(),
}));
vi.mock('@capgo/native-purchases', () => ({ NativePurchases: play, PURCHASE_TYPE: { INAPP: 'inapp' } }));
vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: native } }));
vi.mock('@capacitor/app', () => ({ App: {} }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { functions: { invoke } } }));

beforeEach(() => {
  vi.resetAllMocks();
  native.mockReturnValue(true);
  invoke.mockResolvedValue({ data: { state: 'paid' }, error: null });
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

describe('the server, asking Google about a purchase', () => {
  const real = {
    orderId: 'GPA.1', obfuscatedExternalAccountId: 'alice',
    productLineItem: [{ productId: 'acces_premium' }], purchaseStateContext: { purchaseState: 'PURCHASED' },
  };
  const google = (body: object, status = 200) => vi.fn(async () => new Response(JSON.stringify(body), { status }));
  const check = (body: object, status?: number) => checkPurchase('t', 'token/1', 'alice', google(body, status));

  it('accepts a paid purchase', async () => {
    const fetcher = google(real);
    expect(await checkPurchase('t', 'token/1', 'alice', fetcher)).toEqual({ state: 'paid', reference: 'GPA.1' });
    expect(fetcher).toHaveBeenCalledWith(expect.stringMatching(/com\.orakeltradingacademy\.journal\/purchases\/productsv2\/tokens\/token%2F1$/), expect.anything());
  });

  it.each([
    ['invented', {}, 404, 'unknown_purchase'],
    ['made by someone else', { ...real, obfuscatedExternalAccountId: 'bob' }, 200, 'other_account'],
    ['made by nobody known', { ...real, obfuscatedExternalAccountId: undefined }, 200, 'other_account'],
    ['of another product', { ...real, productLineItem: [{ productId: 'gratuit' }] }, 200, 'other_product'],
    ['cancelled', { ...real, purchaseStateContext: { purchaseState: 'CANCELLED' } }, 200, 'not_paid'],
    ['without a state', { ...real, purchaseStateContext: undefined }, 200, 'not_paid'],
  ])('refuses a purchase %s', async (_case, body, status, reason) => {
    expect(await check(body, status)).toEqual({ state: 'refused', reason });
  });

  it('waits for a payment that is not finished', async () => {
    expect(await check({ ...real, purchaseStateContext: { purchaseState: 'PENDING' } })).toEqual({ state: 'pending' });
  });

  it('decides nothing when Google does not answer', async () => {
    await expect(check({}, 500)).rejects.toThrow('500');
    await expect(consumePurchase('t', 'x', google({}, 500))).rejects.toThrow('500');
  });

  it('signs in with a signature Google can verify', async () => {
    const pair = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
    const der = new Uint8Array(await crypto.subtle.exportKey('pkcs8', pair.privateKey));
    const private_key = `-----BEGIN PRIVATE KEY-----\n${btoa(String.fromCharCode(...der)).replace(/(.{64})/g, '$1\n')}\n-----END PRIVATE KEY-----\n`;
    const fetcher = vi.fn(async (_url: string, init: RequestInit) => {
      const [header, claims, signature] = (init.body as URLSearchParams).get('assertion')!.split('.');
      const bytes = (part: string) => Uint8Array.from(atob(part.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
      const valid = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', pair.publicKey, bytes(signature), new TextEncoder().encode(`${header}.${claims}`));
      return new Response(JSON.stringify({ access_token: valid && JSON.parse(atob(claims)).iss }));
    });
    expect(await signIn({ client_email: 'robot@orakel', private_key }, fetcher as unknown as typeof fetch)).toBe('robot@orakel');
  });
});

describe('the app', () => {
  it('sells nothing on the site, nor where Google Play has no such product', async () => {
    native.mockReturnValue(false);
    expect(await fetchPlayProduct()).toBeNull();
    expect(play.isBillingSupported).not.toHaveBeenCalled();

    native.mockReturnValue(true);
    play.isBillingSupported.mockResolvedValue({ isBillingSupported: true });
    play.getProduct.mockRejectedValue(new Error('Product not found'));
    expect(await fetchPlayProduct()).toBeNull();
  });

  it('writes who buys into the purchase, and lets the server close it', async () => {
    play.purchaseProduct.mockResolvedValue({ purchaseToken: 'abc' });
    expect(await buyPremium('alice')).toBe('paid');
    expect(play.purchaseProduct).toHaveBeenCalledWith(expect.objectContaining({ appAccountToken: 'alice', autoAcknowledgePurchases: false }));
    expect(invoke).toHaveBeenCalledWith('verify-play-purchase', { body: { purchaseToken: 'abc' } });
  });

  it('tells a cancelled purchase and one waiting for cash from a failure', async () => {
    play.purchaseProduct.mockRejectedValueOnce({ code: 'USER_CANCELED', message: '' });
    expect(await buyPremium('alice')).toBe('cancelled');
    play.purchaseProduct.mockRejectedValueOnce({ code: 'PURCHASE_PENDING', message: 'Purchase is pending' });
    expect(await buyPremium('alice')).toBe('pending');
    play.purchaseProduct.mockRejectedValueOnce(new Error('Billing unavailable'));
    await expect(buyPremium('alice')).rejects.toThrow('Billing unavailable');
  });

  it('reports purchases left halfway, once they are paid', async () => {
    play.getPurchases.mockResolvedValue({ purchases: [
      { productIdentifier: 'acces_premium', purchaseState: '1', purchaseToken: 'paid' },
      { productIdentifier: 'acces_premium', purchaseState: '2', purchaseToken: 'cash' },
    ] });
    expect(await redeemWaitingPurchases('alice')).toBe(true);
    expect(invoke.mock.calls.map(c => c[1].body.purchaseToken)).toEqual(['paid']);
  });
});
