import { lazy, useMemo, useState } from 'react';
import { ArrowRight, Calculator, CalendarDays, Lightbulb, TriangleAlert } from 'lucide-react';
import ChartArea from '@/components/dashboard/ChartArea';
import DailyReminder from '@/components/DailyReminder';
import Notices from '@/components/dashboard/Notices';
import EyeGauge from '@/components/EyeGauge';
import TradeCalendar from '@/components/TradeCalendar';
import TradeRow from '@/components/TradeRow';
import WeeklyGoalsPanel from '@/components/WeeklyGoals';
import Welcome from '@/components/Welcome';
import { cn } from '@/lib/utils';
import type { Trade } from '@/types/trade';
import { computeStats, filterByPeriod, type Period } from '@/utils/computeStats';
import { computeInsights } from '@/utils/insights';
import { formatR, sortNewestFirst } from '@/utils/trades';

const PerformanceChart = lazy(() => import('@/components/PerformanceChart'));

const PERIODS: Record<Period, string> = { week: 'Semaine', month: 'Mois', quarter: 'Trimestre', all: 'Tout' };
const IN_WORDS: Record<Period, string> = { week: 'cette semaine', month: 'ce mois', quarter: 'ce trimestre', all: 'depuis le début' };

interface HomeProps {
  trades: Trade[];
  onAddTrade: () => void;
  onEdit: (trade: Trade) => void;
  onDelete: (trade: Trade) => void;
  onCalculate: () => void;
  onSeeJournal: () => void;
}

/** Where the trader stands, what to correct, and the last trades. */
const Home = ({ trades, onAddTrade, onEdit, onDelete, onCalculate, onSeeJournal }: HomeProps) => {
  const [period, setPeriod] = useState<Period>('all');
  const shown = useMemo(() => filterByPeriod(trades, period), [trades, period]);
  const stats = useMemo(() => computeStats(shown), [shown]);
  const insights = useMemo(() => computeInsights(trades), [trades]);
  const inPlan = shown.filter(t => t.tradeRespecte).length;
  const hour = new Date().getHours();

  const shortcuts = (
    <div className="grid gap-3 sm:grid-cols-2">
      <Shortcut icon={<Calculator className="h-5 w-5" />} title="Taille de position" text="Calculez vos lots avant d'entrer" onClick={onCalculate} />
      <Shortcut icon={<CalendarDays className="h-5 w-5" />} title="Calendrier économique" text="Les annonces, sur Investing.com" href="https://fr.investing.com/economic-calendar/" />
    </div>
  );

  // Empty charts say nothing to someone who has just arrived
  if (trades.length === 0) return (
    <div className="space-y-5">
      <Notices />
      <Welcome onAddTrade={onAddTrade} />
      {shortcuts}
      <WeeklyGoalsPanel trades={trades} />
    </div>
  );

  return (
    <div className="space-y-5">
      <Notices />
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h2 className="text-3xl font-bold">{hour >= 18 || hour < 5 ? 'Bonsoir' : 'Bonjour'}</h2>
        <div role="group" aria-label="Période" className="grid w-full grid-cols-4 rounded-full border border-border bg-card p-1 text-sm sm:w-auto">
          {(Object.keys(PERIODS) as Period[]).map(p => (
            <button key={p} type="button" aria-pressed={period === p} onClick={() => setPeriod(p)} className={cn('h-9 rounded-full px-3 transition-colors', period === p ? 'bg-secondary font-medium text-gold' : 'text-muted-foreground hover:text-foreground')}>
              {PERIODS[p]}
            </button>
          ))}
        </div>
      </div>

      <DailyReminder trades={trades} onAddTrade={onAddTrade} />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <section aria-label="Performance" className="panel p-5 lg:col-span-2">
          <p className="text-sm text-muted-foreground">Profit net {IN_WORDS[period]}</p>
          <div className="mt-1 flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
            <p className={cn('text-5xl font-bold tabular-nums tracking-tight', stats.profitNetR > 0 && 'text-profit', stats.profitNetR < 0 && 'text-loss')}>{formatR(stats.profitNetR)}</p>
            <dl className="flex gap-6 text-sm">
              <Figure label="Trades" value={stats.totalTrades} />
              <Figure label="Gains" value={`${stats.winrate.toFixed(0)} %`} />
              <Figure label="Par trade" value={formatR(stats.moyenneR, 2)} />
            </dl>
          </div>
          <div className="-ml-2 mt-5"><ChartArea height={240}><PerformanceChart trades={shown} /></ChartArea></div>
        </section>

        <section aria-label="Discipline" className="panel flex flex-col items-center justify-center gap-3 p-5 text-center">
          <EyeGauge value={shown.length ? stats.tauxDiscipline : null} label="Discipline" className="w-full max-w-[300px]">
            <span className="text-4xl font-bold tabular-nums">{shown.length ? Math.round(stats.tauxDiscipline) : '–'}</span>
            <span className="mt-1 text-xs text-muted-foreground">discipline</span>
          </EyeGauge>
          <p className="text-sm text-muted-foreground">{shown.length ? `${inPlan} trade${inPlan > 1 ? 's' : ''} sur ${shown.length} dans votre plan` : `Aucun trade ${IN_WORDS[period]}`}</p>
        </section>
      </div>

      {insights.length > 0 && (
        <section aria-labelledby="insights-title">
          <h3 id="insights-title" className="mb-3 text-lg font-semibold">Ce que vos trades montrent</h3>
          <ul className="grid gap-3 md:grid-cols-[repeat(auto-fit,minmax(260px,1fr))]">
            {insights.map(({ id, tone, title, text }) => (
              <li key={id} className="panel flex gap-3 p-4">
                {tone === 'good' ? <Lightbulb className="mt-0.5 h-5 w-5 shrink-0 text-profit" /> : <TriangleAlert className="mt-0.5 h-5 w-5 shrink-0 text-gold" />}
                <div><p className="font-semibold">{title}</p><p className="mt-0.5 text-sm text-muted-foreground">{text}</p></div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-3">
        <div className="min-w-0 space-y-5 lg:col-span-2">
          <section aria-labelledby="recent-title">
            <div className="mb-3 flex items-center justify-between">
              <h3 id="recent-title" className="text-lg font-semibold">Derniers trades</h3>
              <button type="button" onClick={onSeeJournal} className="flex items-center gap-1 text-sm text-gold hover:underline">Tout voir <ArrowRight className="h-4 w-4" /></button>
            </div>
            <div className="space-y-2">{sortNewestFirst(trades).slice(0, 5).map(t => <TradeRow key={t.id} trade={t} onEdit={onEdit} onDelete={onDelete} />)}</div>
          </section>
          {shortcuts}
        </div>
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-1">
          <WeeklyGoalsPanel trades={trades} />
          <section aria-label="Calendrier" className="panel p-5"><TradeCalendar trades={trades} /></section>
        </div>
      </div>
    </div>
  );
};

const Figure = ({ label, value }: { label: string; value: string | number }) => (
  <div><dt className="text-muted-foreground">{label}</dt><dd className="text-lg font-semibold tabular-nums">{value}</dd></div>
);

const Shortcut = ({ icon, title, text, onClick, href }: { icon: React.ReactNode; title: string; text: string; onClick?: () => void; href?: string }) => {
  const content = (
    <>
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gold/10 text-gold">{icon}</span>
      <span className="min-w-0"><span className="block font-semibold">{title}</span><span className="block text-sm text-muted-foreground">{text}</span></span>
    </>
  );
  const className = 'panel flex w-full items-center gap-4 p-4 text-left transition-colors hover:!border-gold/30';
  return href
    ? <a href={href} target="_blank" rel="noopener noreferrer" className={className}>{content}</a>
    : <button type="button" onClick={onClick} className={className}>{content}</button>;
};

export default Home;
