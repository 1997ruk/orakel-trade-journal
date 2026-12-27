import { supabase } from '@/integrations/supabase/client';

const PAGE = 100;

async function deleteScreenshots(userId: string) {
  const bucket = supabase.storage.from('trade-screenshots');
  for (;;) {
    // Always the first page: the previous ones are gone
    const { data: files, error } = await bucket.list(userId, { limit: PAGE });
    if (error) throw error;
    if (files.length === 0) return;
    const { data: removed, error: removeError } = await bucket.remove(files.map(f => `${userId}/${f.name}`));
    if (removeError) throw removeError;
    if (removed.length === 0) throw new Error('screenshots_left');
  }
}

/** Deletes the account of the signed-in user and all its data. Nothing is deleted if it is refused. */
export async function deleteMyAccount(userId: string): Promise<void> {
  let { error } = await supabase.rpc('delete_my_account');
  if (error?.message === 'screenshots_left') {
    await deleteScreenshots(userId);
    ({ error } = await supabase.rpc('delete_my_account'));
  }
  if (error) throw error;
}

/** What to tell the user when the account could not be deleted. */
export function deleteAccountError(error: { message?: string }): string {
  return error.message === 'admin_account'
    ? "Ce compte est celui de l'administrateur : il ne peut pas être supprimé ici."
    : "Votre compte n'a pas pu être supprimé. Vérifiez votre connexion, puis réessayez.";
}
