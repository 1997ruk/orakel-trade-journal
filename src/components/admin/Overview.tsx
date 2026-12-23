import { Bar, BarChart, LabelList, ResponsiveContainer, Tooltip, XAxis } from 'recharts';
import { Clock, Hourglass, Users, Wallet } from 'lucide-react';
import StatCard from '@/components/StatCard';
import { Card, LoadState } from '@/components/admin/shared';
import { useAdminData } from '@/hooks/useAdminData';
import { fetchOverview, formatPrice } from '@/services/billing';
import { fr } from 'date-fns/locale';
import { format, parseISO } from 'date-fns';

/** The state of the business at a glance. */
const Overview = () => {
  const { data, failed, load } = useAdminData(fetchOverview);
  if (!data) return <LoadState failed={failed} onRetry={load} />;

  const money = (amount: number) => formatPrice(amount, data.currency);
  const months = data.months.map(m => ({
    ...m,
    short: format(parseISO(`${m.month}-01`), 'MMM', { locale: fr }),
    long: format(parseISO(`${m.month}-01`), 'MMMM yyyy', { locale: fr }),
  }));
  const current = months[months.length - 1];
  const received = months.some(m => m.amount > 0);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Abonnés actifs" value={data.active} subtitle={`sur ${data.accounts} compte${data.accounts > 1 ? 's' : ''}`} icon={<Users className="w-5 h-5" />} />
        <StatCard title="Expirent sous 7 jours" value={data.expiring} icon={<Hourglass className="w-5 h-5" />} />
        <StatCard title="Paiements à vérifier" value={data.pending} icon={<Clock className="w-5 h-5" />} />
        <StatCard title="Reçu ce mois" value={money(current.amount)} subtitle={`${current.payments} paiement${current.payments > 1 ? 's' : ''}`} icon={<Wallet className="w-5 h-5" />} />
      </div>

      <Card title="Argent reçu par mois">
        {!received ? (
          <p className="text-muted-foreground">Aucun paiement validé sur les six derniers mois.</p>
        ) : (
          <>
            <div role="img" aria-label={months.map(m => `${m.long} : ${money(m.amount)}`).join(', ')}>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={months} margin={{ top: 24, right: 8, left: 8, bottom: 0 }}>
                  <XAxis dataKey="short" stroke="hsl(var(--border))" tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }} tickLine={false} />
                  <Tooltip
                    cursor={{ fill: 'hsl(var(--muted))' }}
                    contentStyle={{ backgroundColor: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: 8 }}
                    labelStyle={{ color: 'hsl(var(--foreground))' }}
                    itemStyle={{ color: 'hsl(var(--foreground))' }}
                    labelFormatter={(_, rows) => rows?.[0]?.payload.long}
                    formatter={(amount: number, _name, row) => [`${money(amount)} (${row.payload.payments} paiement${row.payload.payments > 1 ? 's' : ''})`, 'Reçu']}
                  />
                  <Bar dataKey="amount" fill="hsl(var(--gold))" maxBarSize={24} radius={[4, 4, 0, 0]} isAnimationActive={false}>
                    <LabelList dataKey="amount" position="top" fill="hsl(var(--foreground))" fontSize={12} formatter={(v: number) => (v > 0 ? money(v).replace(/\s/g, '\u00a0') : '')} />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            <details className="text-sm">
              <summary className="cursor-pointer text-muted-foreground hover:text-foreground">Voir en tableau</summary>
              <table className="mt-3 w-full max-w-md">
                <thead><tr className="text-left text-muted-foreground"><th className="py-1 font-medium">Mois</th><th className="py-1 font-medium text-right">Paiements</th><th className="py-1 font-medium text-right">Reçu</th></tr></thead>
                <tbody>
                  {months.map(m => (
                    <tr key={m.month} className="border-t border-border tabular-nums">
                      <td className="py-1">{m.long}</td><td className="py-1 text-right">{m.payments}</td><td className="py-1 text-right">{money(m.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          </>
        )}
      </Card>
    </div>
  );
};

export default Overview;
