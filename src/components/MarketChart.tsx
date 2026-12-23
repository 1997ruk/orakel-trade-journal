import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { CandlestickChart, Maximize2, Minimize2 } from 'lucide-react';
import { isPhone, useFullscreen } from '@/hooks/useFullscreen';
import { cn } from '@/lib/utils';

const SYMBOLS: { label: string; tv: string }[] = [
  { label: 'BTC / USD', tv: 'BINANCE:BTCUSDT' },
  { label: 'ETH / USD', tv: 'BINANCE:ETHUSDT' },
  { label: 'EUR / USD', tv: 'FX:EURUSD' },
  { label: 'GBP / USD', tv: 'FX:GBPUSD' },
  { label: 'USD / JPY', tv: 'FX:USDJPY' },
  { label: 'XAU / USD (Or)', tv: 'OANDA:XAUUSD' },
  { label: 'NAS100', tv: 'OANDA:NAS100USD' },
  { label: 'US30', tv: 'OANDA:US30USD' },
  { label: 'SP500', tv: 'OANDA:SPX500USD' },
];

const INTERVALS: { label: string; value: string }[] = [
  { label: '1m', value: '1' },
  { label: '5m', value: '5' },
  { label: '15m', value: '15' },
  { label: '1H', value: '60' },
  { label: '4H', value: '240' },
  { label: '1J', value: 'D' },
  { label: '1S', value: 'W' },
];

interface Props {
  defaultSymbol?: string;
}

const MarketChart = ({ defaultSymbol = 'BINANCE:BTCUSDT' }: Props) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [symbol, setSymbol] = useState(defaultSymbol);
  const [interval, setIntervalValue] = useState('60');
  const [unavailable, setUnavailable] = useState(false);
  const { isFullscreen, enter, exit } = useFullscreen();

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    container.innerHTML = '';
    setUnavailable(false);
    // On a phone, side panels and a second pane would leave little room for the price
    const compact = isPhone();

    const widgetDiv = document.createElement('div');
    widgetDiv.className = 'tradingview-widget-container__widget';
    widgetDiv.style.height = '100%';
    widgetDiv.style.width = '100%';
    container.appendChild(widgetDiv);

    const script = document.createElement('script');
    script.src = 'https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js';
    script.type = 'text/javascript';
    script.async = true;
    script.onerror = () => setUnavailable(true);
    script.innerHTML = JSON.stringify({
      autosize: true,
      symbol,
      interval,
      timezone: 'Etc/UTC',
      theme: 'dark',
      style: '1',
      locale: 'fr',
      backgroundColor: 'rgba(18, 18, 18, 1)',
      gridColor: 'rgba(255, 255, 255, 0.06)',
      hide_side_toolbar: compact,
      allow_symbol_change: true,
      withdateranges: true,
      details: false,
      hotlist: false,
      calendar: false,
      studies: compact ? ['STD;EMA'] : ['STD;EMA', 'STD;RSI'],
      support_host: 'https://www.tradingview.com',
    });
    container.appendChild(script);

    return () => { container.innerHTML = ''; };
  }, [symbol, interval]);

  return (
    <div className={cn('flex flex-col gap-3', isFullscreen && 'fixed inset-0 z-50 gap-2 bg-background p-2 sm:p-3')}>
      <div className="flex flex-wrap items-center gap-2">
        <Select value={symbol} onValueChange={setSymbol}>
          <SelectTrigger aria-label="Marché affiché" className="w-[180px] bg-secondary border-border">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {SYMBOLS.map(s => <SelectItem key={s.tv} value={s.tv}>{s.label}</SelectItem>)}
          </SelectContent>
        </Select>
        <div role="group" aria-label="Unité de temps" className="order-last sm:order-none flex flex-wrap gap-1">
          {INTERVALS.map(i => (
            <Button
              key={i.value}
              size="sm"
              variant={interval === i.value ? 'default' : 'outline'}
              aria-pressed={interval === i.value}
              onClick={() => setIntervalValue(i.value)}
              className={interval === i.value
                ? 'gradient-gold text-primary-foreground h-8 px-3'
                : 'border-border text-muted-foreground hover:text-foreground h-8 px-3'}
            >
              {i.label}
            </Button>
          ))}
        </div>
        <span className="ml-auto hidden lg:flex items-center gap-2 text-xs text-muted-foreground">
          <CandlestickChart className="w-4 h-4 text-gold" /> Cours en direct — TradingView
        </span>
        <Button
          variant="outline"
          aria-label={isFullscreen ? 'Quitter le plein écran' : 'Plein écran'}
          onClick={isFullscreen ? exit : enter}
          className="ml-auto lg:ml-0 gap-2 border-border text-muted-foreground hover:text-foreground"
        >
          {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          {isFullscreen ? <>Quitter <span className="hidden md:inline -ml-1">le plein écran</span></> : 'Plein écran'}
        </Button>
      </div>

      {unavailable && (
        <p role="alert" className="rounded-lg border border-border bg-card p-4 text-sm text-muted-foreground">
          Les cours en direct n'ont pas pu être chargés. Vérifiez votre connexion, puis rouvrez cet onglet.
        </p>
      )}
      {/* The height is set here because TradingView replaces the one of its own container by
          100 %. On a phone, it leaves room to scroll the page beside the chart. */}
      <div
        hidden={unavailable}
        className={cn(
          'rounded-lg border border-border overflow-hidden bg-card',
          isFullscreen ? 'min-h-0 flex-1' : 'h-[70dvh] min-h-[420px] md:h-[calc(100dvh-15rem)] md:min-h-[520px]',
        )}
      >
        <div ref={containerRef} className="tradingview-widget-container h-full w-full" />
      </div>
    </div>
  );
};

export default MarketChart;
