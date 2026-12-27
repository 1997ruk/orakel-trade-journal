import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { isPhone } from '@/hooks/useFullscreen';
import { cn } from '@/lib/utils';

interface Props {
  symbol: string;
  visible: boolean;
  className?: string;
}

/**
 * TradingView's own chart, loaded once and then left alone: what the user draws lives inside it
 * and is lost if it is loaded again. That is why it is only hidden, never removed, when another
 * market is shown, and why its time frame is changed in its own toolbar.
 */
const TradingViewChart = ({ symbol, visible, className }: Props) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [attempt, setAttempt] = useState(0);
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    setUnavailable(false);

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
      interval: '60',
      timezone: 'Etc/UTC',
      theme: 'dark',
      style: '1',
      locale: 'fr',
      backgroundColor: 'rgba(18, 18, 18, 1)',
      gridColor: 'rgba(255, 255, 255, 0.06)',
      hide_side_toolbar: false,
      // Markets are chosen in our list, which remembers them
      allow_symbol_change: false,
      withdateranges: true,
      details: false,
      hotlist: false,
      calendar: false,
      // On a phone, a second pane would leave little room for the price
      studies: isPhone() ? ['STD;EMA'] : ['STD;EMA', 'STD;RSI'],
      support_host: 'https://www.tradingview.com',
    });
    container.appendChild(script);

    return () => { container.innerHTML = ''; };
  }, [symbol, attempt]);

  return (
    <>
      {visible && unavailable && (
        <div role="alert" className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-card p-4 text-sm text-muted-foreground">
          Les cours en direct n'ont pas pu être chargés. Vérifiez votre connexion.
          <Button size="sm" variant="outline" className="border-border" onClick={() => setAttempt(n => n + 1)}>Réessayer</Button>
        </div>
      )}
      <div hidden={!visible || unavailable} className={cn('overflow-hidden rounded-lg border border-border bg-card', className)}>
        <div ref={containerRef} className="tradingview-widget-container h-full w-full" />
      </div>
    </>
  );
};

export default TradingViewChart;
