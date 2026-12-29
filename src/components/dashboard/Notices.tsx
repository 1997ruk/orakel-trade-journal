import { useEffect, useState } from 'react';
import { Megaphone, MessageSquareText, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { HELP_PATH } from '@/lib/site';
import { fetchAnnouncement, fetchMyMessages, type Announcement } from '@/services/community';

const KEY = 'orakel:announcement-hidden';

/** What the administrator has to say: an announcement for everyone, or an answer to this user. */
const Notices = () => {
  const { user, sessionReady } = useAuth();
  const userId = user?.id;
  const [announcement, setAnnouncement] = useState<Announcement | null>(null);
  const [answered, setAnswered] = useState(false);

  useEffect(() => {
    if (!userId || sessionReady === false) return;
    let active = true;
    // Not essential: without a network, nothing is shown
    fetchAnnouncement().then(a => { if (active && a?.id !== localStorage.getItem(KEY)) setAnnouncement(a); }, () => {});
    fetchMyMessages(userId).then(list => { if (active) setAnswered(list.some(m => m.reply && !m.seen)); }, () => {});
    return () => { active = false; };
  }, [userId, sessionReady]);

  const hide = () => {
    if (announcement) localStorage.setItem(KEY, announcement.id);
    setAnnouncement(null);
  };

  return (
    <>
      {answered && (
        <Link to={`${HELP_PATH}#ecrire`} className="panel flex items-center gap-3 !border-gold/40 p-4 font-medium">
          <MessageSquareText className="h-5 w-5 shrink-0 text-gold" /> Orakel a répondu à votre message
          <span className="ml-auto text-sm text-gold">Lire</span>
        </Link>
      )}
      {announcement && (
        <section aria-label="Annonce" className="panel flex gap-3 !border-gold/40 p-4">
          <Megaphone className="mt-0.5 h-5 w-5 shrink-0 text-gold" />
          <div className="min-w-0 flex-1">
            <p className="font-semibold">{announcement.title}</p>
            {announcement.body && <p className="mt-0.5 whitespace-pre-line text-sm text-muted-foreground">{announcement.body}</p>}
          </div>
          <button type="button" aria-label="Masquer l'annonce" onClick={hide} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:text-foreground"><X className="h-4 w-4" /></button>
        </section>
      )}
    </>
  );
};

export default Notices;
