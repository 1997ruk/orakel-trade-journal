import { lazy, Suspense, useMemo, useState } from 'react';
import { CalendarDays, ExternalLink, Plus } from 'lucide-react';
import AppHeader from '@/components/dashboard/AppHeader';
import AppNav, { type AppTab } from '@/components/dashboard/AppNav';
import Home from '@/components/dashboard/Home';
import Journal from '@/components/dashboard/Journal';
import Stats from '@/components/dashboard/Stats';
import PremiumGate, { type Offer } from '@/components/PremiumGate';
import TradeForm from '@/components/TradeForm';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Tabs, TabsContent } from '@/components/ui/tabs';
import { useAccess } from '@/hooks/useAccess';
import { useAuth } from '@/hooks/useAuth';
import { useOnlinePaymentReturn } from '@/hooks/useOnlinePaymentReturn';
import { usePlayProduct } from '@/hooks/usePlayProduct';
import { useToast } from '@/hooks/use-toast';
import { useTrades } from '@/hooks/useTrades';
import { isNativeApp } from '@/lib/nativeApp';
import { formatPrice, hasSubscription, type PremiumTool } from '@/services/billing';
import { Trade } from '@/types/trade';
import { computeStats } from '@/utils/computeStats';
import { tradesToCsv } from '@/utils/csv';
import { saveText } from '@/utils/saveFile';
import { formatDay, todayISO } from '@/utils/trades';

// Loaded when they are opened
const BacktestLab = lazy(() => import('@/components/BacktestLab'));
const MarketChart = lazy(() => import('@/components/MarketChart'));
const RiskCalculator = lazy(() => import('@/components/dashboard/RiskCalculator'));
const SubscriptionDialog = lazy(() => import('@/components/SubscriptionDialog'));
const PlaySubscriptionDialog = lazy(() => import('@/components/PlaySubscriptionDialog'));

const TabLoading = () => <p className="py-16 text-center text-muted-foreground">Chargement...</p>;

const Index = () => {
  const { trades, loading, addTrade, updateTrade, deleteTrade } = useTrades();
  const { user, signOut } = useAuth();
  const { access, stateOf, refresh: refreshAccess } = useAccess();
  const { toast } = useToast();
  const [tab, setTab] = useState<AppTab>('home');
  const [marketOpened, setMarketOpened] = useState(false);
  const [subscribing, setSubscribing] = useState(false);
  const [calculating, setCalculating] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editTrade, setEditTrade] = useState<Trade | undefined>();
  /** What a new trade starts with, when it comes from the calculator. */
  const [draft, setDraft] = useState<Partial<Trade> | undefined>();
  const [tradeToDelete, setTradeToDelete] = useState<Trade | undefined>();
  const stats = useMemo(() => computeStats(trades), [trades]);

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

  const openTab = (next: AppTab) => {
    setTab(next);
    if (next === 'market') setMarketOpened(true);
    window.scrollTo(0, 0);
  };

  const openNewTrade = (from?: Partial<Trade>) => { setEditTrade(undefined); setDraft(from); setFormOpen(true); };
  const openTrade = (trade: Trade) => { setEditTrade(trade); setFormOpen(true); };

  const handleSubmit = (data: Omit<Trade, 'id'>) => {
    if (editTrade) updateTrade(editTrade.id, data);
    else addTrade(data);
    setEditTrade(undefined);
    setDraft(undefined);
  };

  const exportFailed = (err: unknown) => {
    console.error('Export failed', err);
    toast({ title: "L'export a échoué", description: 'Vérifiez votre connexion, puis réessayez.', variant: 'destructive' });
  };

  const pdfLocked = stateOf('pdf') === 'locked';
  const handleExportPdf = async () => {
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
    } catch (err) { exportFailed(err); }
  };

  const handleExportCsv = () => {
    if (trades.length === 0) { toast({ title: 'Aucun trade à exporter' }); return; }
    saveText(tradesToCsv(trades), `orakel-trades-${todayISO()}.csv`).catch(exportFailed);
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

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-gold border-t-transparent" />
      </div>
    );
  }

  const rows = { onEdit: openTrade, onDelete: setTradeToDelete };
  return (
    <div className="min-h-screen">
      <AppHeader
        email={user?.email}
        isAdmin={!!access?.is_admin}
        waiting={(access?.pending ?? 0) + (access?.messages ?? 0)}
        subscription={access?.enabled && offer && !access.is_admin ? (hasSubscription(access) ? `Premium jusqu'au ${formatDay(access.expires_at!)}` : 'Passer au Premium') : undefined}
        onSubscribe={() => setSubscribing(true)}
        onAddTrade={() => openNewTrade()}
        onCalculate={() => setCalculating(true)}
        onExport={handleExportCsv}
        onSignOut={handleSignOut}
      />

      {/* The room under the page is for the navigation, fixed at the bottom of a phone */}
      <Tabs value={tab} onValueChange={next => openTab(next as AppTab)} className="container mx-auto space-y-5 px-4 pb-32 md:pb-12 md:pt-5">
        <AppNav />
        <TabsContent value="home" className="mt-0">
          <Home trades={trades} {...rows} onAddTrade={() => openNewTrade()} onCalculate={() => setCalculating(true)} onSeeJournal={() => openTab('journal')} />
        </TabsContent>

        <TabsContent value="journal" className="mt-0">
          <Journal trades={trades} {...rows} pdfLocked={pdfLocked} onExportPdf={handleExportPdf} />
        </TabsContent>

        <TabsContent value="stats" className="mt-0">
          <PremiumGate {...gate('stats')}><Stats trades={trades} stats={stats} /></PremiumGate>
        </TabsContent>

        <TabsContent value="backtest" className="mt-0">
          <PremiumGate {...gate('backtest')}>
            <Suspense fallback={<TabLoading />}><BacktestLab trades={trades} /></Suspense>
          </PremiumGate>
        </TabsContent>

        {/* Once opened, it stays loaded behind the other tabs: closing it would erase what was drawn */}
        <TabsContent value="market" forceMount={marketOpened || undefined} className="mt-0 space-y-4 data-[state=inactive]:hidden">
          <a href="https://fr.investing.com/economic-calendar/" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-sm text-gold hover:underline">
            <CalendarDays className="h-4 w-4" /> Calendrier économique et actualités sur Investing.com <ExternalLink className="h-3 w-3" />
          </a>
          <PremiumGate {...gate('market')}>
            <Suspense fallback={<TabLoading />}><MarketChart /></Suspense>
          </PremiumGate>
        </TabsContent>
      </Tabs>

      {/* Not over the welcome message, which has its own button, nor over a chart */}
      {tab !== 'market' && (tab !== 'home' || trades.length > 0) && <button
        type="button" aria-label="Nouveau trade" onClick={() => openNewTrade()}
        className="gradient-gold fixed bottom-[calc(5rem+env(safe-area-inset-bottom))] right-4 z-40 flex h-14 w-14 items-center justify-center rounded-full text-primary-foreground shadow-xl shadow-black/40 md:hidden"
      >
        <Plus className="h-7 w-7" />
      </button>}

      {/* The key gives each trade its own form, filled with that trade's values */}
      <TradeForm
        key={editTrade?.id ?? JSON.stringify(draft ?? 'new')}
        open={formOpen}
        onOpenChange={open => { setFormOpen(open); if (!open) { setEditTrade(undefined); setDraft(undefined); } }}
        onSubmit={handleSubmit}
        initialData={editTrade}
        draft={draft}
      />

      <Suspense fallback={null}>
        {calculating && <RiskCalculator onClose={() => setCalculating(false)} onUse={from => { setCalculating(false); openNewTrade(from); }} />}
        {subscribing && user && access && offer && (playProduct
          ? <PlaySubscriptionDialog userId={user.id} access={access} product={playProduct} onClose={closeSubscription} />
          : <SubscriptionDialog userId={user.id} access={access} onClose={closeSubscription} />)}
      </Suspense>

      <AlertDialog open={!!tradeToDelete} onOpenChange={open => { if (!open) setTradeToDelete(undefined); }}>
        <AlertDialogContent className="border-border bg-card">
          <AlertDialogHeader>
            <AlertDialogTitle>Supprimer ce trade ?</AlertDialogTitle>
            <AlertDialogDescription>
              {tradeToDelete && `${tradeToDelete.actif} ${tradeToDelete.direction} du ${formatDay(tradeToDelete.date)}. `}
              Cette action est définitive.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="border-border">Annuler</AlertDialogCancel>
            <AlertDialogAction onClick={() => { if (tradeToDelete) deleteTrade(tradeToDelete.id); }} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Supprimer</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default Index;
