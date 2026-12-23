import { useCallback, useEffect, useState } from 'react';
import { ArrowRight, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/useAuth';
import { OLD_HOST, SITE_URL } from '@/lib/site';
import { countUnsynced } from '@/services/indexedDB';
import { fullSync } from '@/services/syncService';

const goToNewSite = () => {
  const { pathname, search, hash } = window.location;
  window.location.replace(SITE_URL + pathname + search + hash);
};

/**
 * On the former address, sends visitors to the new one. Browsers keep the data of each address
 * apart: what was entered here and not sent yet would be left behind, so it is sent first.
 */
export default function MovedNotice({ host = window.location.hostname }) {
  const { user, loading } = useAuth();
  const [sending, setSending] = useState(false);
  const [unsent, setUnsent] = useState(0);
  // Links in the e-mails already sent sign the user in here: let them choose their password first
  const moved = host === OLD_HOST && window.location.pathname !== '/reset-password';

  useEffect(() => {
    if (moved && !loading && !user) goToNewSite();
  }, [moved, loading, user]);

  const leave = useCallback(async () => {
    if (!user) return;
    setSending(true);
    await fullSync(user.id);
    const left = await countUnsynced(user.id);
    if (left === 0) return goToNewSite();
    setUnsent(left);
    setSending(false);
  }, [user]);

  if (!moved || !user) return null;

  return (
    <div role="status" className="sticky top-0 z-40 border-b border-primary/30 bg-card px-4 py-3">
      <div className="container mx-auto flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="font-semibold text-foreground">Le journal a changé d'adresse</p>
          <p className="text-sm text-muted-foreground">
            {unsent > 0
              ? `${unsent} modification${unsent > 1 ? 's' : ''} à envoyer avant de partir : vérifiez votre connexion, puis réessayez.`
              : 'Vos trades vous y attendent. Reconnectez-vous avec le même e-mail et le même mot de passe.'}
          </p>
        </div>
        <Button onClick={leave} disabled={sending} size="sm" className="shrink-0">
          {sending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <ArrowRight className="mr-2 h-4 w-4" />}
          {sending ? 'Envoi de vos trades…' : 'Aller à la nouvelle adresse'}
        </Button>
      </div>
    </div>
  );
}
