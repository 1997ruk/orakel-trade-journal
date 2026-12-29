import { FunctionsHttpError } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { isNativeApp } from '@/lib/nativeApp';

/** Paying online on the site, through the `maishapay` function. Never in the Android app: Google Play forbids it. */
export type OnlineMode = 'off' | 'test' | 'live';
export type PaymentStatus = 'pending' | 'paid' | 'failed';

export const ONLINE_METHODS = [
  { id: 'MPESA', label: 'M-Pesa', card: false },
  { id: 'AIRTEL', label: 'Airtel Money', card: false },
  { id: 'ORANGE', label: 'Orange Money', card: false },
  { id: 'VISA', label: 'Carte Visa', card: true },
  { id: 'MASTERCARD', label: 'Carte Mastercard', card: true },
] as const;
export type OnlineMethod = (typeof ONLINE_METHODS)[number]['id'];

export interface PaymentDetails {
  method: OnlineMethod;
  phone: string;
  firstName?: string;
  lastName?: string;
  address?: string;
  city?: string;
}

async function call<T>(body: object): Promise<T> {
  const { data, error } = await supabase.functions.invoke('maishapay', { body });
  if (error instanceof FunctionsHttpError) {
    const answer = await (error.context as Response).json().catch(() => ({}));
    throw new Error(answer.error ?? 'server');
  }
  if (error) throw error;
  return data;
}

/** Whether this user can pay online. While it is being tested, only the administrator can. */
export async function fetchOnlineMode(): Promise<OnlineMode> {
  if (isNativeApp()) return 'off';
  try {
    return (await call<{ mode: OnlineMode }>({ action: 'options' })).mode;
  } catch (err) {
    console.warn('Paying online is not available', err);
    return 'off';
  }
}

/** Starts a payment. A card is then paid on the page of MaishaPay. */
export async function startOnlinePayment(details: PaymentDetails): Promise<{ id: string; page?: string }> {
  const started = await call<{ id: string; page?: string }>({ action: 'start', ...details });
  rememberPayment(started.id);
  return started;
}

export const checkOnlinePayment = (id: string) => call<{ status: PaymentStatus; test: boolean }>({ action: 'check', id });

const ERRORS: Record<string, string> = {
  invalid_phone: 'Entrez un numéro congolais valide, par exemple 0812345678.',
  missing_details: 'Remplissez toutes les informations demandées pour la carte.',
  unknown_method: "Ce moyen de paiement n'est pas disponible. Choisissez-en un autre.",
  too_many_attempts: 'Trop de tentatives. Patientez 15 minutes, puis réessayez.',
  not_started: "Le paiement n'a pas pu être lancé et rien n'a été débité. Vérifiez le numéro ou choisissez un autre moyen.",
};

export const onlinePaymentError = (error: unknown): string =>
  ERRORS[(error as Error).message] ?? 'Le paiement a échoué. Vérifiez votre connexion, puis réessayez.';

// --- The payment being followed, kept in case the page is closed before it ends ---

const KEY = 'orakel:online-payment';
const KEEP_MS = 24 * 60 * 60 * 1000;

export const rememberPayment = (id: string) => localStorage.setItem(KEY, JSON.stringify({ id, at: Date.now() }));
export const forgetPayment = () => localStorage.removeItem(KEY);

export function readRememberedPayment(): string | null {
  try {
    const { id, at } = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    if (typeof id === 'string' && Date.now() - at < KEEP_MS) return id;
  } catch { /* unusable: forget it */ }
  forgetPayment();
  return null;
}
