import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Capacitor } from '@capacitor/core';
import { FunctionsHttpError } from '@supabase/supabase-js';
import { fetchOnlineMode, readRememberedPayment } from '@/services/onlinePayment';
import OnlinePayment from './OnlinePayment';

const { invoke } = vi.hoisted(() => ({ invoke: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { functions: { invoke } } }));

const onPaid = vi.fn();
const pay = async () => {
  fireEvent.change(screen.getByLabelText('Votre numéro Mobile Money'), { target: { value: '0810000001' } });
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: /Payer|Essayer/ })); });
};
const wait = () => act(async () => { await vi.advanceTimersByTimeAsync(4000); });

beforeEach(() => { vi.useFakeTimers(); vi.clearAllMocks(); localStorage.clear(); vi.spyOn(console, 'error').mockImplementation(() => {}); });
afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); });

it('waits for the customer to confirm on the phone, then says it is paid', async () => {
  invoke.mockResolvedValueOnce({ data: { id: 'p1' } }).mockResolvedValueOnce({ data: { status: 'pending' } }).mockResolvedValueOnce({ data: { status: 'paid' } });
  const onFollow = vi.fn();
  render(<OnlinePayment price="5 $" cards test={false} onPaid={onPaid} onFollow={onFollow} />);
  await pay();
  expect(onFollow).toHaveBeenLastCalledWith(true); // the other way to pay is hidden meanwhile
  expect(screen.getByText('Confirmez sur votre téléphone')).toBeInTheDocument();
  expect(readRememberedPayment()).toBe('p1');
  await wait();
  expect(onPaid).not.toHaveBeenCalled();
  await wait();
  expect(screen.getByText('Paiement reçu')).toBeInTheDocument();
  expect(onPaid).toHaveBeenCalledOnce();
  expect(readRememberedPayment()).toBeNull();
});

it('explains a refusal, and does not invite to pay twice when the answer is late', async () => {
  invoke.mockResolvedValueOnce({ error: new FunctionsHttpError(new Response(JSON.stringify({ error: 'invalid_phone' }), { status: 400 })) });
  render(<OnlinePayment price="5 $" cards test={false} onPaid={onPaid} />);
  await pay();
  expect(screen.getByRole('alert')).toHaveTextContent('numéro congolais valide');

  invoke.mockResolvedValueOnce({ data: { id: 'p1' } }).mockResolvedValue({ data: { status: 'pending' } });
  await pay();
  await act(async () => { await vi.advanceTimersByTimeAsync(200_000); });
  expect(screen.getByRole('status')).toHaveTextContent('ne payez pas une deuxième fois');
  expect(readRememberedPayment()).toBe('p1');
});

it('is never offered in the Android app', async () => {
  vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(true);
  expect(await fetchOnlineMode()).toBe('off');
  expect(invoke).not.toHaveBeenCalled();
});

it('is not offered while the server is not ready', async () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  invoke.mockResolvedValue({ error: new Error('not found') });
  expect(await fetchOnlineMode()).toBe('off');
});
