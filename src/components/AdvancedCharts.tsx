import { useMemo } from 'react';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid,
  AreaChart, Area, Cell, PieChart, Pie,
} from 'recharts';
import { Trade } from '@/types/trade';
import { signedR } from '@/utils/trades';
import { computeAdvancedStats } from '@/utils/advancedStats';

const TOOLTIP_STYLE = {
  backgroundColor: 'hsl(var(--popover))',
  border: '1px solid hsl(var(--border))',
  borderRadius: '8px',
  color: 'hsl(var(--foreground))',
};

interface Props {
  trades: Trade[];
}

export function DrawdownChart({ trades }: Props) {
  const { drawdownCurve } = useMemo(() => computeAdvancedStats(trades), [trades]);
  if (drawdownCurve.length === 0) return <Empty />;
  return (
    <ResponsiveContainer width="100%" height={250}>
      <AreaChart data={drawdownCurve} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id="ddGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="hsl(var(--loss-mark))" stopOpacity={0.3} />
            <stop offset="100%" stopColor="hsl(var(--loss-mark))" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} stroke="hsl(var(--border))" />
        <XAxis dataKey="trade" tickLine={false} tick={{ fill: 'hsl(var(--muted-foreground))' }} stroke="hsl(var(--border))" fontSize={12} />
        <YAxis tick={{ fill: 'hsl(var(--muted-foreground))' }} stroke="none" fontSize={12} tickFormatter={v => `${v}R`} />
        <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(v: number) => [`${v}R`, 'Drawdown']} />
        <Area type="monotone" dataKey="drawdown" stroke="hsl(var(--loss-mark))" strokeWidth={2} fill="url(#ddGrad)" isAnimationActive={false} />
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function PerformanceBarChart({ data, title }: { data: { name: string; totalR: number; count: number; winrate: number }[]; title: string }) {
  if (data.length === 0) return <Empty />;
  return (
    <ResponsiveContainer width="100%" height={250}>
      <BarChart data={data} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke="hsl(var(--border))" />
        <XAxis dataKey="name" tickLine={false} tick={{ fill: 'hsl(var(--muted-foreground))' }} stroke="hsl(var(--border))" fontSize={11} interval={0} angle={-20} textAnchor="end" height={50} />
        <YAxis tick={{ fill: 'hsl(var(--muted-foreground))' }} stroke="none" fontSize={12} tickFormatter={v => `${v}R`} />
        <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(v: number, name: string) => [`${v}R`, name === 'totalR' ? 'Performance' : name]} />
        <Bar dataKey="totalR" radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false}>
          {data.map((entry, i) => (
            <Cell key={i} fill={entry.totalR >= 0 ? 'hsl(var(--gain))' : 'hsl(var(--loss-mark))'} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

export function GainVsPieChart({ trades }: Props) {
  const data = useMemo(() => {
    const gains = trades.filter(t => t.resultat === 'Gain');
    const losses = trades.filter(t => t.resultat === 'Perte');
    const totalGainR = gains.reduce((s, t) => s + signedR(t), 0);
    const totalLossR = losses.reduce((s, t) => s - signedR(t), 0);
    if (totalGainR === 0 && totalLossR === 0) return [];
    return [
      { name: 'Gains', value: Number(totalGainR.toFixed(2)), 'aria-label': `Gains : ${totalGainR.toFixed(1)}R` },
      { name: 'Pertes', value: Number(totalLossR.toFixed(2)), 'aria-label': `Pertes : ${totalLossR.toFixed(1)}R` },
    ];
  }, [trades]);

  if (data.length === 0) return <Empty />;

  return (
    <ResponsiveContainer width="100%" height={200}>
      <PieChart>
        <Pie data={data} cx="50%" cy="50%" innerRadius={50} outerRadius={75} dataKey="value" stroke="hsl(var(--card))" strokeWidth={2} isAnimationActive={false}>
          <Cell fill="hsl(var(--gain))" />
          <Cell fill="hsl(var(--loss-mark))" />
        </Pie>
        <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(v: number) => [`${v}R`]} />
      </PieChart>
    </ResponsiveContainer>
  );
}

function Empty() {
  return <div className="flex items-center justify-center h-[200px] text-muted-foreground">Aucune donnée</div>;
}
