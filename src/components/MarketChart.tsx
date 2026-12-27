import { useState } from 'react';
import { ExternalLink, Maximize2, Minimize2, Plus, Trash2, X } from 'lucide-react';
import TradingViewChart from '@/components/TradingViewChart';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useFullscreen } from '@/hooks/useFullscreen';
import { cn } from '@/lib/utils';
import { MARKETS, parseMarket, readMarkets, saveMarkets, type SavedMarkets } from '@/utils/markets';

/** Charts kept alive with what was drawn on them. More would weigh too much on a phone. */
const MAX_OPEN = 3;

const MarketChart = () => {
  const [{ added, current }, setMarkets] = useState(readMarkets);
  /** The markets whose chart is loaded, the one shown last at the end. */
  const [open, setOpen] = useState([current]);
  const [adding, setAdding] = useState(false);
  const [typed, setTyped] = useState('');
  const [invalid, setInvalid] = useState(false);
  const { isFullscreen, enter, exit } = useFullscreen();

  const markets = [...MARKETS, ...added];

  const update = (next: SavedMarkets) => {
    setMarkets(next);
    saveMarkets(next);
    setOpen(charts => [...charts.filter(tv => tv !== next.current), next.current].slice(-MAX_OPEN));
  };

  const closeForm = () => { setAdding(false); setTyped(''); setInvalid(false); };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const market = parseMarket(typed);
    if (!market) { setInvalid(true); return; }
    const known = markets.some(m => m.tv === market.tv);
    update({ added: known ? added : [...added, market], current: market.tv });
    closeForm();
  };

  const handleRemove = () => {
    const removed = current;
    update({ added: added.filter(m => m.tv !== removed), current: MARKETS[0].tv });
    setOpen(charts => charts.filter(tv => tv !== removed));
  };

  return (
    <div className={cn('flex flex-col gap-3', isFullscreen && 'fixed inset-0 z-50 gap-2 bg-background p-2 sm:p-3')}>
      <div className="flex flex-wrap items-center gap-2">
        <Select value={current} onValueChange={tv => update({ added, current: tv })}>
          <SelectTrigger aria-label="Marché affiché" className="w-[180px] bg-secondary border-border">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {markets.map(m => <SelectItem key={m.tv} value={m.tv}>{m.label}</SelectItem>)}
          </SelectContent>
        </Select>
        {!adding && (
          <Button variant="outline" size="icon" aria-label="Ajouter un marché" title="Ajouter un marché" onClick={() => setAdding(true)} className="border-border text-muted-foreground hover:text-foreground">
            <Plus className="w-4 h-4" />
          </Button>
        )}
        {added.some(m => m.tv === current) && (
          <Button variant="outline" size="icon" aria-label="Retirer ce marché de la liste" title="Retirer ce marché de la liste" onClick={handleRemove} className="border-border text-muted-foreground hover:text-foreground">
            <Trash2 className="w-4 h-4" />
          </Button>
        )}
        <Button
          variant="outline"
          aria-label={isFullscreen ? 'Quitter le plein écran' : 'Plein écran'}
          onClick={isFullscreen ? exit : enter}
          className="ml-auto gap-2 border-border text-muted-foreground hover:text-foreground"
        >
          {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          <span className="hidden sm:inline">{isFullscreen ? 'Quitter' : 'Plein écran'}</span>
        </Button>
      </div>

      {adding && (
        <form onSubmit={handleAdd} className="space-y-1">
          <div className="flex items-center gap-2">
            <Input
              autoFocus
              aria-label="Symbole du marché"
              aria-describedby="market-help"
              aria-invalid={invalid}
              placeholder="EURGBP, AAPL, BINANCE:XRPUSDT"
              autoComplete="off"
              value={typed}
              onChange={e => { setTyped(e.target.value); setInvalid(false); }}
              className="max-w-xs bg-secondary border-border"
            />
            <Button type="submit" className="gradient-gold text-primary-foreground font-semibold">Ajouter</Button>
            <Button type="button" variant="ghost" size="icon" aria-label="Annuler" onClick={closeForm}><X className="w-4 h-4" /></Button>
          </div>
          <p id="market-help" className={cn('text-xs', invalid ? 'text-loss-light' : 'text-muted-foreground')}>
            {invalid ? 'Ce symbole ne convient pas : écrivez-le comme sur TradingView.' : 'Le symbole utilisé par TradingView. Il restera dans votre liste sur cet appareil.'}
          </p>
        </form>
      )}

      {/* The height is set here because TradingView replaces the one of its own container by
          100 %. On a phone, it leaves room to scroll the page beside the chart. */}
      {[...open].sort().map(tv => (
        <TradingViewChart
          key={tv}
          symbol={tv}
          visible={tv === current}
          className={isFullscreen ? 'min-h-0 flex-1' : 'h-[70dvh] min-h-[420px] md:h-[calc(100dvh-15rem)] md:min-h-[520px]'}
        />
      ))}

      {!isFullscreen && (
        <p className="text-xs text-muted-foreground">
          Changez l'unité de temps dans la barre du graphique : vos tracés restent tant que l'application est ouverte.
          Pour les garder ensuite, faites votre analyse sur votre compte TradingView :{' '}
          <a href={`https://fr.tradingview.com/chart/?symbol=${encodeURIComponent(current)}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-gold hover:underline">
            ouvrir ce marché sur TradingView <ExternalLink className="w-3 h-3" />
          </a>
        </p>
      )}
    </div>
  );
};

export default MarketChart;
