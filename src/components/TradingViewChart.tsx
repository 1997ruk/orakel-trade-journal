import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { isPhone } from '@/hooks/useFullscreen';
import { cn } from '@/lib/utils';

interface Props {
  symbol: string;
  visible: boolean;
  className?: string;
}

const chartUrl = (symbol: string) => `https://www.tradingview-widget.com/embed-widget/advanced-chart/?locale=fr#${encodeURIComponent(JSON.stringify({
  symbol,
  interval: '60',
  timezone: 'Etc/UTC',
  theme: 'dark',
  style: '1',
  backgroundColor: 'rgba(18, 18, 18, 1)',
  gridColor: 'rgba(255, 255, 255, 0.06)',
  hide_side_toolbar: false,
  // Markets are chosen in our list, which remembers them
  allow_symbol_change: false,
  withdateranges: true,
  // On a phone, a second pane would leave little room for the price
  studies: isPhone() ? ['STD;EMA'] : ['STD;EMA', 'STD;RSI'],
  support_host: 'https://www.tradingview.com',
  width: '100%',
  height: '100%',
}))}`;

/**
 * TradingView's own chart, loaded once and then left alone: what the user draws lives inside it
 * and is lost if it is loaded again. That is why it is only hidden, never removed, when another
 * market is shown, and why its time frame is changed in its own toolbar.
 *
 * It is opened in a frame of its own rather than with TradingView's script, which would run
 * inside the app and could read the session of the user. The script builds this same frame.
 */
const TradingViewChart = ({ symbol, visible, className }: Props) => {
  // Without a network the frame would show the browser's error page, and stay on it
  const [ready, setReady] = useState(navigator.onLine);
  const [src] = useState(() => chartUrl(symbol));

  useEffect(() => {
    if (ready) return;
    const onOnline = () => setReady(true);
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [ready]);

  if (!ready) return visible && (
    <div role="alert" className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-card p-4 text-sm text-muted-foreground">
      Les cours en direct demandent une connexion. Le graphique s'affichera dès son retour.
      <Button size="sm" variant="outline" className="border-border" onClick={() => setReady(navigator.onLine)}>Réessayer</Button>
    </div>
  );

  return (
    <div hidden={!visible} className={cn('overflow-hidden rounded-lg border border-border bg-card', className)}>
      <iframe
        title={`Graphique ${symbol}`}
        src={src}
        data-symbol={symbol}
        sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-forms allow-downloads"
        referrerPolicy="origin"
        className="block h-full w-full border-0"
      />
    </div>
  );
};

export default TradingViewChart;
