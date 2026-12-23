import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Trade } from '@/types/trade';
import { computeAdvancedStats } from './advancedStats';
import { DEFAULT_CONFIG, runBacktest } from './backtest';
import { computeStats, filterByPeriod } from './computeStats';
import { journalRows } from './exportPdf';
import { formatDay, formatR, plannedR, signedR, sortOldestFirst, todayISO } from './trades';

const trade = (id: string, changes: Partial<Trade> = {}): Trade => ({
  id, date: '2026-12-22', actif: 'EURUSD', setup: 'OB', direction: 'Buy', prixEntree: 1, stopLoss: 1, takeProfit: 1,
  risquePourcentage: 1, taillePosition: 1, resultat: 'Gain', rMultiple: 1, tradeRespecte: true, emotion: 'Discipline',
  noteAvant: '', noteApres: '', imageUrl: null, tags: [], ...changes,
});
const loss = (id: string, changes: Partial<Trade> = {}) => trade(id, { resultat: 'Perte', ...changes });
const ids = (trades: Trade[]) => trades.map(t => t.id).join('');

describe('result in R', () => {
  it.each([
    ['Gain', 2, 2], ['Gain', -2, 2], ['Perte', 1, -1], ['Perte', -1, -1], ['Perte', 0, 0],
  ] as const)('%s typed as %d counts as %d', (resultat, rMultiple, expected) => {
    expect(signedR({ resultat, rMultiple })).toBe(expected);
  });

  it('is the same in every calculation, whichever sign was typed', () => {
    const trades = [trade('a', { rMultiple: 3 }), loss('b', { rMultiple: 1 }), loss('c', { rMultiple: -1 })];
    expect(computeStats(trades)).toMatchObject({ profitNetR: 1, profitTotalR: 3, perteTotaleR: 2 });
    expect(computeAdvancedStats(trades).performanceBySetup[0].totalR).toBe(1);
    expect(runBacktest(trades, DEFAULT_CONFIG).totalR).toBe(1);
  });

  it('shows its sign, also in the PDF', () => {
    expect([2, -1, 0].map(r => formatR(r))).toEqual(['+2.0R', '-1.0R', '0.0R']);
    expect(journalRows([loss('a', { rMultiple: 1, heure: '09:15' })])[0].slice(0, 6))
      .toEqual(['22/12/2026 09:15', 'EURUSD', 'OB', 'Buy', 'Perte', '-1.0R']);
  });
});

describe('R given by the prices', () => {
  const planned = (direction: 'Buy' | 'Sell', prixEntree: number, stopLoss: number, takeProfit: number, resultat: 'Gain' | 'Perte' = 'Gain') =>
    plannedR({ direction, prixEntree, stopLoss, takeProfit, resultat });

  it('is the reward divided by the risk, or -1 at the stop', () => {
    expect(planned('Buy', 1.085, 1.08, 1.0975)).toBe(2.5);
    expect(planned('Sell', 2650, 2660, 2620)).toBe(3);
    expect(planned('Sell', 2650, 2660, 2620, 'Perte')).toBe(-1);
    expect(planned('Buy', 100, 90, 0, 'Perte')).toBe(-1);
  });

  it('is unknown when a price is missing or on the wrong side', () => {
    expect(planned('Buy', 0, 0, 0)).toBeNull();
    expect(planned('Buy', 100, 0, 120)).toBeNull();
    expect(planned('Buy', 100, 90, 0)).toBeNull();
    expect(planned('Buy', 100, 110, 120)).toBeNull();
    expect(planned('Buy', 100, 90, 95)).toBeNull();
    expect(planned('Buy', 100, 100, 120)).toBeNull();
  });
});

describe('backtest', () => {
  it('stays consistent with no capital, or a risk out of range', () => {
    expect(runBacktest([trade('a')], { ...DEFAULT_CONFIG, capitalInitial: 0 })).toMatchObject({ capitalFinal: 0, roi: 0 });
    expect(runBacktest([loss('a')], { ...DEFAULT_CONFIG, risquePct: 500 }).capitalFinal).toBe(0);
    expect(runBacktest([trade('a')], { ...DEFAULT_CONFIG, risquePct: -5 }).capitalFinal).toBe(10000);
  });
});

describe('order of trades', () => {
  it('follows the day, then the time', () => {
    const trades = [
      trade('b', { heure: '14:00' }), trade('a', { date: '2026-12-23', heure: '08:00' }),
      trade('c', { heure: '09:30' }), trade('d', { date: '2026-12-21', heure: '18:00' }),
    ];
    expect(ids(sortOldestFirst(trades))).toBe('dcba');
  });

  it('uses the recording time for trades recorded the same day', () => {
    const at = (h: number) => new Date(2026, 11, 22, h).toISOString();
    const trades = [trade('c', { createdAt: at(16) }), trade('b', { heure: '12:00', createdAt: at(20) }), trade('a', { createdAt: at(10) })];
    expect(ids(sortOldestFirst(trades))).toBe('abc');
  });

  it('uses the recording order for trades added on a later day', () => {
    const trades = ['2026-12-24T10:00:02+00:00', '2026-12-24T10:00:01.123456+00:00', '2026-12-24T10:00:03Z'];
    expect(ids(sortOldestFirst(trades.map((createdAt, i) => trade('bac'[i], { createdAt }))))).toBe('abc');
  });

  it('gives the same drawdown and streaks however the trades are stored', () => {
    const day = [
      trade('e', { rMultiple: 2, heure: '09:00' }), loss('a', { heure: '10:00' }), trade('d', { rMultiple: 2, heure: '11:00' }),
      loss('b', { heure: '12:00' }), loss('c', { heure: '13:00' }),
    ];
    for (const trades of [day, [...day].reverse(), [day[1], day[3], day[4], day[0], day[2]]]) {
      expect(computeAdvancedStats(trades)).toMatchObject({ maxDrawdownR: 2, maxLossStreak: 2, maxWinStreak: 1 });
    }
  });
});

describe.each(['Africa/Kinshasa', 'America/New_York', 'Pacific/Auckland'])('dates in %s', (timezone) => {
  const initial = process.env.TZ;
  beforeEach(() => { process.env.TZ = timezone; });
  afterEach(() => {
    if (initial === undefined) delete process.env.TZ;
    else process.env.TZ = initial;
    vi.useRealTimers();
  });

  it('shows the day that was typed', () => {
    expect(formatDay('2026-12-22')).toBe('22/12/2026');
    expect(computeAdvancedStats([trade('a')]).performanceByDay[0].name).toBe('Mardi');
  });

  it.each([[0, 10], [23, 50]])('knows which day it is at %i:%i', (hours, minutes) => {
    vi.useFakeTimers({ now: new Date(2026, 11, 22, hours, minutes) });
    expect(todayISO()).toBe('2026-12-22');
    const lastDays = ['2026-12-15', '2026-12-16', '2026-12-22'].map(date => trade(date, { date }));
    expect(filterByPeriod(lastDays, 'week').map(t => t.date)).toEqual(['2026-12-16', '2026-12-22']);
  });
});

it('does not crash on a trade saved without a date', () => {
  expect(formatDay('')).toBe('-');
});
