import { Card, formatMoment, LoadState } from '@/components/admin/shared';
import { useAdminData } from '@/hooks/useAdminData';
import { listAdminLog } from '@/services/community';

const ACTIONS: Record<string, string> = {
  price: 'Tarif changé', number: 'Numéro de paiement', approve: 'Paiement validé', reject: 'Paiement refusé',
  extend: 'Jours offerts', end: 'Accès coupé',
};

/** What was changed from this account. The database writes it, and nobody can erase it from the app. */
const Log = () => {
  const { data, failed, load } = useAdminData(listAdminLog);
  return (
    <Card title="Historique des changements">
      <p className="text-sm text-muted-foreground">Un changement que vous n'avez pas fait ? Changez votre mot de passe tout de suite, puis vérifiez vos numéros.</p>
      {!data ? <LoadState failed={failed} onRetry={load} /> : data.length === 0 ? <p className="text-muted-foreground">Aucun changement pour le moment.</p> : (
        <ul className="divide-y divide-border">
          {data.map(l => (
            <li key={l.id} className="flex flex-wrap justify-between gap-x-4 py-3 text-sm">
              <span className="min-w-0 break-words"><strong className="font-medium">{ACTIONS[l.action] ?? l.action}</strong> <span className="text-muted-foreground">· {l.detail}</span></span>
              <time dateTime={l.created_at} className="tabular-nums text-muted-foreground">{formatMoment(l.created_at)}</time>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
};

export default Log;
