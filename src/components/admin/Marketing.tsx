import { useState } from 'react';
import { Copy } from 'lucide-react';
import NumberInput from '@/components/NumberInput';
import { Card, formatMoment, LoadState } from '@/components/admin/shared';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { useAdminData } from '@/hooks/useAdminData';
import { useToast } from '@/hooks/use-toast';
import {
  activatePromoCode, createPromoCode, deleteAnnouncement, listAnnouncements, listPromoCodes, publishAnnouncement, showAnnouncement,
  type PromoCode,
} from '@/services/community';
import { formatDay, todayISO } from '@/utils/trades';

/** Speaking to every user, and giving free days. */
const Marketing = () => <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2"><Announcements /><PromoCodes /></div>;

const FIELD = 'border-border bg-secondary';
const SUBMIT = 'gradient-gold rounded-full font-semibold text-primary-foreground';

const Announcements = () => {
  const { data, failed, load, run } = useAdminData(listAnnouncements);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const visible = data?.find(a => a.active)?.id; // the latest active one is the one users see

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void run(async () => { await publishAnnouncement(title.trim(), body.trim()); setTitle(''); setBody(''); }, 'Annonce publiée');
  };

  return (
    <Card title="Annonce dans l'application">
      {!data ? <LoadState failed={failed} onRetry={load} /> : (
        <>
          <p className="text-sm text-muted-foreground">Elle s'affiche en haut du journal de tous vos utilisateurs, jusqu'à ce qu'ils la ferment. N'y parlez pas de paiement par Mobile Money : l'application Android l'affiche aussi, et Google Play l'interdit.</p>
          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="space-y-1.5"><Label htmlFor="ann-title">Titre</Label><Input id="ann-title" value={title} onChange={e => setTitle(e.target.value)} minLength={3} maxLength={80} required className={FIELD} /></div>
            <div className="space-y-1.5"><Label htmlFor="ann-body">Texte</Label><Textarea id="ann-body" value={body} onChange={e => setBody(e.target.value)} maxLength={500} className={FIELD} /></div>
            <Button type="submit" className={SUBMIT}>Publier</Button>
          </form>
          <ul className="divide-y divide-border">
            {data.map(a => (
              <li key={a.id} className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1 py-3">
                <div className="min-w-0">
                  <p className="break-words font-medium">{a.title}</p>
                  <p className="text-sm text-muted-foreground">{formatMoment(a.created_at)}{a.id === visible && <span className="text-profit"> · affichée</span>}</p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <Button size="sm" variant="ghost" onClick={() => run(() => showAnnouncement(a.id, !a.active), a.active ? 'Annonce retirée' : 'Annonce remise')}>{a.active ? 'Retirer' : 'Remettre'}</Button>
                  <Button size="sm" variant="ghost" className="text-loss-light hover:text-loss-light" onClick={() => run(() => deleteAnnouncement(a.id), 'Annonce supprimée')}>Supprimer</Button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </Card>
  );
};

/** Letters that are not mistaken for one another when they are read aloud or copied by hand. */
const randomCode = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), n => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[n % 31]).join('');

const codeState = (c: PromoCode) => {
  if (!c.active) return 'arrêté';
  if (c.expires_at && c.expires_at < todayISO()) return 'expiré';
  return c.uses >= c.max_uses ? 'épuisé' : 'actif';
};

const PromoCodes = () => {
  const { data, failed, load, run } = useAdminData(listPromoCodes);
  const { toast } = useToast();
  const [code, setCode] = useState(randomCode);
  const [days, setDays] = useState(7);
  const [maxUses, setMaxUses] = useState(10);
  const [expires, setExpires] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void run(async () => { await createPromoCode({ code, days, max_uses: maxUses, expires_at: expires || null }); setCode(randomCode()); }, `Code ${code} créé`);
  };
  const copy = (value: string) => navigator.clipboard.writeText(value).then(
    () => toast({ title: 'Code copié' }), () => toast({ title: 'La copie a échoué', variant: 'destructive' }),
  );

  return (
    <Card title="Codes promo">
      {!data ? <LoadState failed={failed} onRetry={load} /> : (
        <>
          <p className="text-sm text-muted-foreground">Un code offre des jours Premium. Chaque personne peut l'utiliser une fois, sur le site, dans la fenêtre de paiement.</p>
          <form onSubmit={handleSubmit} className="grid grid-cols-2 gap-3">
            <div className="col-span-2 space-y-1.5">
              <Label htmlFor="promo-code">Code</Label>
              <Input id="promo-code" value={code} onChange={e => setCode(e.target.value.toUpperCase())} pattern="[A-Z0-9]{4,20}" title="De 4 à 20 lettres ou chiffres, sans espace" autoComplete="off" required className={`${FIELD} font-mono`} />
            </div>
            <div className="space-y-1.5"><Label htmlFor="promo-days">Jours offerts</Label><NumberInput id="promo-days" min={1} max={366} step={1} value={days} onValueChange={setDays} className={FIELD} /></div>
            <div className="space-y-1.5"><Label htmlFor="promo-uses">Nombre de personnes</Label><NumberInput id="promo-uses" min={1} max={10000} step={1} value={maxUses} onValueChange={setMaxUses} className={FIELD} /></div>
            <div className="col-span-2 space-y-1.5"><Label htmlFor="promo-expires">Valable jusqu'au (facultatif)</Label><Input id="promo-expires" type="date" min={todayISO()} value={expires} onChange={e => setExpires(e.target.value)} className={FIELD} /></div>
            <Button type="submit" className={`${SUBMIT} col-span-2 justify-self-start`}>Créer le code</Button>
          </form>
          <ul className="divide-y divide-border">
            {data.map(c => (
              <li key={c.code} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <button type="button" onClick={() => copy(c.code)} aria-label={`Copier le code ${c.code}`} className="flex items-center gap-2 break-all text-left font-mono font-semibold hover:text-gold">{c.code} <Copy className="h-3.5 w-3.5 shrink-0" /></button>
                  <p className="text-sm text-muted-foreground">{c.days} jour{c.days > 1 ? 's' : ''} · utilisé {c.uses} fois sur {c.max_uses}{c.expires_at && ` · jusqu'au ${formatDay(c.expires_at)}`} · {codeState(c)}</p>
                </div>
                <Switch aria-label={`Code ${c.code} utilisable`} checked={c.active} onCheckedChange={active => run(() => activatePromoCode(c.code, active), active ? 'Code remis en service' : 'Code arrêté')} />
              </li>
            ))}
          </ul>
        </>
      )}
    </Card>
  );
};

export default Marketing;
