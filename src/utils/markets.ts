/** A market as TradingView names it: `tv` is the exchange or broker, then the symbol. */
export interface Market {
  label: string;
  tv: string;
}

export const MARKETS: Market[] = [
  { label: 'BTC / USD', tv: 'BINANCE:BTCUSDT' },
  { label: 'ETH / USD', tv: 'BINANCE:ETHUSDT' },
  { label: 'SOL / USD', tv: 'BINANCE:SOLUSDT' },
  { label: 'EUR / USD', tv: 'FX:EURUSD' },
  { label: 'GBP / USD', tv: 'FX:GBPUSD' },
  { label: 'USD / JPY', tv: 'FX:USDJPY' },
  { label: 'USD / CHF', tv: 'FX:USDCHF' },
  { label: 'USD / CAD', tv: 'FX:USDCAD' },
  { label: 'AUD / USD', tv: 'FX:AUDUSD' },
  { label: 'NZD / USD', tv: 'FX:NZDUSD' },
  { label: 'EUR / JPY', tv: 'FX:EURJPY' },
  { label: 'GBP / JPY', tv: 'FX:GBPJPY' },
  { label: 'XAU / USD (Or)', tv: 'OANDA:XAUUSD' },
  { label: 'XAG / USD (Argent)', tv: 'OANDA:XAGUSD' },
  { label: 'Pétrole WTI', tv: 'OANDA:WTICOUSD' },
  { label: 'NAS100', tv: 'OANDA:NAS100USD' },
  { label: 'US30', tv: 'OANDA:US30USD' },
  { label: 'SP500', tv: 'OANDA:SPX500USD' },
  { label: 'GER40', tv: 'OANDA:DE30EUR' },
];

/** What was typed, as TradingView expects it, or null if it cannot be a market. */
export function parseMarket(typed: string): Market | null {
  const tv = typed.trim().toUpperCase().replace(/[\s/]/g, '');
  return /^([A-Z0-9_]+:)?[A-Z0-9._!&-]{1,30}$/.test(tv) ? { label: tv, tv } : null;
}

// --- Remembered on the device ---

const KEY = 'orakel:markets';

export interface SavedMarkets {
  /** Markets the user added to the list. */
  added: Market[];
  /** The one shown last. */
  current: string;
}

export function readMarkets(): SavedMarkets {
  const saved: SavedMarkets = { added: [], current: MARKETS[0].tv };
  try {
    const stored = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    if (Array.isArray(stored.added)) saved.added = stored.added.flatMap((tv: unknown) => (typeof tv === 'string' && parseMarket(tv)) || []);
    if ([...MARKETS, ...saved.added].some(m => m.tv === stored.current)) saved.current = stored.current;
  } catch { /* nothing usable: start over */ }
  return saved;
}

export function saveMarkets({ added, current }: SavedMarkets) {
  localStorage.setItem(KEY, JSON.stringify({ added: added.map(m => m.tv), current }));
}
