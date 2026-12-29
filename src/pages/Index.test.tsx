import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { Capacitor } from '@capacitor/core';
import { format } from 'date-fns';
import { MemoryRouter } from 'react-router-dom';
import type { Trade } from '@/types/trade';
import Index from './Index';

const { addTrade, updateTrade, deleteTrade, trades, createSignedUrl, rpc, billing } = vi.hoisted(() => ({
  rpc: vi.fn(),
  billing: { isBillingSupported: vi.fn(), getProduct: vi.fn(), getPurchases: vi.fn() },
  addTrade: vi.fn(),
  updateTrade: vi.fn(),
  deleteTrade: vi.fn(),
  createSignedUrl: vi.fn(),
  trades: [] as Trade[],
}));

vi.mock('@/hooks/useTrades', async () => {
  const { computeStats } = await import('@/utils/computeStats');
  return { useTrades: () => ({ trades, stats: computeStats(trades), loading: false, addTrade, updateTrade, deleteTrade }) };
});
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'alice' }, signOut: vi.fn() }) }));
vi.mock('@/hooks/useWeeklyGoals', () => ({
  useWeeklyGoals: () => ({ goals: { trades_target: 5, winrate_target: 60, r_target: 3 }, saveGoals: vi.fn() }),
}));
vi.mock('@capgo/native-purchases', () => ({ NativePurchases: billing, PURCHASE_TYPE: { INAPP: 'inapp' } }));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { storage: { from: () => ({ createSignedUrl }) }, rpc },
}));

const gold: Trade = {
  id: 'gold', date: '2026-12-22', actif: 'XAUUSD', setup: 'FVG', direction: 'Sell', prixEntree: 2650.5, stopLoss: 2660,
  takeProfit: 2620, risquePourcentage: 0.5, taillePosition: 0.3, resultat: 'Gain', rMultiple: 3.2, tradeRespecte: false,
  emotion: 'Peur', noteAvant: 'Analyse H4', noteApres: 'Leçon', imageUrl: 'alice/1.png', tags: ['london'],
};
const euro: Trade = {
  ...gold, id: 'euro', date: '2026-12-21', actif: 'EURUSD', prixEntree: 1.05, rMultiple: 1.5, noteAvant: 'Range', imageUrl: null, tags: [],
};

const click = (name: string, index = 0) => fireEvent.click(screen.getAllByRole('button', { name })[index]);
const dialog = () => within(screen.getByRole('dialog'));
const numbers = () => dialog().getAllByRole('spinbutton').map(input => (input as HTMLInputElement).value);

beforeEach(() => {
  vi.restoreAllMocks();
  vi.clearAllMocks();
  localStorage.clear();
  rpc.mockResolvedValue({ data: null, error: { code: 'PGRST202' } });
  billing.isBillingSupported.mockResolvedValue({ isBillingSupported: false });
  createSignedUrl.mockResolvedValue({ data: { signedUrl: 'https://signed/1.png' } });
  trades.splice(0, trades.length, gold, euro);
});
afterEach(cleanup);

describe('editing a trade', () => {
  it("opens with the trade's values and saves them unchanged", async () => {
    render(<MemoryRouter><Index /></MemoryRouter>);
    click('Modifier le trade');
    expect(numbers()).toEqual(['2650.5', '2660', '2620', '0.5', '0.3', '3.2']);
    await waitFor(() => expect(dialog().getByRole('img')).toHaveAttribute('src', 'https://signed/1.png'));

    fireEvent.click(dialog().getByRole('button', { name: 'Modifier' }));
    expect(updateTrade).toHaveBeenCalledWith('gold', { ...gold, heure: null });
  });

  it('shows each trade in turn, then an empty form for a new one', () => {
    render(<MemoryRouter><Index /></MemoryRouter>);
    click('Modifier le trade');
    fireEvent.click(dialog().getByRole('button', { name: 'Annuler' }));
    click('Modifier le trade', 1);
    expect(dialog().getByDisplayValue('Range')).toBeInTheDocument();
    fireEvent.click(dialog().getByRole('button', { name: 'Annuler' }));

    click('Nouveau trade');
    expect(numbers()).toEqual(['', '', '', '1', '0.01', '']);
    fireEvent.click(dialog().getByRole('button', { name: 'Ajouter le trade' }));
    expect(addTrade).toHaveBeenCalledTimes(1);
    expect(updateTrade).not.toHaveBeenCalled();
  });

  it('keeps the screenshot when its preview cannot be loaded', async () => {
    createSignedUrl.mockResolvedValue({ data: null });
    render(<MemoryRouter><Index /></MemoryRouter>);
    click('Modifier le trade');
    expect(await dialog().findByText(/Capture enregistrée/)).toBeInTheDocument();
    fireEvent.click(dialog().getByRole('button', { name: 'Modifier' }));
    expect(updateTrade).toHaveBeenCalledWith('gold', expect.objectContaining({ imageUrl: 'alice/1.png' }));
  });
});

describe('trade form', () => {
  it('gives every field and button a name', () => {
    render(<MemoryRouter><Index /></MemoryRouter>);
    click('Modifier le trade');
    const controls = screen.getByRole('dialog').querySelectorAll('input:not([aria-hidden]), textarea, button');
    expect(controls.length).toBeGreaterThan(20);
    controls.forEach(control => expect(control).toHaveAccessibleName());
    expect(dialog().getByLabelText('Stop Loss')).toHaveValue(2660);
    expect(dialog().getByLabelText('Note avant trade')).toHaveValue('Analyse H4');
  });
});

describe('adding a trade', () => {
  it('proposes the local day at the time the form is used, not when the app was opened', () => {
    vi.useFakeTimers({ now: new Date(2026, 11, 22, 23, 50), toFake: ['Date'] });
    try {
      render(<MemoryRouter><Index /></MemoryRouter>);
      vi.setSystemTime(new Date(2026, 11, 23, 0, 30));
      click('Nouveau trade');
      expect(dialog().getByDisplayValue('2026-12-23')).toBeInTheDocument();
      fireEvent.click(dialog().getByRole('button', { name: 'Ajouter le trade' }));
      expect(addTrade).toHaveBeenCalledWith(expect.objectContaining({ date: '2026-12-23', heure: null }));
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('R multiple', () => {
  const [ENTRY, STOP, TARGET, , , R] = [0, 1, 2, 3, 4, 5];
  const type = (index: number, value: string) =>
    fireEvent.change(dialog().getAllByRole('spinbutton')[index], { target: { value } });
  const save = () => fireEvent.click(dialog().getByRole('button', { name: /Ajouter le trade|Modifier/ }));

  it('is calculated from the prices of a new trade', () => {
    render(<MemoryRouter><Index /></MemoryRouter>);
    click('Nouveau trade');
    type(ENTRY, '1.085');
    type(STOP, '1.08');
    type(TARGET, '1.0975');
    expect(numbers()[R]).toBe('2.5');
    save();
    expect(addTrade).toHaveBeenCalledWith(expect.objectContaining({ rMultiple: 2.5 }));
  });

  it('keeps what was typed, and offers the calculation', () => {
    render(<MemoryRouter><Index /></MemoryRouter>);
    click('Nouveau trade');
    type(R, '1.2');
    type(ENTRY, '100');
    type(STOP, '90');
    type(TARGET, '130');
    expect(numbers()[R]).toBe('1.2');
    fireEvent.click(dialog().getByRole('button', { name: 'Utiliser le calcul : +3.00R' }));
    expect(numbers()[R]).toBe('3');
  });

  it('is not recalculated when a saved trade is edited', () => {
    render(<MemoryRouter><Index /></MemoryRouter>);
    click('Modifier le trade');
    type(TARGET, '2600');
    save();
    expect(updateTrade).toHaveBeenCalledWith('gold', expect.objectContaining({ takeProfit: 2600, rMultiple: 3.2 }));
  });
});

describe('weekly goals', () => {
  it('counts losses as negative, like the rest of the dashboard', () => {
    const today = format(new Date(), 'yyyy-MM-dd');
    trades.splice(0, trades.length, ...['1', '2'].map(id => ({ ...euro, id, date: today, resultat: 'Perte' as const, rMultiple: 1 })));
    render(<MemoryRouter><Index /></MemoryRouter>);
    expect(screen.getByText('-2.0R')).toBeInTheDocument();
    expect(screen.getByText('-2R / 3R')).toBeInTheDocument();
  });
});

describe('deleting a trade', () => {
  it('asks for confirmation first', () => {
    render(<MemoryRouter><Index /></MemoryRouter>);
    click('Supprimer le trade');
    expect(screen.getByRole('alertdialog')).toHaveTextContent('XAUUSD Sell du');
    click('Annuler');
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(deleteTrade).not.toHaveBeenCalled();

    click('Supprimer le trade');
    click('Supprimer');
    expect(deleteTrade).toHaveBeenCalledExactlyOnceWith('gold');
  });
});

describe('premium tools', () => {
  const openStats = async () => {
    rpc.mockResolvedValue({
      data: { enabled: true, is_admin: false, expires_at: null, price: 5, currency: 'USD', days: 30, tools: ['stats', 'pdf'] },
      error: null,
    });
    render(<MemoryRouter><Index /></MemoryRouter>);
    fireEvent.mouseDown(screen.getByRole('tab', { name: 'Statistiques' }), { button: 0 });
    await screen.findByText('Statistiques avancées : outil Premium');
  };

  it('are for sale on the site', async () => {
    await openStats();
    expect(screen.getByRole('button', { name: /Débloquer pour 5/ })).toBeInTheDocument();
  });

  it('are neither for sale nor priced in the Android app', async () => {
    vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(true);
    await openStats();
    fireEvent.mouseDown(screen.getByRole('tab', { name: 'Journal' }), { button: 0 });
    click('Export PDF');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.body).not.toHaveTextContent(/Débloquer|Mobile Money|\$|paiement/i);
  });
});

describe('premium in the Android app, once Google Play sells it', () => {
  it('shows the price of Google Play, never Mobile Money', async () => {
    vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(true);
    billing.isBillingSupported.mockResolvedValue({ isBillingSupported: true });
    billing.getProduct.mockResolvedValue({ product: { priceString: '4,99 $US' } });
    billing.getPurchases.mockResolvedValue({ purchases: [] });
    rpc.mockResolvedValue({
      data: { enabled: true, is_admin: false, expires_at: null, price: 5, currency: 'USD', days: 30, tools: ['stats'] }, error: null,
    });
    render(<MemoryRouter><Index /></MemoryRouter>);
    fireEvent.mouseDown(screen.getByRole('tab', { name: 'Statistiques' }), { button: 0 });
    fireEvent.click(await screen.findByRole('button', { name: 'Débloquer pour 4,99 $US' }));
    expect(await screen.findByRole('button', { name: 'Payer 4,99 $US avec Google Play' })).toBeInTheDocument();
    expect(document.body).not.toHaveTextContent(/Mobile Money|M-Pesa/);
  });
});

describe('the journal', () => {
  it('finds trades by the words of their notes, whatever the accents, and by result', () => {
    render(<MemoryRouter><Index /></MemoryRouter>);
    fireEvent.mouseDown(screen.getByRole('tab', { name: 'Journal' }), { button: 0 });
    const shown = () => screen.queryAllByRole('button', { name: /^Ouvrir/ }).map(b => b.getAttribute('aria-label')!.split(' ')[1]);
    expect(shown()).toEqual(['XAUUSD', 'EURUSD']);
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'LECON h4' } });
    expect(shown()).toEqual(['XAUUSD']);
    click('Pertes');
    expect(shown()).toEqual([]);
    click('Effacer les filtres');
    expect(shown()).toEqual(['XAUUSD', 'EURUSD']);
  });
});

describe('the position calculator', () => {
  it('fills a new trade with its figures, once', async () => {
    render(<MemoryRouter><Index /></MemoryRouter>);
    fireEvent.click(screen.getByRole('button', { name: /^Taille de position/ }));
    fireEvent.change(await screen.findByLabelText("Prix d'entrée"), { target: { value: '2645' } });
    fireEvent.change(screen.getByLabelText('Stop loss'), { target: { value: '2650' } });
    expect(dialog().getByText('0,02 lot')).toBeInTheDocument();
    click('Noter ce trade');
    await waitFor(() => expect(numbers()).toEqual(['2645', '2650', '', '1', '0.02', '']));
    expect(dialog().getAllByRole('combobox').map(b => b.textContent)).toContain('Sell');

    fireEvent.click(dialog().getByRole('button', { name: 'Annuler' }));
    click('Nouveau trade');
    expect(numbers()[0]).toBe('');
  });
});

describe('a new user', () => {
  it('is welcomed instead of being told that a trade is missing', () => {
    trades.length = 0;
    render(<MemoryRouter><Index /></MemoryRouter>);
    expect(screen.getByRole('link', { name: /Comment ça marche/ })).toHaveAttribute('href', '/aide');
    click('Mon premier trade');
    expect(dialog().getByText('Nouveau Trade')).toBeInTheDocument();
  });
});

describe('live markets', () => {
  it('stay loaded behind the other tabs, so that drawings are not lost', async () => {
    render(<MemoryRouter><Index /></MemoryRouter>);
    const openTab = (name: string) => fireEvent.mouseDown(screen.getByRole('tab', { name }), { button: 0 });
    expect(document.querySelector('iframe')).toBeNull();
    openTab('Marchés');
    await waitFor(() => expect(document.querySelector('iframe')).not.toBeNull());
    const chart = document.querySelector('iframe');
    expect(screen.getByRole('link', { name: /Investing\.com/ })).toHaveAttribute('href', 'https://fr.investing.com/economic-calendar/');
    openTab('Journal');
    expect(document.querySelector('iframe')).toBe(chart);
  });
});
