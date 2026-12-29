import { useCallback, useEffect, useState } from 'react';
import { ContactLink } from '@/components/InfoPage';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/use-toast';
import { fetchMyMessages, markRepliesSeen, sendMessage, type SupportMessage } from '@/services/community';
import { formatDay } from '@/utils/trades';

const ERRORS: Record<string, string> = {
  invalid_message: 'Écrivez entre 5 et 2000 caractères.',
  too_many_messages: 'Vous avez déjà envoyé 5 messages en 24 heures. Attendez une réponse ou écrivez-nous par e-mail.',
};

/** Writing to the administrator, and reading the answers. Without an account, by e-mail. */
const SupportForm = () => {
  const { user, sessionReady } = useAuth();
  const { toast } = useToast();
  const [messages, setMessages] = useState<SupportMessage[] | null>(null);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const userId = sessionReady ? user?.id : undefined;

  const load = useCallback(async () => {
    if (!userId) return;
    try {
      const mine = await fetchMyMessages(userId);
      setMessages(mine);
      if (mine.some(m => m.reply && !m.seen)) await markRepliesSeen();
    } catch (err) {
      console.error('Messages failed to load', err); // the e-mail address stays
    }
  }, [userId]);
  useEffect(() => { void load(); }, [load]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    setError(null);
    try {
      await sendMessage(text);
      setText('');
      toast({ title: 'Message envoyé', description: 'La réponse apparaîtra ici et sur votre accueil.' });
      await load();
    } catch (err) {
      console.error('Message not sent', err);
      setError(ERRORS[(err as Error).message] ?? "Le message n'est pas parti. Vérifiez votre connexion, puis réessayez.");
    } finally {
      setSending(false);
    }
  };

  if (!messages) return <p>Écrivez-nous : <ContactLink /></p>;
  return (
    <div className="space-y-4">
      <form onSubmit={handleSubmit} className="space-y-3">
        <Textarea aria-label="Votre message" placeholder="Votre question ou votre idée" value={text} onChange={e => setText(e.target.value)} minLength={5} maxLength={2000} required rows={4} className="border-border bg-card text-foreground" />
        {error && <p role="alert" className="text-sm text-loss-light">{error}</p>}
        <Button type="submit" disabled={sending} className="gradient-gold rounded-full px-6 font-semibold text-primary-foreground">{sending ? 'Envoi...' : 'Envoyer'}</Button>
      </form>
      {messages.map(m => (
        <article key={m.id} className="panel space-y-3 p-4 text-sm">
          <p className="whitespace-pre-line break-words">{m.message}</p>
          {m.reply
            ? <div className="rounded-xl bg-secondary p-3 text-foreground"><p className="mb-1 font-semibold text-gold">Réponse d'Orakel</p><p className="whitespace-pre-line break-words">{m.reply}</p></div>
            : <p className="text-xs">Envoyé le {formatDay(m.created_at)}{!m.answered_at && ', en attente de réponse'}</p>}
        </article>
      ))}
      <p className="text-sm">Vous préférez l'e-mail ? <ContactLink /></p>
    </div>
  );
};

export default SupportForm;
