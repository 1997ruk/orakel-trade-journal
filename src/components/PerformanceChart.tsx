import { useMemo } from 'react';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { Trade } from '@/types/trade';
import { formatDay, signedR, sortOldestFirst } from '@/utils/trades';

interface PerformanceChartProps {
  trades: Trade[];
}

const PerformanceChart = ({ trades }: PerformanceChartProps) => {
  const data = useMemo(() => {
    if (trades.length === 0) return [];
    let cumulative = 0;
    return sortOldestFirst(trades).map((t, i) => {
      cumulative += signedR(t);
      return {
        trade: i + 1,
        r: Number(cumulative.toFixed(2)),
        date: formatDay(t.date, 'dd/MM'),
      };
    });
  }, [trades]);

  if (data.length === 0) {
    return (
      <div className="flex items-center justify-center h-[240px] text-muted-foreground">
        Aucun trade enregistré
      </div>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={240}>
      <AreaChart data={data} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id="goldGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="hsl(var(--gold))" stopOpacity={0.3} />
            <stop offset="100%" stopColor="hsl(var(--gold))" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} stroke="hsl(var(--border))" />
        <XAxis dataKey="date" stroke="hsl(var(--border))" tick={{ fill: 'hsl(var(--muted-foreground))' }} tickLine={false} minTickGap={24} fontSize={12} />
        <YAxis stroke="none" tick={{ fill: 'hsl(var(--muted-foreground))' }} width={44} fontSize={12} tickFormatter={(v) => `${v}R`} />
        <Tooltip
          contentStyle={{
            backgroundColor: 'hsl(var(--popover))',
            border: '1px solid hsl(var(--border))',
            borderRadius: '8px',
            color: 'hsl(var(--foreground))',
          }}
          formatter={(value: number) => [`${value}R`, 'Performance']}
        />
        <Area
          type="monotone"
          dataKey="r"
          stroke="hsl(var(--gold))"
          strokeWidth={2}
          fill="url(#goldGradient)"
          isAnimationActive={false}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
};

export default PerformanceChart;
