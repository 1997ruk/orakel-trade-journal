import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import MarketChart from './MarketChart';

let fullscreenElement: Element | null = null;
const setFullscreen = (element: Element | null) => {
  fullscreenElement = element;
  document.dispatchEvent(new Event('fullscreenchange'));
};
const page = document.documentElement;
const click = (name: string) => act(async () => { fireEvent.click(screen.getByRole('button', { name })); });
const isExpanded = () => screen.queryByRole('button', { name: 'Quitter le plein écran' }) !== null;
const widget = () => document.querySelector('iframe')!;

beforeEach(() => {
  fullscreenElement = null;
  Object.defineProperty(document, 'fullscreenElement', { configurable: true, get: () => fullscreenElement });
  page.requestFullscreen = vi.fn(async () => setFullscreen(page));
  document.exitFullscreen = vi.fn(async () => setFullscreen(null));
});
afterEach(() => { cleanup(); localStorage.clear(); });

describe('full screen', () => {
  it('opens and closes without loading the chart again', async () => {
    render(<MarketChart />);
    const chart = widget();
    await click('Plein écran');
    expect(page.requestFullscreen).toHaveBeenCalled();
    expect(document.body.style.overflow).toBe('hidden');
    await click('Quitter le plein écran');
    expect(document.exitFullscreen).toHaveBeenCalled();
    expect(isExpanded()).toBe(false);
    expect(document.body.style.overflow).toBe('');
    expect(widget()).toBe(chart);
  });

  it('closes when the browser leaves full screen', async () => {
    render(<MarketChart />);
    await click('Plein écran');
    act(() => setFullscreen(null));
    expect(isExpanded()).toBe(false);
  });

  it.each([
    ['is missing', undefined],
    ['is refused', vi.fn(async () => { throw new TypeError('denied'); })],
  ])('still covers the window when the browser feature %s', async (_case, requestFullscreen) => {
    page.requestFullscreen = requestFullscreen as typeof page.requestFullscreen;
    render(<MarketChart />);
    await click('Plein écran');
    expect(isExpanded()).toBe(true);
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(isExpanded()).toBe(false);
  });

  it('is left when the screen is closed', async () => {
    const { unmount } = render(<MarketChart />);
    await click('Plein écran');
    unmount();
    expect(fullscreenElement).toBeNull();
    expect(document.body.style.overflow).toBe('');
  });
});

describe('markets', () => {
  const charts = () => [...document.querySelectorAll('iframe')];
  const symbolOf = (chart: HTMLIFrameElement) => JSON.parse(decodeURIComponent(new URL(chart.src).hash.slice(1))).symbol;
  const shown = () => charts().filter(c => !c.parentElement!.hidden).map(symbolOf);
  const add = async (symbol: string) => {
    await click('Ajouter un marché');
    fireEvent.change(screen.getByLabelText('Symbole du marché'), { target: { value: symbol } });
    await click('Ajouter');
  };

  it('keeps the previous chart, with what was drawn on it, when another one is shown', async () => {
    render(<MarketChart />);
    const first = charts()[0];
    await add('eur/gbp');
    expect(shown()).toEqual(['EURGBP']);
    expect(charts()).toContain(first);
  });

  it('loads only a few charts at once', async () => {
    render(<MarketChart />);
    for (const symbol of ['EURGBP', 'AAPL', 'TSLA', 'MSFT']) await add(symbol);
    expect(charts().map(symbolOf).sort()).toEqual(['AAPL', 'MSFT', 'TSLA']);
    expect(shown()).toEqual(['MSFT']);
  });

  it('remembers the added markets and the last one shown', async () => {
    const { unmount } = render(<MarketChart />);
    await add('BINANCE:XRPUSDT');
    unmount();
    render(<MarketChart />);
    expect(shown()).toEqual(['BINANCE:XRPUSDT']);
    await click('Retirer ce marché de la liste');
    expect(shown()).toEqual(['BINANCE:BTCUSDT']);
    expect(localStorage.getItem('orakel:markets')).not.toContain('XRP');
  });

  it('refuses what cannot be a market', async () => {
    render(<MarketChart />);
    await add('<b>');
    expect(screen.getByLabelText('Symbole du marché')).toHaveAttribute('aria-invalid', 'true');
    expect(charts()).toHaveLength(1);
  });

  it('starts over when what was remembered is unusable', () => {
    localStorage.setItem('orakel:markets', '{"added":[3,"<x>"],"current":"NOPE"}');
    render(<MarketChart />);
    expect(shown()).toEqual(['BINANCE:BTCUSDT']);
  });
});

describe('without a network', () => {
  it('waits for it instead of staying on an error page', () => {
    const onLine = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    render(<MarketChart />);
    expect(screen.getByRole('alert')).toHaveTextContent('demandent une connexion');
    expect(document.querySelector('iframe')).toBeNull();
    act(() => { window.dispatchEvent(new Event('online')); });
    expect(document.querySelector('iframe')).not.toBeNull();
    onLine.mockRestore();
  });
});
