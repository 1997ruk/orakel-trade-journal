import { supabase } from '@/integrations/supabase/client';
import type { Tables } from '@/integrations/supabase/types';

/** What passes between the users and the administrator: announcements, messages, promo codes. */
export type Announcement = Pick<Tables<'announcements'>, 'id' | 'title' | 'body'>;
export type SupportMessage = Pick<Tables<'support_messages'>, 'id' | 'message' | 'created_at' | 'reply' | 'answered_at' | 'seen'>;

const COLUMNS = 'id, message, created_at, reply, answered_at, seen';

/** The latest announcement, if there is one to show. */
export async function fetchAnnouncement(): Promise<Announcement | null> {
  const { data, error } = await supabase.from('announcements').select('id, title, body')
    .eq('active', true).order('created_at', { ascending: false }).limit(1);
  if (error) throw error;
  return data[0] ?? null;
}

export async function fetchMyMessages(userId: string): Promise<SupportMessage[]> {
  const { data, error } = await supabase.from('support_messages').select(COLUMNS)
    .eq('user_id', userId).order('created_at', { ascending: false }).limit(20);
  if (error) throw error;
  return data;
}

export async function sendMessage(message: string): Promise<void> {
  const { error } = await supabase.rpc('send_support_message', { p_message: message });
  if (error) throw error;
}

export async function markRepliesSeen(): Promise<void> {
  const { error } = await supabase.rpc('mark_replies_seen');
  if (error) throw error;
}

export type PromoResult = { result: 'ok'; days: number } | { result: 'unknown_code' | 'already_used' | 'used_up' | 'too_many_attempts' };

export async function redeemPromoCode(code: string): Promise<PromoResult> {
  const { data, error } = await supabase.rpc('redeem_promo_code', { p_code: code });
  if (error) throw error;
  return data as unknown as PromoResult;
}

// --- Administration: the database refuses these to everyone else ---

export async function listMessages() {
  const { data, error } = await supabase.rpc('list_support_messages');
  if (error) throw error;
  return data;
}

/** Without a reply, the message is only put away. */
export async function answerMessage(id: string, reply?: string): Promise<void> {
  const { error } = await supabase.rpc('answer_support_message', { p_id: id, p_reply: reply });
  if (error) throw error;
}

export async function listAnnouncements(): Promise<Tables<'announcements'>[]> {
  const { data, error } = await supabase.from('announcements').select('*').order('created_at', { ascending: false }).limit(20);
  if (error) throw error;
  return data;
}

/** The new announcement takes the place of the others: users only see one. */
export async function publishAnnouncement(title: string, body: string): Promise<void> {
  const { error } = await supabase.from('announcements').insert({ title, body });
  if (error) throw error;
}

export async function showAnnouncement(id: string, active: boolean): Promise<void> {
  const { error } = await supabase.from('announcements').update({ active }).eq('id', id);
  if (error) throw error;
}

export async function deleteAnnouncement(id: string): Promise<void> {
  const { error } = await supabase.from('announcements').delete().eq('id', id);
  if (error) throw error;
}

export type PromoCode = Tables<'promo_codes'>;

export async function listPromoCodes(): Promise<PromoCode[]> {
  const { data, error } = await supabase.from('promo_codes').select('*').order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}

export async function createPromoCode(code: Pick<PromoCode, 'code' | 'days' | 'max_uses' | 'expires_at'>): Promise<void> {
  const { error } = await supabase.from('promo_codes').insert(code);
  if (error) throw error.code === '23505' ? new Error('code_exists') : error;
}

export async function activatePromoCode(code: string, active: boolean): Promise<void> {
  const { error } = await supabase.from('promo_codes').update({ active }).eq('code', code);
  if (error) throw error;
}

export async function listAdminLog(): Promise<Tables<'admin_log'>[]> {
  const { data, error } = await supabase.from('admin_log').select('*').order('id', { ascending: false }).limit(50);
  if (error) throw error;
  return data;
}

/** The function or table asked for does not exist: the database has not been updated yet. */
export const isNotInstalled = (error: unknown) => ['PGRST202', 'PGRST205', '42P01'].includes((error as { code?: string } | null)?.code ?? '');
