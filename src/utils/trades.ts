import { format, isSameDay, isValid, parseISO } from 'date-fns';
import type { Trade } from '@/types/trade';

// Rules shared by every screen, so that they all show the same figures.

// --- Result ---

/** R won or lost. The result gives the sign: a loss counts as negative however R was typed. */
export function signedR(trade: Pick<Trade, 'resultat' | 'rMultiple'>): number {
  const r = Math.abs(trade.rMultiple);
  return trade.resultat === 'Gain' || r === 0 ? r : -r;
}

export function formatR(r: number, digits = 1): string {
  return `${r > 0 ? '+' : ''}${r.toFixed(digits)}R`;
}

/**
 * R given by the prices, for a trade closed at its target or at its stop. Null when a price
 * is missing, or on the wrong side of the entry.
 */
export function plannedR(
  trade: Pick<Trade, 'direction' | 'prixEntree' | 'stopLoss' | 'takeProfit' | 'resultat'>,
): number | null {
  const { prixEntree, stopLoss, takeProfit } = trade;
  const side = trade.direction === 'Buy' ? 1 : -1;
  const risk = (prixEntree - stopLoss) * side;
  if (!prixEntree || !stopLoss || risk <= 0) return null;
  if (trade.resultat === 'Perte') return -1;
  const reward = (takeProfit - prixEntree) * side;
  if (!takeProfit || reward <= 0) return null;
  return Math.round((reward / risk) * 100) / 100;
}

// --- Dates ---

// A trade's date is a calendar day (YYYY-MM-DD). `new Date('2026-12-22')` reads it as midnight
// UTC, which is still December 21 in America: parseISO reads it as a local day.

export function todayISO(): string {
  return format(new Date(), 'yyyy-MM-dd');
}

export function tradeDay(trade: Pick<Trade, 'date'>): Date {
  return parseISO(trade.date);
}

export function formatDay(date: string, pattern = 'dd/MM/yyyy'): string {
  const day = parseISO(date);
  return isValid(day) ? format(day, pattern) : '-'; // format() throws on an invalid date
}

// --- Order ---

/** Time of the trade within its day, or the time it was recorded if that was the same day. */
function timeOfDay(trade: Trade): string {
  if (trade.heure) return trade.heure;
  if (!trade.createdAt) return '';
  const recorded = parseISO(trade.createdAt);
  return isSameDay(recorded, tradeDay(trade)) ? format(recorded, 'HH:mm:ss') : '';
}

/** Sorts from oldest to newest. Drawdown and streaks depend on this order. */
export function compareTrades(a: Trade, b: Trade): number {
  const byDay = a.date.localeCompare(b.date);
  if (byDay !== 0) return byDay;
  const byTime = timeOfDay(a).localeCompare(timeOfDay(b));
  if (byTime !== 0) return byTime;
  return Date.parse(a.createdAt ?? '') - Date.parse(b.createdAt ?? '') || a.id.localeCompare(b.id);
}

export const sortOldestFirst = (trades: Trade[]) => [...trades].sort(compareTrades);
export const sortNewestFirst = (trades: Trade[]) => [...trades].sort((a, b) => compareTrades(b, a));
