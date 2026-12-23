import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { Trade } from '@/types/trade';
import Index from './Index';

const { addTrade, updateTrade, deleteTrade, trades, createSignedUrl } = vi.hoisted(() => ({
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
vi.mock('@/integrations/supabase/client', () => ({ supabase: { storage: { from: () => ({ createSignedUrl }) } } }));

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
const numbers = () => dialog().getAllByRole('spinbutton').map(input => (input as HTMLInputElement).valueAsNumber);

beforeEach(() => {
  vi.clearAllMocks();
  createSignedUrl.mockResolvedValue({ data: { signedUrl: 'https://signed/1.png' } });
  trades.splice(0, trades.length, gold, euro);
});
afterEach(cleanup);

describe('editing a trade', () => {
  it("opens with the trade's values and saves them unchanged", async () => {
    render(<Index />);
    click('Modifier le trade');
    expect(numbers()).toEqual([2650.5, 2660, 2620, 0.5, 0.3, 3.2]);
    await waitFor(() => expect(dialog().getByRole('img')).toHaveAttribute('src', 'https://signed/1.png'));

    fireEvent.click(dialog().getByRole('button', { name: 'Modifier' }));
    expect(updateTrade).toHaveBeenCalledWith('gold', gold);
  });

  it('shows each trade in turn, then an empty form for a new one', () => {
    render(<Index />);
    click('Modifier le trade');
    fireEvent.click(dialog().getByRole('button', { name: 'Annuler' }));
    click('Modifier le trade', 1);
    expect(dialog().getByDisplayValue('Range')).toBeInTheDocument();
    fireEvent.click(dialog().getByRole('button', { name: 'Annuler' }));

    click('Nouveau Trade');
    expect(numbers()).toEqual([0, 0, 0, 1, 0.01, 0]);
    fireEvent.click(dialog().getByRole('button', { name: 'Ajouter le trade' }));
    expect(addTrade).toHaveBeenCalledTimes(1);
    expect(updateTrade).not.toHaveBeenCalled();
  });

  it('keeps the screenshot when its preview cannot be loaded', async () => {
    createSignedUrl.mockResolvedValue({ data: null });
    render(<Index />);
    click('Modifier le trade');
    expect(await dialog().findByText(/Capture enregistrée/)).toBeInTheDocument();
    fireEvent.click(dialog().getByRole('button', { name: 'Modifier' }));
    expect(updateTrade).toHaveBeenCalledWith('gold', expect.objectContaining({ imageUrl: 'alice/1.png' }));
  });
});

describe('deleting a trade', () => {
  it('asks for confirmation first', () => {
    render(<Index />);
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
