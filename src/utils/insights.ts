import type { Trade } from '@/types/trade';
import { formatR, signedR, sortNewestFirst } from './trades';

export interface Insight {
  id: 'plan' | 'setup' | 'emotion' | 'streak';
  tone: 'good' | 'warning';
  title: string;
  text: string;
}

const average = (trades: Trade[]) => trades.reduce((sum, t) => sum + signedR(t), 0) / trades.length;
const perTrade = (r: number) => `${formatR(r)} par trade`;

function groups(trades: Trade[], key: (t: Trade) => string, min: number) {
  const map = new Map<string, Trade[]>();
  trades.forEach(t => map.set(key(t), [...(map.get(key(t)) ?? []), t]));
  return [...map].filter(([, list]) => list.length >= min).map(([name, list]) => ({ name, count: list.length, r: average(list) }));
}

/**
 * What the trades say, the most useful first. Says nothing from a handful of trades: a pattern
 * seen twice is chance.
 */
export function computeInsights(trades: Trade[]): Insight[] {
  if (trades.length < 5) return [];
  const insights: Insight[] = [];

  let losses = 0;
  for (const t of sortNewestFirst(trades)) { if (t.resultat === 'Gain') break; losses++; }
  if (losses >= 3) insights.push({
    id: 'streak', tone: 'warning', title: `${losses} pertes de suite`,
    text: "Relisez vos dernières notes avant d'ouvrir une nouvelle position.",
  });

  const inPlan = trades.filter(t => t.tradeRespecte);
  const outOfPlan = trades.filter(t => !t.tradeRespecte);
  if (inPlan.length >= 3 && outOfPlan.length >= 2) {
    const [inside, outside] = [average(inPlan), average(outOfPlan)];
    if (inside > outside) insights.push({
      id: 'plan', tone: 'warning', title: 'Sortir du plan vous coûte',
      text: `${perTrade(outside)} hors plan, contre ${perTrade(inside)} quand vous le suivez.`,
    });
  } else if (trades.length >= 10 && outOfPlan.length === 0) insights.push({
    id: 'plan', tone: 'good', title: 'Discipline parfaite', text: `Vos ${trades.length} trades respectent votre plan.`,
  });

  const emotion = groups(trades.filter(t => t.emotion !== 'Discipline'), t => t.emotion, 2).sort((a, b) => a.r - b.r)[0];
  if (emotion && emotion.r < 0) insights.push({
    id: 'emotion', tone: 'warning', title: `${emotion.name} : prudence`, text: `${perTrade(emotion.r)} sur ${emotion.count} trades pris dans cet état.`,
  });

  const setup = groups(trades, t => t.setup, 3).sort((a, b) => b.r - a.r)[0];
  if (setup && setup.r > 0) insights.push({
    id: 'setup', tone: 'good', title: `${setup.name}, votre meilleur setup`, text: `${perTrade(setup.r)} en moyenne sur ${setup.count} trades.`,
  });

  return insights.slice(0, 3);
}
