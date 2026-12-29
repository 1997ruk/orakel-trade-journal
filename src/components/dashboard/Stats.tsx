import { lazy, useMemo } from 'react';
import { Activity, AlertTriangle, Award, BarChart3, Flame, Frown, Shield, Target, TrendingUp, Zap } from 'lucide-react';
import ChartArea from '@/components/dashboard/ChartArea';
import StatCard from '@/components/StatCard';
import type { Trade, TradeStats } from '@/types/trade';
import { computeAdvancedStats } from '@/utils/advancedStats';
import { formatDay } from '@/utils/trades';

const DrawdownChart = lazy(() => import('@/components/AdvancedCharts').then(m => ({ default: m.DrawdownChart })));
const PerformanceBarChart = lazy(() => import('@/components/AdvancedCharts').then(m => ({ default: m.PerformanceBarChart })));
const GainVsPieChart = lazy(() => import('@/components/AdvancedCharts').then(m => ({ default: m.GainVsPieChart })));

const Stats = ({ trades, stats }: { trades: Trade[]; stats: TradeStats }) => {
  const advanced = useMemo(() => computeAdvancedStats(trades), [trades]);
  return (
    <div className="space-y-6">
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
      <StatCard title="Total Trades" value={stats.totalTrades} icon={<Activity className="w-5 h-5" />} />
      <StatCard title="Winrate" value={`${stats.winrate.toFixed(1)}%`} icon={<Target className="w-5 h-5" />} trend={stats.winrate >= 50 ? 'up' : 'down'} />
      <StatCard title="Profit Net" value={`${stats.profitNetR >= 0 ? '+' : ''}${stats.profitNetR.toFixed(1)}R`} icon={<Award className="w-5 h-5" />} trend={stats.profitNetR >= 0 ? 'up' : 'down'} />
      <StatCard title="Moyenne R" value={`${stats.moyenneR.toFixed(2)}R`} icon={<BarChart3 className="w-5 h-5" />} />
    </div>

    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
      <StatCard title="Meilleur Trade" value={`${advanced.bestTradeR > 0 ? '+' : ''}${advanced.bestTradeR}R`} icon={<Flame className="w-5 h-5" />} trend="up" subtitle={advanced.bestTradeDate !== '-' ? formatDay(advanced.bestTradeDate) : ''} />
      <StatCard title="Pire Trade" value={`${advanced.worstTradeR}R`} icon={<Frown className="w-5 h-5" />} trend="down" subtitle={advanced.worstTradeDate !== '-' ? formatDay(advanced.worstTradeDate) : ''} />
      <StatCard title="Gains Consécutifs" value={advanced.maxWinStreak} icon={<Zap className="w-5 h-5" />} trend="up" />
      <StatCard title="Pertes Consécutives" value={advanced.maxLossStreak} icon={<AlertTriangle className="w-5 h-5" />} trend="down" />
    </div>

    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
      <StatCard title="Discipline" value={`${stats.tauxDiscipline.toFixed(0)}%`} icon={<Shield className="w-5 h-5" />} trend={stats.tauxDiscipline >= 80 ? 'up' : 'down'} />
      <StatCard title="Score Risk Mgmt" value={`${advanced.riskScore}%`} icon={<Shield className="w-5 h-5" />} trend={advanced.riskScore >= 70 ? 'up' : 'down'} />
      <StatCard title="Risque Moyen" value={`${advanced.avgRiskPercent}%`} icon={<Target className="w-5 h-5" />} />
      <StatCard title="Drawdown Max" value={`-${advanced.maxDrawdownR}R`} icon={<TrendingUp className="w-5 h-5" />} trend="down" />
    </div>

    <div className="panel p-5">
      <h3 className="text-sm font-semibold text-muted-foreground mb-4">Courbe de Drawdown</h3>
      <ChartArea height={250}><DrawdownChart trades={trades} /></ChartArea>
    </div>

    <div className="grid md:grid-cols-2 gap-6">
      <div className="panel p-5">
        <h3 className="text-sm font-semibold text-muted-foreground mb-4">Gain vs Perte (R)</h3>
        <ChartArea height={200}><GainVsPieChart trades={trades} /></ChartArea>
        <div className="flex justify-center gap-6 mt-2">
          <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-profit" /><span className="text-xs text-muted-foreground">Gains (+{stats.profitTotalR.toFixed(1)}R)</span></div>
          <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-loss" /><span className="text-xs text-muted-foreground">Pertes (-{stats.perteTotaleR.toFixed(1)}R)</span></div>
        </div>
      </div>
      <div className="panel p-5">
        <h3 className="text-sm font-semibold text-muted-foreground mb-4">Performance par Setup</h3>
        <ChartArea height={250}><PerformanceBarChart data={advanced.performanceBySetup} title="Setup" /></ChartArea>
      </div>
    </div>

    <div className="grid md:grid-cols-2 gap-6">
      <div className="panel p-5">
        <h3 className="text-sm font-semibold text-muted-foreground mb-4">Performance par Actif</h3>
        <ChartArea height={250}><PerformanceBarChart data={advanced.performanceByActif} title="Actif" /></ChartArea>
      </div>
      <div className="panel p-5">
        <h3 className="text-sm font-semibold text-muted-foreground mb-4">Performance par Émotion</h3>
        <ChartArea height={250}><PerformanceBarChart data={advanced.performanceByEmotion} title="Émotion" /></ChartArea>
      </div>
    </div>

    <div className="grid md:grid-cols-2 gap-6">
      <div className="panel p-5">
        <h3 className="text-sm font-semibold text-muted-foreground mb-4">Performance par Jour</h3>
        <ChartArea height={250}><PerformanceBarChart data={advanced.performanceByDay} title="Jour" /></ChartArea>
      </div>
      <div className="panel p-5">
        <h3 className="text-sm font-semibold text-muted-foreground mb-4">Meilleur Setup / Actif</h3>
        <div className="space-y-4 pt-4">
          <div><p className="text-xs text-muted-foreground mb-1">Setup le plus rentable</p><p className="text-lg font-bold text-profit">{stats.setupPlusRentable}</p></div>
          <div><p className="text-xs text-muted-foreground mb-1">Setup le moins rentable</p><p className="text-lg font-bold text-loss">{stats.setupMoinsRentable}</p></div>
          <div><p className="text-xs text-muted-foreground mb-1">Actif le plus rentable</p><p className="text-lg font-bold text-gold">{stats.actifPlusRentable}</p></div>
        </div>
      </div>
    </div>
    </div>
  );
};

export default Stats;
