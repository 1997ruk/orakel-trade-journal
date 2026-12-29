import { useState } from 'react';
import { Inbox } from 'lucide-react';
import { formatMoment, LoadState } from '@/components/admin/shared';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { useAdminData } from '@/hooks/useAdminData';
import { answerMessage, listMessages } from '@/services/community';

type Message = Awaited<ReturnType<typeof listMessages>>[number];

/** Questions sent from the help page. The answer appears in the user's app. */
const Messages = ({ onChange }: { onChange: () => void }) => {
  const { data: messages, failed, load, run } = useAdminData(listMessages, onChange);
  if (!messages) return <LoadState failed={failed} onRetry={load} />;
  if (messages.length === 0) return (
    <div className="panel py-16 text-center">
      <Inbox className="mx-auto mb-3 h-10 w-10 text-gold/70" />
      <p className="text-muted-foreground">Les questions envoyées depuis la page Aide arriveront ici.</p>
    </div>
  );
  return (
    <ul className="space-y-3">
      {messages.map(m => <Item key={m.id} message={m} onAnswer={reply => run(() => answerMessage(m.id, reply), reply ? 'Réponse envoyée' : 'Message classé')} />)}
    </ul>
  );
};

const Item = ({ message: m, onAnswer }: { message: Message; onAnswer: (reply?: string) => Promise<void> }) => {
  const [reply, setReply] = useState('');
  const [sending, setSending] = useState(false);
  const send = async (text?: string) => { setSending(true); await onAnswer(text); setSending(false); };

  return (
    <li className={`panel space-y-3 p-5 ${m.answered_at ? '' : '!border-gold/40'}`}>
      <p className="flex flex-wrap justify-between gap-x-3 text-sm text-muted-foreground"><span className="break-all font-medium text-foreground">{m.email}</span>{formatMoment(m.created_at)}</p>
      <p className="whitespace-pre-line break-words">{m.message}</p>
      {m.answered_at ? (
        <p className="whitespace-pre-line break-words rounded-xl bg-secondary p-3 text-sm text-muted-foreground">{m.reply ?? 'Classé sans réponse.'}</p>
      ) : (
        <form onSubmit={e => { e.preventDefault(); void send(reply.trim()); }} className="space-y-3">
          <Textarea aria-label={`Réponse à ${m.email}`} value={reply} onChange={e => setReply(e.target.value)} maxLength={2000} required placeholder="Votre réponse" className="border-border bg-secondary" />
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={sending || !reply.trim()} className="gradient-gold rounded-full font-semibold text-primary-foreground">Répondre</Button>
            <Button type="button" variant="outline" disabled={sending} onClick={() => send()} className="rounded-full border-border">Classer sans répondre</Button>
          </div>
        </form>
      )}
    </li>
  );
};

export default Messages;
