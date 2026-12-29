import { supabase } from '@/integrations/supabase/client';
import type { Tables } from '@/integrations/supabase/types';

/** Tools that can be reserved for people who paid. The administrator chooses which ones are. */
export const PREMIUM_TOOLS = {
  stats: 'Statistiques avancées',
  market: 'Marchés en direct',
  pdf: 'Export PDF',
  backtest: 'Backtest',
} as const;
export type PremiumTool = keyof typeof PREMIUM_TOOLS;

export const OPERATORS = ['M-Pesa', 'Airtel Money', 'Orange Money'] as const;
export type Operator = (typeof OPERATORS)[number];

export interface Access {
  /** False until the administrator has entered a number to receive money: nothing is locked. */
  enabled: boolean;
  is_admin: boolean;
  expires_at: string | null;
  price: number;
  currency: string;
  days: number;
  tools: PremiumTool[];
  /** Payments waiting for the administrator. Always 0 for the others. */
  pending?: number;
  /** Messages from users waiting for the administrator. */
  messages?: number;
}

export type PaymentAccount = Tables<'payment_accounts'>;
export type Payment = Pick<Tables<'payments'>, 'id' | 'operator' | 'reference' | 'amount' | 'currency' | 'status' | 'note' | 'created_at'>;
export type ReviewedPayment = Awaited<ReturnType<typeof listPayments>>[number];

const NOT_INSTALLED: Access = {
  enabled: false, is_admin: false, expires_at: null, price: 0, currency: 'USD', days: 0, tools: [],
};

export function hasSubscription(access: Access): boolean {
  return access.expires_at !== null && Date.parse(access.expires_at) > Date.now();
}

export function canUse(access: Access, tool: PremiumTool): boolean {
  return !access.enabled || !access.tools.includes(tool) || access.is_admin || hasSubscription(access);
}

export function formatPrice(amount: number, currency: string): string {
  return `${amount.toLocaleString('fr-FR')} ${currency === 'USD' ? '$' : 'FC'}`;
}

// --- Access, remembered on the device so that paid tools also work offline ---

const CACHE_KEY = 'orakel:access';

export function readCachedAccess(userId: string): Access | null {
  try {
    const cached = JSON.parse(localStorage.getItem(CACHE_KEY) ?? 'null');
    return cached?.userId === userId ? cached.access : null;
  } catch {
    return null;
  }
}

export function forgetCachedAccess() {
  localStorage.removeItem(CACHE_KEY);
}

export async function fetchAccess(userId: string): Promise<Access> {
  const { data, error } = await supabase.rpc('get_my_access');
  // The database has not been updated for payments yet: keep everything open
  if (error && error.code !== 'PGRST202') throw error;
  const access = error ? NOT_INSTALLED : (data as unknown as Access);
  localStorage.setItem(CACHE_KEY, JSON.stringify({ userId, access }));
  return access;
}

// --- Paying ---

export const PAYMENT_STATUS: Record<string, { label: string; className: string }> = {
  pending: { label: 'En attente de vérification', className: 'text-gold' },
  approved: { label: 'Validé', className: 'text-profit' },
  rejected: { label: 'Refusé', className: 'text-loss-light' },
};

const ERRORS: Record<string, string> = {
  invalid_phone: 'Le numéro doit contenir entre 9 et 15 chiffres.',
  invalid_reference: 'La référence doit contenir entre 4 et 40 lettres ou chiffres, sans caractère spécial.',
  reference_already_used: 'Cette référence a déjà été envoyée. Vérifiez-la dans le SMS de votre opérateur.',
  too_many_pending: 'Vous avez déjà 3 paiements en attente de vérification.',
  unknown_operator: "Cet opérateur n'est plus disponible. Choisissez-en un autre.",
  already_reviewed: 'Ce paiement a déjà été traité.',
  invalid_days: 'La durée doit être comprise entre 1 et 3660 jours.',
  code_exists: 'Ce code existe déjà. Choisissez-en un autre.',
};

/** What to tell the user when a request fails. */
export function billingError(error: { message: string }): string {
  return ERRORS[error.message] ?? 'La demande a échoué. Vérifiez votre connexion, puis réessayez.';
}

export async function fetchPaymentAccounts(): Promise<PaymentAccount[]> {
  const { data, error } = await supabase.from('payment_accounts').select('*');
  if (error) throw error;
  return data.sort((a, b) => OPERATORS.indexOf(a.operator as Operator) - OPERATORS.indexOf(b.operator as Operator));
}

export async function fetchMyPayments(userId: string): Promise<Payment[]> {
  const { data, error } = await supabase.from('payments')
    .select('id, operator, reference, amount, currency, status, note, created_at')
    .eq('user_id', userId).order('created_at', { ascending: false }).limit(5);
  if (error) throw error;
  return data;
}

export async function submitPayment(operator: string, phone: string, reference: string): Promise<void> {
  const { error } = await supabase.rpc('submit_payment', { p_operator: operator, p_phone: phone, p_reference: reference });
  if (error) throw error;
  // Not awaited: the payment is recorded, whether or not the administrator gets the e-mail
  void supabase.functions.invoke('notify-payment').then(({ error: notifyError }) => {
    if (notifyError) console.error('The administrator was not told by e-mail', notifyError);
  });
}

// --- Administration: the database refuses these to everyone else ---

export async function listPayments() {
  const { data, error } = await supabase.rpc('list_payments');
  if (error) throw error;
  return data;
}

export async function reviewPayment(id: string, approve: boolean, note?: string): Promise<void> {
  const { error } = await supabase.rpc('review_payment', { p_id: id, p_approve: approve, p_note: note });
  if (error) throw error;
}

export interface Overview {
  accounts: number;
  active: number;
  expiring: number;
  pending: number;
  currency: string;
  // Missing until the database has been updated
  messages?: number;
  /** Accounts created in the last 30 days. */
  joined?: number;
  /** Accounts whose e-mail address was never confirmed. */
  unconfirmed?: number;
  /** People who signed in or noted a trade in the last 7 days. */
  users?: number;
  trades?: number;
  trades_week?: number;
  /** The last six months, oldest first. */
  months: { month: string; amount: number; payments: number; accounts?: number }[];
}

export async function fetchOverview(): Promise<Overview> {
  const p_timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const { data, error } = await supabase.rpc('billing_overview', { p_timezone });
  if (error) throw error;
  return data as unknown as Overview;
}

export async function listSubscribers() {
  const { data, error } = await supabase.rpc('list_subscribers');
  if (error) throw error;
  return data;
}
export type Subscriber = Awaited<ReturnType<typeof listSubscribers>>[number];

const DAY_MS = 24 * 60 * 60 * 1000;
export type SubscriberState = 'admin' | 'expiring' | 'active' | 'expired' | 'none';

export function subscriberState(subscriber: Pick<Subscriber, 'is_admin' | 'expires_at'>): SubscriberState {
  if (subscriber.is_admin) return 'admin';
  if (!subscriber.expires_at) return 'none';
  const left = Date.parse(subscriber.expires_at) - Date.now();
  if (left <= 0) return 'expired';
  return left <= 7 * DAY_MS ? 'expiring' : 'active';
}

export async function extendSubscription(userId: string, days: number): Promise<void> {
  const { error } = await supabase.rpc('extend_subscription', { p_user_id: userId, p_days: days });
  if (error) throw error;
}

export async function endSubscription(userId: string): Promise<void> {
  const { error } = await supabase.rpc('end_subscription', { p_user_id: userId });
  if (error) throw error;
}

export async function savePaymentAccount(account: PaymentAccount): Promise<void> {
  const { error } = await supabase.from('payment_accounts').upsert(account);
  if (error) throw error;
}

export async function saveBillingSettings(settings: Pick<Access, 'price' | 'days' | 'tools'>): Promise<void> {
  const { error } = await supabase.from('billing_settings').update(settings).eq('id', true);
  if (error) throw error;
}
