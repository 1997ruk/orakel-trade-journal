/** Units of the asset in one lot, at most brokers. */
const LOT: Record<string, number> = {
  EURUSD: 100_000, GBPUSD: 100_000, USDJPY: 100_000, XAUUSD: 100, BTCUSD: 1, NAS100: 1, US30: 1, SP500: 1,
};
/** Lots of these differ from one broker to another. */
export const VARIES = ['BTCUSD', 'NAS100', 'US30', 'SP500'];

export interface PositionInput {
  asset: string;
  capital: number;
  riskPercent: number;
  entry: number;
  stop: number;
}

export interface Position {
  /** Dollars lost if the stop is hit. */
  risk: number;
  /** Rounded down to 0.01, so that the loss never goes over what was accepted. */
  lots: number;
}

/** How much to trade so that hitting the stop costs the chosen share of the capital, in dollars. */
export function positionSize({ asset, capital, riskPercent, entry, stop }: PositionInput): Position | null {
  const distance = Math.abs(entry - stop);
  if (!(capital > 0 && riskPercent > 0 && entry > 0 && stop > 0 && distance > 0) || !LOT[asset]) return null;
  const risk = capital * riskPercent / 100;
  // The profit of a pair such as USD/JPY is in yens: bring it back to dollars
  const lossPerLot = distance * LOT[asset] / (asset === 'USDJPY' ? stop : 1);
  return { risk, lots: Math.floor(risk / lossPerLot * 100 + 1e-9) / 100 };
}
