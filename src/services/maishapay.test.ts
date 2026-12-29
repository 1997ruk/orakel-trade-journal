import { describe, expect, it, vi } from 'vitest';
import { checkPayment, normalizePhone, readKeys, Refused, startPayment } from '../../supabase/functions/maishapay/api';

const keys = readKeys('MP-SBPK-a', 'MP-SBSK-b')!;
const payment = { id: 'p1', method: 'MPESA' as const, amount: 5, currency: 'USD' };
const answering = (data: object, status = 200) => vi.fn(async (_url: string, _init: RequestInit) => new Response(JSON.stringify({ status: 'success', data }), { status }));
const check = (data: object, status?: number) => checkPayment(keys, payment, answering(data, status) as unknown as typeof fetch);

describe('the keys', () => {
  it('decide whether money really moves', () => {
    expect(readKeys('MP-SBPK-a', 'MP-SBSK-b')).toMatchObject({ test: true });
    expect(readKeys('MP-LIVEPK-a', 'MP-LIVESK-b')).toMatchObject({ test: false });
    expect(readKeys(undefined, 'MP-SBSK-b')).toBeNull();
    expect(() => readKeys('MP-LIVEPK-a', 'MP-SBSK-b')).toThrow('same mode');
  });
});

describe('what became of a payment', () => {
  it('is not taken from the status of the answer, which is always a success', async () => {
    expect(await check({})).toBe('pending');
    expect(await check({ status: 'SUCCESS' })).toBe('pending');
    expect(await check({ transactionStatus: 'Pending' })).toBe('pending');
    expect(await check({ transactionStatus: 'SOMETHING_NEW' })).toBe('pending');
  });

  it('is read in the forms MaishaPay uses', async () => {
    expect(await check({ transactionStatus: 'SUCCESS' })).toBe('paid');
    expect(await check({ payment_status: 'COMPLETED' })).toBe('paid');
    expect(await check({ transactionStatus: 'CANCELED' })).toBe('failed');
  });

  it('is refused for another payment, a lower amount or another currency', async () => {
    const paid = { transactionStatus: 'SUCCESS', originatingTransactionId: 'p1', order: { amount: '5.00', currency: 'USD' } };
    expect(await check(paid)).toBe('paid');
    await expect(check({ ...paid, originatingTransactionId: 'p2' })).rejects.toThrow('another payment');
    await expect(check({ ...paid, order: { amount: 0.05, currency: 'USD' } })).rejects.toThrow('instead of 5');
    await expect(check({ ...paid, order: { amount: 5, currency: 'CDF' } })).rejects.toThrow('CDF');
  });
});

describe('starting a payment', () => {
  const customer = { email: 'a@b.co', phone: '+243810000001', firstName: 'Jo', lastName: 'Do', address: '1 av', city: 'Kin' };
  const start = (data: object, method: 'MPESA' | 'VISA', status?: number) => {
    const fetcher = answering(data, status);
    return { fetcher, result: startPayment(keys, { ...payment, method }, customer, 'https://x/cb', fetcher as unknown as typeof fetch) };
  };

  it('asks for the price in units, with the keys of the mode', async () => {
    const { fetcher, result } = start({ transactionStatus: 'Pending' }, 'MPESA');
    expect(await result).toEqual({});
    const [url, init] = fetcher.mock.calls[0];
    expect(url).toBe('https://marchand.maishapay.online/api/collect/v2/store/mobileMoney');
    expect(JSON.parse(init.body as string)).toMatchObject({
      gatewayMode: 0, transactionReference: 'p1', order: { amount: '5', currency: 'USD' },
      paymentChannel: { channel: 'MOBILEMONEY', provider: 'MPESA', walletID: '+243810000001', callbackUrl: 'https://x/cb' },
    });
  });

  it('only sends a card holder to the page of MaishaPay', async () => {
    const page = 'https://marchand.maishapay.online/api/collect/postRedirectionRequest/1';
    expect(await start({ paymentPage: page }, 'VISA').result).toEqual({ page });
    await expect(start({ paymentPage: 'https://marchand.maishapay.online.pirate.example/' }, 'VISA').result).rejects.toThrow(Refused);
    await expect(start({}, 'VISA').result).rejects.toThrow(Refused);
  });

  it('tells a refusal from a failure', async () => {
    await expect(start({}, 'MPESA', 422).result).rejects.toThrow(Refused);
    await expect(start({}, 'MPESA', 500).result).rejects.not.toThrow(Refused);
  });
});

it('accepts the ways Congolese numbers are written', () => {
  for (const typed of ['0810000001', '810000001', '243810000001', '+243 81 000 00 01', '00243810000001']) {
    expect(normalizePhone(typed)).toBe('+243810000001');
  }
  for (const typed of ['', '123', '+33612345678', '0710000001', null]) expect(normalizePhone(typed)).toBeNull();
});
