import { Bar, BarChart, LabelList, ResponsiveContainer, Tooltip, XAxis } from 'recharts';
import { fr } from 'date-fns/locale';
import { format, parseISO } from 'date-fns';

interface MonthChartProps {
  /** Oldest first. The months are written 2026-12. */
  data: { month: string; value: number; detail?: string }[];
  /** What the bars count, at the top of the table and in the bubble. */
  name: string;
  formatValue?: (value: number) => string;
  empty: string;
}

/** One bar per month, also readable as a table. */
const MonthChart = ({ data, name, formatValue = String, empty }: MonthChartProps) => {
  if (!data.some(m => m.value > 0)) return <p className="text-muted-foreground">{empty}</p>;
  const months = data.map(m => ({
    ...m,
    short: format(parseISO(`${m.month}-01`), 'MMM', { locale: fr }),
    long: format(parseISO(`${m.month}-01`), 'MMMM yyyy', { locale: fr }),
  }));

  return (
    <>
      <div role="img" aria-label={months.map(m => `${m.long} : ${formatValue(m.value)}`).join(', ')}>
        <ResponsiveContainer width="100%" height={200}>
          <BarChart data={months} margin={{ top: 24, right: 8, left: 8, bottom: 0 }}>
            <XAxis dataKey="short" stroke="hsl(var(--border))" tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }} tickLine={false} />
            <Tooltip
              cursor={{ fill: 'hsl(var(--muted))' }}
              contentStyle={{ backgroundColor: 'hsl(var(--popover))', border: '1px solid hsl(var(--border))', borderRadius: 12 }}
              labelStyle={{ color: 'hsl(var(--foreground))' }}
              itemStyle={{ color: 'hsl(var(--foreground))' }}
              labelFormatter={(_, rows) => rows?.[0]?.payload.long}
              formatter={(value: number, _name, row) => [`${formatValue(value)}${row.payload.detail ? ` (${row.payload.detail})` : ''}`, name]}
            />
            <Bar dataKey="value" fill="hsl(var(--gold))" maxBarSize={24} radius={[4, 4, 0, 0]} isAnimationActive={false}>
              <LabelList dataKey="value" position="top" fill="hsl(var(--foreground))" fontSize={12} formatter={(v: number) => (v > 0 ? formatValue(v).replace(/\s/g, '\u00a0') : '')} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <details className="text-sm">
        <summary className="cursor-pointer text-muted-foreground hover:text-foreground">Voir en tableau</summary>
        <table className="mt-3 w-full">
          <thead><tr className="text-left text-muted-foreground"><th className="py-1 font-medium">Mois</th><th className="py-1 text-right font-medium">{name}</th></tr></thead>
          <tbody>
            {months.map(m => (
              <tr key={m.month} className="border-t border-border tabular-nums">
                <td className="py-1">{m.long}</td><td className="py-1 text-right">{formatValue(m.value)}{m.detail && <span className="text-muted-foreground"> · {m.detail}</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </>
  );
};

export default MonthChart;
