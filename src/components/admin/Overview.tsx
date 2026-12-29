import { useEffect, useState } from 'react';
import { Activity, ArrowRight, CheckCircle2, CircleDashed, NotebookPen, TriangleAlert, UserPlus, Users, Wallet } from 'lucide-react';
import MonthChart from '@/components/admin/MonthChart';
import StatCard from '@/components/StatCard';
import { Card, LoadState } from '@/components/admin/shared';
import { useAdminData } from '@/hooks/useAdminData';
import { fetchOverview, fetchPaymentAccounts, formatPrice } from '@/services/billing';
import { fetchOnlineMode, type OnlineMode } from '@/services/onlinePayment';

const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? 's' : ''}`;
const fetchAll = async () => {
  const [overview, accounts] = await Promise.all([fetchOverview(), fetchPaymentAccounts()]);
  return { ...overview, numbers: accounts.filter(a => a.active).length };
};

export type AdminTab = 'overview' | 'subscribers' | 'payments' | 'messages' | 'marketing' | 'settings';

/** What needs the administrator, then the state of the business at a glance. */
const Overview = ({ onOpen }: { onOpen: (tab: AdminTab) => void }) => {
  const { data, failed, load } = useAdminData(fetchAll);
  const [online, setOnline] = useState<OnlineMode | null>(null);
  useEffect(() => { void fetchOnlineMode().then(setOnline); }, []);
  if (!data) return <LoadState failed={failed} onRetry={load} />;

  const money = (amount: number) => formatPrice(amount, data.currency);
  const current = data.months[data.months.length - 1];
  const messages = data.messages ?? 0;
  const todo: [number, string, AdminTab][] = [
    [data.pending, `${plural(data.pending, 'paiement')} à vérifier`, 'payments'],
    [messages, `${plural(messages, 'message')} sans réponse`, 'messages'],
    [data.expiring, `${plural(data.expiring, 'abonnement')} à relancer, fin sous 7 jours`, 'subscribers'],
  ];
  const waiting = todo.filter(([count]) => count > 0);
  const share = data.accounts ? Math.round((data.active / data.accounts) * 100) : 0;

  return (
    <div className="space-y-5">
      <Card title="À faire">
        {waiting.length === 0 ? <p className="flex items-center gap-2 text-muted-foreground"><CheckCircle2 className="h-5 w-5 text-profit" /> Rien n'attend votre réponse.</p> : (
          <ul className="space-y-2">
            {waiting.map(([, label, tab]) => (
              <li key={tab}>
                <button type="button" onClick={() => onOpen(tab)} className="flex w-full items-center justify-between gap-3 rounded-xl bg-secondary px-4 py-3 text-left font-medium hover:text-gold">
                  {label} <ArrowRight className="h-4 w-4 shrink-0 text-gold" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard title="Abonnés actifs" value={data.active} subtitle={`${share} % des ${plural(data.accounts, 'compte')}`} icon={<Users />} />
        <StatCard title="Reçu ce mois" value={money(current.amount)} subtitle={plural(current.payments, 'paiement')} icon={<Wallet />} />
        {data.users !== undefined && <StatCard title="Actifs sur 7 jours" value={data.users} subtitle={`${plural(data.trades_week ?? 0, 'trade')} noté${(data.trades_week ?? 0) > 1 ? 's' : ''}`} icon={<Activity />} />}
        {data.joined !== undefined && <StatCard title="Nouveaux sur 30 jours" value={data.joined} subtitle={data.unconfirmed ? `${data.unconfirmed} sans e-mail confirmé` : undefined} icon={<UserPlus />} />}
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="Argent reçu par mois">
          <MonthChart name="Reçu" formatValue={money} empty="Aucun paiement validé sur les six derniers mois." data={data.months.map(m => ({ month: m.month, value: m.amount, detail: plural(m.payments, 'paiement') }))} />
        </Card>
        {current.accounts !== undefined && (
          <Card title="Nouveaux comptes par mois">
            <MonthChart name="Comptes" empty="Aucun compte créé sur les six derniers mois." data={data.months.map(m => ({ month: m.month, value: m.accounts ?? 0 }))} />
          </Card>
        )}
      </div>

      <Card title="État des services">
        <ul className="divide-y divide-border">
          <Service state="ok" name="Base de données" text="Elle répond." />
          <Service
            state={data.numbers ? 'ok' : 'off'} name="Mobile Money, vérifié à la main"
            text={data.numbers ? `${plural(data.numbers, 'numéro')} actif${data.numbers > 1 ? 's' : ''}.` : 'Aucun numéro actif : les outils Premium sont ouverts à tous.'}
          />
          <Service
            state={online === 'live' ? 'ok' : online === 'test' ? 'warning' : 'off'} name="Paiement en ligne"
            text={{ live: 'Ouvert à vos clients.', test: 'En essai : vous seul le voyez.', off: 'Pas encore branché.' }[online ?? 'off']}
          />
          {data.trades !== undefined && <li className="flex items-center gap-3 py-3"><NotebookPen className="h-5 w-5 shrink-0 text-muted-foreground" /><p>{plural(data.trades, 'trade')} <span className="text-muted-foreground">dans tous les journaux. Leur contenu ne vous est pas montré.</span></p></li>}
        </ul>
      </Card>
    </div>
  );
};

const ICONS = {
  ok: <CheckCircle2 className="h-5 w-5 shrink-0 text-profit" />,
  warning: <TriangleAlert className="h-5 w-5 shrink-0 text-gold" />,
  off: <CircleDashed className="h-5 w-5 shrink-0 text-muted-foreground" />,
};
const Service = ({ state, name, text }: { state: keyof typeof ICONS; name: string; text: string }) => (
  <li className="flex items-center gap-3 py-3">{ICONS[state]}<p>{name} <span className="text-muted-foreground">· {text}</span></p></li>
);

export default Overview;
