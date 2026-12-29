import type { Trade } from '@/types/trade';
import { signedR, sortNewestFirst } from './trades';

type Cell = string | number | null | undefined;

/** A spreadsheet runs a cell that starts with one of these: text typed by someone must not. */
const cell = (value: Cell) => {
  if (typeof value === 'number') return String(value).replace('.', ',');
  const text = String(value ?? '');
  return `"${(/^[=+\-@\t\r]/.test(text) ? `'${text}` : text).replace(/"/g, '""')}"`;
};

/** Opens as is in a French Excel: semicolons, decimal commas, and the mark that tells accents. */
export const toCsv = (header: string[], rows: Cell[][]) => `\uFEFF${[header, ...rows].map(row => row.map(cell).join(';')).join('\r\n')}\r\n`;

export const tradesToCsv = (trades: Trade[]) => toCsv(
  ['Date', 'Heure', 'Actif', 'Setup', 'Direction', 'Entrée', 'Stop', 'Objectif', 'Risque %', 'Taille', 'Résultat', 'R', 'Plan respecté', 'Émotion', 'Note avant', 'Note après', 'Tags'],
  sortNewestFirst(trades).map(t => [
    t.date, t.heure, t.actif, t.setup, t.direction, t.prixEntree, t.stopLoss, t.takeProfit, t.risquePourcentage, t.taillePosition,
    t.resultat, signedR(t), t.tradeRespecte ? 'Oui' : 'Non', t.emotion, t.noteAvant, t.noteApres, t.tags.join(', '),
  ]),
);
