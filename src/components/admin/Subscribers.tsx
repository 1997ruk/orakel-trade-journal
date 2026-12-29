import { useState } from 'react';
import { FileDown, Search } from 'lucide-react';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import NumberInput from '@/components/NumberInput';
import { LoadState } from '@/components/admin/shared';
import { useAdminData } from '@/hooks/useAdminData';
import {
  endSubscription, extendSubscription, formatPrice, listSubscribers, subscriberState,
  type Access, type Subscriber, type SubscriberState,
} from '@/services/billing';
import { toCsv } from '@/utils/csv';
import { saveText } from '@/utils/saveFile';
import { formatDay, todayISO } from '@/utils/trades';

const STATES: Record<SubscriberState, { label: string; className: string }> = {
  admin: { label: 'Administrateur', className: 'text-gold' },
  active: { label: 'Actif', className: 'text-profit' },
  expiring: { label: 'Expire bientôt', className: 'text-gold' },
  expired: { label: 'Expiré', className: 'text-loss-light' },
  none: { label: 'Sans abonnement', className: 'text-muted-foreground' },
};

type Sort = 'joined' | 'seen' | 'trades' | 'total';
const SORTS: Record<Sort, string> = { joined: 'Derniers inscrits', seen: 'Derniers actifs', trades: 'Le plus de trades', total: 'Le plus payé' };
const sortValue: Record<Sort, (s: Subscriber) => number> = {
  joined: s => Date.parse(s.joined_at),
  seen: s => (s.last_seen_at ? Date.parse(s.last_seen_at) : 0),
  trades: s => s.trades ?? 0,
  total: s => s.total,
};

/** The accounts shown, for a spreadsheet. */
const subscribersToCsv = (list: Subscriber[]) => toCsv(
  ['E-mail', 'État', 'Inscrit le', 'Accès jusqu\'au', 'Dernière activité', 'Trades', 'Paiements', 'Total payé', 'E-mail confirmé'],
  list.map(s => [
    s.email, STATES[subscriberState(s)].label, formatDay(s.joined_at), s.expires_at && formatDay(s.expires_at),
    s.last_seen_at && formatDay(s.last_seen_at), s.trades, s.payments, s.total, s.confirmed === false ? 'Non' : 'Oui',
  ]),
);

type Filter = 'all' | 'active' | 'expiring' | 'expired' | 'none';
const FILTERS: Record<Filter, string> = {
  all: 'Tous', active: 'Actifs', expiring: 'Expirent bientôt', expired: 'Expirés', none: 'Sans abonnement',
};

const matches = (state: SubscriberState, filter: Filter) =>
  filter === 'all' || state === filter || (filter === 'active' && state === 'expiring');

/** Every account and its access, which can be extended or ended by hand. */
const Subscribers = ({ access }: { access: Access }) => {
  const { data: subscribers, failed, load, run } = useAdminData(listSubscribers);
  const [filter, setFilter] = useState<Filter>('all');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<Sort>('joined');
  const [change, setChange] = useState<{ subscriber: Subscriber; extend: boolean } | null>(null);
  const [days, setDays] = useState(access.days);

  if (!subscribers) return <LoadState failed={failed} onRetry={load} />;

  const shown = subscribers.filter(s => matches(subscriberState(s), filter) && s.email.toLowerCase().includes(search.trim().toLowerCase()))
    .sort((a, b) => sortValue[sort](b) - sortValue[sort](a));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input type="search" aria-label="Chercher un compte par e-mail" placeholder="Chercher un e-mail" value={search} onChange={e => setSearch(e.target.value)} className="h-10 rounded-full border-border bg-card pl-10" />
        </div>
        <div role="group" aria-label="État de l'abonnement" className="flex flex-wrap gap-2">
          {(Object.keys(FILTERS) as Filter[]).map(f => (
            <Button
              key={f} size="sm" aria-pressed={filter === f} variant={filter === f ? 'default' : 'outline'} onClick={() => setFilter(f)}
              className={filter === f ? 'rounded-full bg-secondary text-gold hover:bg-secondary' : 'rounded-full border-border text-muted-foreground hover:text-foreground'}
            >
              {FILTERS[f]}
            </Button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Select value={sort} onValueChange={v => setSort(v as Sort)}>
          <SelectTrigger aria-label="Trier les comptes" className="h-10 w-auto gap-2 rounded-full border-border bg-transparent px-4"><SelectValue /></SelectTrigger>
          <SelectContent>{(Object.keys(SORTS) as Sort[]).map(s => <SelectItem key={s} value={s}>{SORTS[s]}</SelectItem>)}</SelectContent>
        </Select>
        <div className="flex items-center gap-3 text-sm text-muted-foreground">
          {shown.length} compte{shown.length > 1 ? 's' : ''}
          <Button variant="outline" disabled={shown.length === 0} onClick={() => void saveText(subscribersToCsv(shown), `orakel-utilisateurs-${todayISO()}.csv`)} className="gap-2 rounded-full border-border text-foreground"><FileDown className="h-4 w-4 text-gold" /> Excel</Button>
        </div>
      </div>

      {shown.length === 0 && <p className="py-12 text-center text-muted-foreground">Aucun compte ne correspond.</p>}
      <ul className="space-y-3">
        {shown.map(s => {
          const state = subscriberState(s);
          return (
            <li key={s.user_id} className="flex flex-wrap items-center justify-between gap-3 panel p-4">
              <div className="min-w-0 text-sm">
                <p className="font-semibold break-all">{s.email}</p>
                <p className="text-muted-foreground">
                  <span className={STATES[state].className}>{STATES[state].label}</span>
                  {s.expires_at && !s.is_admin && ` · ${state === 'expired' ? 'terminé le' : "jusqu'au"} ${formatDay(s.expires_at)}`}
                  {s.payments > 0 && ` · ${s.payments} paiement${s.payments > 1 ? 's' : ''}, ${formatPrice(s.total, access.currency)}`}
                  {` · inscrit le ${formatDay(s.joined_at)}`}
                </p>
                {s.trades !== undefined && (
                  <p className="text-muted-foreground">
                    {s.trades} trade{s.trades > 1 ? 's' : ''} · {s.last_seen_at ? `vu le ${formatDay(s.last_seen_at)}` : 'jamais connecté'}
                    {!s.confirmed && <span className="text-loss-light"> · e-mail non confirmé</span>}
                  </p>
                )}
              </div>
              {!s.is_admin && (
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" className="border-border" onClick={() => { setDays(access.days); setChange({ subscriber: s, extend: true }); }}>Ajouter des jours</Button>
                  {(state === 'active' || state === 'expiring') && (
                    <Button size="sm" variant="outline" className="border-border text-loss-light hover:text-loss-light" onClick={() => setChange({ subscriber: s, extend: false })}>Couper l'accès</Button>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>

      <AlertDialog open={change !== null} onOpenChange={open => { if (!open) setChange(null); }}>
        {change && (
          <AlertDialogContent className="bg-card border-border">
            <AlertDialogHeader>
              <AlertDialogTitle>{change.extend ? 'Ajouter des jours d\'accès' : 'Couper l\'accès maintenant ?'}</AlertDialogTitle>
              <AlertDialogDescription>
                {change.extend
                  ? `${change.subscriber.email} aura accès aux outils Premium sans paiement supplémentaire. Les jours s'ajoutent au temps restant.`
                  : `${change.subscriber.email} perdra le temps restant et devra payer à nouveau. Ses trades ne sont pas touchés.`}
              </AlertDialogDescription>
            </AlertDialogHeader>
            {change.extend && (
              <div>
                <Label htmlFor="extend-days">Nombre de jours</Label>
                <NumberInput id="extend-days" min={1} max={3660} step={1} value={days} onValueChange={setDays} className="bg-secondary border-border" />
              </div>
            )}
            <AlertDialogFooter>
              <AlertDialogCancel className="border-border">Annuler</AlertDialogCancel>
              <AlertDialogAction
                disabled={change.extend && !(Number.isInteger(days) && days >= 1 && days <= 3660)}
                className={change.extend ? undefined : 'bg-destructive text-destructive-foreground hover:bg-destructive/90'}
                onClick={() => run(
                  () => (change.extend ? extendSubscription(change.subscriber.user_id, days) : endSubscription(change.subscriber.user_id)),
                  change.extend ? `${days} jour${days > 1 ? 's' : ''} ajouté${days > 1 ? 's' : ''}` : 'Accès coupé',
                )}
              >
                {change.extend ? 'Ajouter' : "Couper l'accès"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        )}
      </AlertDialog>
    </div>
  );
};

export default Subscribers;
