import { lazy, Suspense, useState, useMemo, type ReactNode } from 'react';
import { useTrades } from '@/hooks/useTrades';
import { useAuth } from '@/hooks/useAuth';
import Brand from '@/components/Brand';
import StatCard from '@/components/StatCard';
import TradeForm from '@/components/TradeForm';
import TradeRow from '@/components/TradeRow';
import { Link } from 'react-router-dom';
import { Trade } from '@/types/trade';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Plus, BarChart3, BookOpen, TrendingUp, Target, Shield,
  Activity, Award, AlertTriangle, Search, LogOut, FileDown,
  Flame, Frown, Zap, FlaskConical, CandlestickChart, Lock, ShieldCheck, CalendarDays, ExternalLink, CircleHelp,
} from 'lucide-react';
import SyncIndicator from '@/components/SyncIndicator';
import TradeCalendar from '@/components/TradeCalendar';
import { computeStats, filterByPeriod, type Period } from '@/utils/computeStats';
import { formatDay, sortNewestFirst } from '@/utils/trades';
import { computeAdvancedStats } from '@/utils/advancedStats';
import { SETUPS, ACTIFS } from '@/types/trade';
import DailyReminder from '@/components/DailyReminder';
import Welcome from '@/components/Welcome';
import WeeklyGoalsPanel from '@/components/WeeklyGoals';
import { APP_VERSION } from '@/constants/version';
import { useToast } from '@/hooks/use-toast';
import { useAccess } from '@/hooks/useAccess';
import PremiumGate, { type Offer } from '@/components/PremiumGate';
import { usePlayProduct } from '@/hooks/usePlayProduct';
import { useOnlinePaymentReturn } from '@/hooks/useOnlinePaymentReturn';
import { formatPrice, type PremiumTool } from '@/services/billing';
import { isNativeApp } from '@/lib/nativeApp';
import { DELETE_ACCOUNT_PATH, HELP_PATH, PRIVACY_PATH } from '@/lib/site';

// The drawing library is heavy: figures and trades are shown without waiting for it
const PerformanceChart = lazy(() => import('@/components/PerformanceChart'));
const WinrateChart = lazy(() => import('@/components/WinrateChart'));
const DrawdownChart = lazy(() => import('@/components/AdvancedCharts').then(m => ({ default: m.DrawdownChart })));
const PerformanceBarChart = lazy(() => import('@/components/AdvancedCharts').then(m => ({ default: m.PerformanceBarChart })));
const GainVsPieChart = lazy(() => import('@/components/AdvancedCharts').then(m => ({ default: m.GainVsPieChart })));
// Loaded when their tab is opened
const BacktestLab = lazy(() => import('@/components/BacktestLab'));
const MarketChart = lazy(() => import('@/components/MarketChart'));
const SubscriptionDialog = lazy(() => import('@/components/SubscriptionDialog'));
const PlaySubscriptionDialog = lazy(() => import('@/components/PlaySubscriptionDialog'));

const PERIOD_LABELS: Record<Period, string> = {
  all: 'Tout',
  week: 'Semaine',
  month: 'Mois',
  quarter: 'Trimestre',
};

/** Keeps the room of the chart, so that the page does not jump when it arrives. */
const ChartArea = ({ height, children }: { height: number; children: ReactNode }) => (
  <Suspense fallback={<div style={{ height }} />}>{children}</Suspense>
);

const TabLoading = () => <p className="py-16 text-center text-muted-foreground">Chargement...</p>;

const Index = () => {
  const { trades, stats, loading, addTrade, updateTrade, deleteTrade } = useTrades();
  const { user, signOut } = useAuth();
  const { access, stateOf, refresh: refreshAccess } = useAccess();
  const [subscribing, setSubscribing] = useState(false);
  const [marketOpened, setMarketOpened] = useState(false);
  const { toast } = useToast();
  const [formOpen, setFormOpen] = useState(false);
  const [editTrade, setEditTrade] = useState<Trade | undefined>();
  const [tradeToDelete, setTradeToDelete] = useState<Trade | undefined>();
  const [filterActif, setFilterActif] = useState('all');
  const [filterSetup, setFilterSetup] = useState('all');
  const [searchDate, setSearchDate] = useState('');
  const [dashboardPeriod, setDashboardPeriod] = useState<Period>('all');

  const filteredTrades = useMemo(() => {
    return sortNewestFirst(trades)
      .filter(t => filterActif === 'all' || t.actif === filterActif)
      .filter(t => filterSetup === 'all' || t.setup === filterSetup)
      .filter(t => !searchDate || t.date.includes(searchDate));
  }, [trades, filterActif, filterSetup, searchDate]);

  const periodTrades = useMemo(() => filterByPeriod(trades, dashboardPeriod), [trades, dashboardPeriod]);
  const periodStats = useMemo(() => computeStats(periodTrades), [periodTrades]);
  const advanced = useMemo(() => computeAdvancedStats(trades), [trades]);

  const handleEdit = (trade: Trade) => {
    setEditTrade(trade);
    setFormOpen(true);
  };

  // Google Play requires its own billing in the Android app: elsewhere, Mobile Money
  const playProduct = usePlayProduct(user?.id, refreshAccess);
  useOnlinePaymentReturn(user?.id, refreshAccess);
  let offer: Offer | undefined;
  if (playProduct) offer = { price: playProduct.priceString, method: 'Google Play' };
  else if (access && !isNativeApp()) offer = { price: formatPrice(access.price, access.currency), method: 'Mobile Money' };
  const gate = (tool: PremiumTool) => ({
    tool, access, offer, state: stateOf(tool), onSubscribe: () => setSubscribing(true), onRetry: refreshAccess,
  });

  const closeSubscription = () => { setSubscribing(false); void refreshAccess(); };

  const pdfLocked = stateOf('pdf') === 'locked';
  const handleExport = async () => {
    if (pdfLocked) {
      if (offer) setSubscribing(true);
      else toast({ title: 'Export PDF : outil Premium', description: "Cet outil n'est pas ouvert sur votre compte." });
      return;
    }
    if (stateOf('pdf') !== 'open') {
      toast({ title: "Votre accès n'a pas pu être vérifié", description: 'Vérifiez votre connexion, puis réessayez.', variant: 'destructive' });
      void refreshAccess();
      return;
    }
    try {
      const { exportJournalPdf } = await import('@/utils/exportPdf');
      await exportJournalPdf(trades, stats);
    } catch (err) {
      console.error('PDF export failed', err);
      toast({ title: "L'export PDF a échoué", description: 'Vérifiez votre connexion, puis réessayez.', variant: 'destructive' });
    }
  };

  const handleSignOut = async () => {
    const { unsynced } = await signOut();
    if (unsynced > 0) {
      toast({
        title: `${unsynced} modification${unsynced > 1 ? 's' : ''} non synchronisée${unsynced > 1 ? 's' : ''}`,
        description: 'Elles restent sur cet appareil et seront envoyées à votre prochaine connexion ici.',
      });
    }
  };

  const handleSubmit = (data: Omit<Trade, 'id'>) => {
    if (editTrade) {
      updateTrade(editTrade.id, data);
      setEditTrade(undefined);
    } else {
      addTrade(data);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-gold border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border sticky top-0 z-50 bg-background/80 backdrop-blur-xl">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between gap-2">
          <h1 className="min-w-0"><Brand compact /></h1>
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            <SyncIndicator />
            {access?.is_admin && (
              <Button asChild variant="outline" className="relative gap-2 px-3 border-border text-gold hover:text-gold">
                <Link to="/admin" title="Espace admin" aria-label={access.pending ? `Espace admin, ${access.pending} paiement(s) à vérifier` : 'Espace admin'}>
                  <ShieldCheck className="w-4 h-4" /> <span className="hidden xl:inline">Admin</span>
                  {!!access.pending && (
                    <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-gold px-1 text-xs font-bold text-primary-foreground">{access.pending}</span>
                  )}
                </Link>
              </Button>
            )}
            <Button variant="outline" title={pdfLocked ? "Export PDF (Premium)" : "Export PDF"} onClick={handleExport} className="gap-2 px-3 lg:px-4 border-border text-muted-foreground hover:text-foreground">
              {pdfLocked ? <Lock className="w-4 h-4" /> : <FileDown className="w-4 h-4" />} <span className="sr-only lg:not-sr-only">Export PDF</span>
            </Button>
            <Button onClick={() => { setEditTrade(undefined); setFormOpen(true); }} title="Nouveau Trade" className="gradient-gold text-primary-foreground font-semibold gap-2 px-3 sm:px-4">
              <Plus className="w-4 h-4" /> <span className="sr-only sm:not-sr-only">Nouveau Trade</span>
            </Button>
            <span className="hidden lg:inline text-xs text-muted-foreground font-mono">v{APP_VERSION}</span>
            <Button asChild variant="ghost" size="icon" className="w-8 sm:w-10 text-muted-foreground hover:text-foreground">
              <Link to={HELP_PATH} title="Aide" aria-label="Aide"><CircleHelp className="w-4 h-4" /></Link>
            </Button>
            <Button variant="ghost" size="icon" onClick={handleSignOut} className="w-8 sm:w-10 text-muted-foreground hover:text-foreground" title="Déconnexion" aria-label="Déconnexion">
              <LogOut className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-6 space-y-6">
        {trades.length === 0
          ? <Welcome onAddTrade={() => { setEditTrade(undefined); setFormOpen(true); }} />
          : <DailyReminder trades={trades} onAddTrade={() => { setEditTrade(undefined); setFormOpen(true); }} />}

        <Tabs defaultValue="dashboard" onValueChange={tab => { if (tab === 'market') setMarketOpened(true); }} className="space-y-6">
          <TabsList className="h-auto flex-wrap justify-start bg-secondary border border-border">
            <TabsTrigger value="dashboard" className="data-[state=active]:bg-card data-[state=active]:text-gold gap-2">
              <BarChart3 className="hidden sm:block w-4 h-4" /> Dashboard
            </TabsTrigger>
            <TabsTrigger value="journal" className="data-[state=active]:bg-card data-[state=active]:text-gold gap-2">
              <BookOpen className="hidden sm:block w-4 h-4" /> Journal
            </TabsTrigger>
            <TabsTrigger value="stats" className="data-[state=active]:bg-card data-[state=active]:text-gold gap-2">
              <Activity className="hidden sm:block w-4 h-4" /> Statistiques
            </TabsTrigger>
            <TabsTrigger value="backtest" className="data-[state=active]:bg-card data-[state=active]:text-gold gap-2">
              <FlaskConical className="hidden sm:block w-4 h-4" /> Backtest
            </TabsTrigger>
            <TabsTrigger value="market" className="data-[state=active]:bg-card data-[state=active]:text-gold gap-2">
              <CandlestickChart className="hidden sm:block w-4 h-4" /> Marchés
            </TabsTrigger>
          </TabsList>

          {/* DASHBOARD */}
          <TabsContent value="dashboard" className="space-y-6">
            {/* Period filter */}
            <div role="group" aria-label="Période" className="flex flex-wrap items-center gap-2">
              {(Object.keys(PERIOD_LABELS) as Period[]).map(p => (
                <Button
                  key={p}
                  variant={dashboardPeriod === p ? 'default' : 'outline'}
                  aria-pressed={dashboardPeriod === p}
                  size="sm"
                  onClick={() => setDashboardPeriod(p)}
                  className={dashboardPeriod === p ? 'gradient-gold text-primary-foreground' : 'border-border text-muted-foreground hover:text-foreground'}
                >
                  {PERIOD_LABELS[p]}
                </Button>
              ))}
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <StatCard title="Trades" value={periodStats.totalTrades} icon={<Activity className="w-5 h-5" />} />
              <StatCard title="Winrate" value={`${periodStats.winrate.toFixed(1)}%`} icon={<Target className="w-5 h-5" />} trend={periodStats.winrate >= 50 ? 'up' : periodStats.winrate > 0 ? 'down' : 'neutral'} />
              <StatCard title="Profit Net" value={`${periodStats.profitNetR >= 0 ? '+' : ''}${periodStats.profitNetR.toFixed(1)}R`} icon={<TrendingUp className="w-5 h-5" />} trend={periodStats.profitNetR >= 0 ? 'up' : 'down'} />
              <StatCard title="Discipline" value={`${periodStats.tauxDiscipline.toFixed(0)}%`} icon={<Shield className="w-5 h-5" />} trend={periodStats.tauxDiscipline >= 80 ? 'up' : periodStats.tauxDiscipline > 0 ? 'down' : 'neutral'} />
            </div>

            <div className="grid md:grid-cols-4 gap-6">
              <div className="md:col-span-3 grid md:grid-cols-3 gap-6">
                <div className="md:col-span-2 rounded-lg border border-border bg-card p-5">
                  <h3 className="text-sm font-semibold text-muted-foreground mb-4">Courbe de Performance (R)</h3>
                  <ChartArea height={300}><PerformanceChart trades={periodTrades} /></ChartArea>
                </div>
                <div className="rounded-lg border border-border bg-card p-5">
                  <h3 className="text-sm font-semibold text-muted-foreground mb-4">Répartition Gains/Pertes</h3>
                  <ChartArea height={200}><WinrateChart trades={periodTrades} /></ChartArea>
                  <div className="flex justify-center gap-6 mt-4">
                    <div className="flex items-center gap-2">
                      <div className="w-3 h-3 rounded-full bg-profit" />
                      <span className="text-xs text-muted-foreground">Gains ({periodStats.tradesGagnants})</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="w-3 h-3 rounded-full bg-loss" />
                      <span className="text-xs text-muted-foreground">Pertes ({periodStats.tradesPerdants})</span>
                    </div>
                  </div>
                </div>
              </div>
              <WeeklyGoalsPanel trades={trades} />
            </div>

            <div className="grid md:grid-cols-3 gap-6">
              <div className="md:col-span-2 rounded-lg border border-border bg-card p-5">
                <h3 className="text-sm font-semibold text-muted-foreground mb-4">Trades Récents</h3>
              <div className="space-y-2">
                {periodTrades.length === 0 ? (
                  <p className="text-center text-muted-foreground py-8">Aucun trade sur cette période.</p>
                ) : (
                  sortNewestFirst(periodTrades).slice(0, 5).map(t => (
                    <TradeRow key={t.id} trade={t} onEdit={handleEdit} onDelete={setTradeToDelete} />
                  ))
                )}
              </div>
              </div>
              <div className="rounded-lg border border-border bg-card p-5">
                <h3 className="text-sm font-semibold text-muted-foreground mb-4">Calendrier</h3>
                <TradeCalendar trades={periodTrades} />
              </div>
            </div>
          </TabsContent>

          {/* JOURNAL */}
          <TabsContent value="journal" className="space-y-4">
            <div className="flex flex-wrap gap-3">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input type="date" value={searchDate} onChange={e => setSearchDate(e.target.value)} className="pl-10 bg-secondary border-border" aria-label="Filtrer par date" />
              </div>
              <Select value={filterActif} onValueChange={setFilterActif}>
                <SelectTrigger aria-label="Filtrer par actif" className="w-[150px] bg-secondary border-border"><SelectValue placeholder="Actif" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tous les actifs</SelectItem>
                  {ACTIFS.map(a => <SelectItem key={a} value={a}>{a}</SelectItem>)}
                </SelectContent>
              </Select>
              <Select value={filterSetup} onValueChange={setFilterSetup}>
                <SelectTrigger aria-label="Filtrer par setup" className="w-[150px] bg-secondary border-border"><SelectValue placeholder="Setup" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tous les setups</SelectItem>
                  {SETUPS.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              {filteredTrades.length === 0 ? (
                <div className="text-center py-16">
                  <BookOpen className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                  <p className="text-muted-foreground">Aucun trade trouvé</p>
                </div>
              ) : filteredTrades.map(t => <TradeRow key={t.id} trade={t} onEdit={handleEdit} onDelete={setTradeToDelete} />)}
            </div>
          </TabsContent>

          {/* STATS */}
          <TabsContent value="stats">
            <PremiumGate {...gate('stats')}>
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

            <div className="rounded-lg border border-border bg-card p-5">
              <h3 className="text-sm font-semibold text-muted-foreground mb-4">Courbe de Drawdown</h3>
              <ChartArea height={250}><DrawdownChart trades={trades} /></ChartArea>
            </div>

            <div className="grid md:grid-cols-2 gap-6">
              <div className="rounded-lg border border-border bg-card p-5">
                <h3 className="text-sm font-semibold text-muted-foreground mb-4">Gain vs Perte (R)</h3>
                <ChartArea height={200}><GainVsPieChart trades={trades} /></ChartArea>
                <div className="flex justify-center gap-6 mt-2">
                  <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-profit" /><span className="text-xs text-muted-foreground">Gains (+{stats.profitTotalR.toFixed(1)}R)</span></div>
                  <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-loss" /><span className="text-xs text-muted-foreground">Pertes (-{stats.perteTotaleR.toFixed(1)}R)</span></div>
                </div>
              </div>
              <div className="rounded-lg border border-border bg-card p-5">
                <h3 className="text-sm font-semibold text-muted-foreground mb-4">Performance par Setup</h3>
                <ChartArea height={250}><PerformanceBarChart data={advanced.performanceBySetup} title="Setup" /></ChartArea>
              </div>
            </div>

            <div className="grid md:grid-cols-2 gap-6">
              <div className="rounded-lg border border-border bg-card p-5">
                <h3 className="text-sm font-semibold text-muted-foreground mb-4">Performance par Actif</h3>
                <ChartArea height={250}><PerformanceBarChart data={advanced.performanceByActif} title="Actif" /></ChartArea>
              </div>
              <div className="rounded-lg border border-border bg-card p-5">
                <h3 className="text-sm font-semibold text-muted-foreground mb-4">Performance par Émotion</h3>
                <ChartArea height={250}><PerformanceBarChart data={advanced.performanceByEmotion} title="Émotion" /></ChartArea>
              </div>
            </div>

            <div className="grid md:grid-cols-2 gap-6">
              <div className="rounded-lg border border-border bg-card p-5">
                <h3 className="text-sm font-semibold text-muted-foreground mb-4">Performance par Jour</h3>
                <ChartArea height={250}><PerformanceBarChart data={advanced.performanceByDay} title="Jour" /></ChartArea>
              </div>
              <div className="rounded-lg border border-border bg-card p-5">
                <h3 className="text-sm font-semibold text-muted-foreground mb-4">Meilleur Setup / Actif</h3>
                <div className="space-y-4 pt-4">
                  <div><p className="text-xs text-muted-foreground mb-1">Setup le plus rentable</p><p className="text-lg font-bold text-profit">{stats.setupPlusRentable}</p></div>
                  <div><p className="text-xs text-muted-foreground mb-1">Setup le moins rentable</p><p className="text-lg font-bold text-loss">{stats.setupMoinsRentable}</p></div>
                  <div><p className="text-xs text-muted-foreground mb-1">Actif le plus rentable</p><p className="text-lg font-bold text-gold">{stats.actifPlusRentable}</p></div>
                </div>
              </div>
            </div>
            </div>
            </PremiumGate>
          </TabsContent>

          <TabsContent value="backtest">
            <PremiumGate {...gate('backtest')}>
              <Suspense fallback={<TabLoading />}><BacktestLab trades={trades} /></Suspense>
            </PremiumGate>
          </TabsContent>

          {/* Once opened, it stays loaded behind the other tabs: closing it would erase what was drawn */}
          <TabsContent value="market" forceMount={marketOpened || undefined} className="space-y-4 data-[state=inactive]:hidden">
            <a href="https://fr.investing.com/economic-calendar/" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-sm text-gold hover:underline">
              <CalendarDays className="w-4 h-4" /> Calendrier économique et actualités sur Investing.com <ExternalLink className="w-3 h-3" />
            </a>
            <PremiumGate {...gate('market')}>
              <Suspense fallback={<TabLoading />}><MarketChart /></Suspense>
            </PremiumGate>
          </TabsContent>
        </Tabs>
      </main>

      <footer className="border-t border-border">
        <div className="container mx-auto flex flex-wrap gap-x-4 gap-y-2 px-4 py-6 text-sm text-muted-foreground">
          <Link to={HELP_PATH} className="hover:text-foreground">Aide</Link>
          <Link to={PRIVACY_PATH} className="hover:text-foreground">Confidentialité</Link>
          <Link to={DELETE_ACCOUNT_PATH} className="hover:text-foreground">Supprimer mon compte</Link>
        </div>
      </footer>

      {/* The key gives each edited trade its own form, filled with that trade's values */}
      <TradeForm
        key={editTrade?.id ?? 'new'}
        open={formOpen}
        onOpenChange={(open) => { setFormOpen(open); if (!open) setEditTrade(undefined); }}
        onSubmit={handleSubmit}
        initialData={editTrade}
      />

      {subscribing && user && access && offer && (
        <Suspense fallback={null}>
          {playProduct
            ? <PlaySubscriptionDialog userId={user.id} access={access} product={playProduct} onClose={closeSubscription} />
            : <SubscriptionDialog userId={user.id} access={access} onClose={closeSubscription} />}
        </Suspense>
      )}

      <AlertDialog open={!!tradeToDelete} onOpenChange={(open) => { if (!open) setTradeToDelete(undefined); }}>
        <AlertDialogContent className="bg-card border-border">
          <AlertDialogHeader>
            <AlertDialogTitle>Supprimer ce trade ?</AlertDialogTitle>
            <AlertDialogDescription>
              {tradeToDelete && `${tradeToDelete.actif} ${tradeToDelete.direction} du ${formatDay(tradeToDelete.date)}. `}
              Cette action est définitive.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="border-border">Annuler</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => { if (tradeToDelete) deleteTrade(tradeToDelete.id); }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Supprimer
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default Index;
