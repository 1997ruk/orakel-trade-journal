import { describe, expect, it } from 'vitest';
import type { Trade } from '@/types/trade';
import { toCsv, tradesToCsv } from './csv';
import { computeInsights } from './insights';
import { positionSize } from './positionSize';

let day = 0;
const trade = (r: number, change: Partial<Trade> = {}): Trade => ({
  id: String(++day), date: `2026-12-${String(day % 28 + 1).padStart(2, '0')}`, heure: null, actif: 'XAUUSD', setup: 'OB', direction: 'Buy',
  prixEntree: 1, stopLoss: 1, takeProfit: 1, risquePourcentage: 1, taillePosition: 0.1, resultat: r > 0 ? 'Gain' : 'Perte',
  rMultiple: Math.abs(r), tradeRespecte: true, emotion: 'Discipline', noteAvant: '', noteApres: '', imageUrl: null, tags: [], ...change,
} as Trade);

describe('position size', () => {
  const base = { capital: 1000, riskPercent: 1 };

  it('makes the stop cost the chosen share of the capital', () => {
    // 10 $ of risk: 20 pips at 10 $ a pip and per lot, then 5 $ of gold at 100 ounces per lot
    expect(positionSize({ ...base, asset: 'EURUSD', entry: 1.1, stop: 1.098 })).toEqual({ risk: 10, lots: 0.05 });
    expect(positionSize({ ...base, asset: 'XAUUSD', entry: 2650, stop: 2645 })).toEqual({ risk: 10, lots: 0.02 });
  });

  it('converts the yens of USD/JPY', () => {
    // 0.5 yen on 100 000 dollars is 50 000 yens, or 333.33 $ at 150
    expect(positionSize({ ...base, capital: 100_000, asset: 'USDJPY', entry: 150.5, stop: 150 })?.lots).toBe(3);
  });

  it('never rounds up: the loss stays within what was accepted', () => {
    expect(positionSize({ ...base, asset: 'XAUUSD', entry: 2650, stop: 2647 })?.lots).toBe(0.03); // 0.0333
    expect(positionSize({ ...base, capital: 100, asset: 'XAUUSD', entry: 2650, stop: 2640 })?.lots).toBe(0);
  });

  it('works for a sale, and waits for usable figures', () => {
    expect(positionSize({ ...base, asset: 'EURUSD', entry: 1.1, stop: 1.102 })?.lots).toBe(0.05);
    expect(positionSize({ ...base, asset: 'EURUSD', entry: 1.1, stop: 1.1 })).toBeNull();
    expect(positionSize({ ...base, asset: 'EURUSD', entry: 0, stop: 1.1 })).toBeNull();
    expect(positionSize({ ...base, capital: NaN, asset: 'EURUSD', entry: 1.2, stop: 1.1 })).toBeNull();
  });
});

describe('insights', () => {
  const ids = (trades: Trade[]) => computeInsights(trades).map(i => i.id);

  it('says nothing from a handful of trades', () => {
    expect(ids([trade(-1), trade(-1), trade(-1), trade(-1)])).toEqual([]);
  });

  it('shows what leaving the plan costs, and the best setup', () => {
    const off = { tradeRespecte: false, setup: 'FVG' };
    const found = computeInsights([trade(-1, off), trade(-1, off), trade(2), trade(1), trade(-1), trade(2)]);
    expect(found.map(i => i.id)).toEqual(['plan', 'setup']);
    expect(found[0].text).toContain('-1.0R par trade hors plan, contre +1.0R');
    expect(found[1].title).toBe('OB, votre meilleur setup');
  });

  it('does not blame the plan when leaving it paid', () => {
    const off = { tradeRespecte: false };
    expect(ids([trade(-1), trade(-1), trade(-1), trade(3, off), trade(3, off)])).not.toContain('plan');
  });

  it('warns of losses in a row, counted from the last trade', () => {
    const at = (date: string, r: number) => trade(r, { date });
    expect(ids([at('2026-11-01', 1), at('2026-11-02', 1), at('2026-11-03', -1), at('2026-11-04', -1), at('2026-11-05', -1)])).toContain('streak');
    expect(ids([at('2026-11-01', -1), at('2026-11-02', -1), at('2026-11-03', -1), at('2026-11-04', 1), at('2026-11-05', 1)])).not.toContain('streak');
  });
});

describe('spreadsheet', () => {
  it('writes decimal commas and signed R', () => {
    const [, row] = tradesToCsv([trade(-1.5, { risquePourcentage: 0.5, tags: ['A+', 'Londres'] })]).split('\r\n');
    expect(row).toContain(';0,5;0,1;"Perte";-1,5;"Oui"');
    expect(row).toContain('"A+, Londres"');
  });

  it('keeps quotes, and never lets typed text run as a formula', () => {
    expect(toCsv(['a'], [['dit "oui"; puis non'], ['=HYPERLINK("x")'], ['+1'], [null]])).toBe('\uFEFF"a"\r\n"dit ""oui""; puis non"\r\n"\'=HYPERLINK(""x"")"\r\n"\'+1"\r\n""\r\n');
  });
});
