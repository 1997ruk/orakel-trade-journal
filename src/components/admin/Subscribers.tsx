import { useState } from 'react';
import { Search } from 'lucide-react';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import NumberInput from '@/components/NumberInput';
import { LoadState } from '@/components/admin/shared';
import { useAdminData } from '@/hooks/useAdminData';
import {
  endSubscription, extendSubscription, formatPrice, listSubscribers, subscriberState,
  type Access, type Subscriber, type SubscriberState,
} from '@/services/billing';
import { formatDay } from '@/utils/trades';

const STATES: Record<SubscriberState, { label: string; className: string }> = {
  admin: { label: 'Administrateur', className: 'text-gold' },
  active: { label: 'Actif', className: 'text-profit' },
  expiring: { label: 'Expire bientôt', className: 'text-gold' },
  expired: { label: 'Expiré', className: 'text-loss-light' },
  none: { label: 'Sans abonnement', className: 'text-muted-foreground' },
};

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
  const [change, setChange] = useState<{ subscriber: Subscriber; extend: boolean } | null>(null);
  const [days, setDays] = useState(access.days);

  if (!subscribers) return <LoadState failed={failed} onRetry={load} />;

  const shown = subscribers.filter(s => matches(subscriberState(s), filter) && s.email.toLowerCase().includes(search.trim().toLowerCase()));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input type="search" aria-label="Chercher un compte par e-mail" placeholder="Chercher un e-mail" value={search} onChange={e => setSearch(e.target.value)} className="pl-10 bg-secondary border-border" />
        </div>
        <div role="group" aria-label="État de l'abonnement" className="flex flex-wrap gap-2">
          {(Object.keys(FILTERS) as Filter[]).map(f => (
            <Button
              key={f} size="sm" aria-pressed={filter === f} variant={filter === f ? 'default' : 'outline'} onClick={() => setFilter(f)}
              className={filter === f ? 'gradient-gold text-primary-foreground' : 'border-border text-muted-foreground hover:text-foreground'}
            >
              {FILTERS[f]}
            </Button>
          ))}
        </div>
      </div>

      {shown.length === 0 && <p className="py-12 text-center text-muted-foreground">Aucun compte ne correspond.</p>}
      <ul className="space-y-3">
        {shown.map(s => {
          const state = subscriberState(s);
          return (
            <li key={s.user_id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card p-4">
              <div className="min-w-0 text-sm">
                <p className="font-semibold break-all">{s.email}</p>
                <p className="text-muted-foreground">
                  <span className={STATES[state].className}>{STATES[state].label}</span>
                  {s.expires_at && !s.is_admin && ` · ${state === 'expired' ? 'terminé le' : "jusqu'au"} ${formatDay(s.expires_at)}`}
                  {s.payments > 0 && ` · ${s.payments} paiement${s.payments > 1 ? 's' : ''}, ${formatPrice(s.total, access.currency)}`}
                  {` · inscrit le ${formatDay(s.joined_at)}`}
                </p>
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
