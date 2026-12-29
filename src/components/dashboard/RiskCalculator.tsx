import { useState } from 'react';
import NumberInput from '@/components/NumberInput';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ACTIFS, type Trade } from '@/types/trade';
import { positionSize, VARIES } from '@/utils/positionSize';

const KEY = 'orakel:calculator';

function readSettings(): { capital: number; riskPercent: number } {
  try {
    const { capital, riskPercent } = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    if (capital > 0 && riskPercent > 0) return { capital, riskPercent };
  } catch { /* unusable: start over */ }
  return { capital: 1000, riskPercent: 1 };
}

interface RiskCalculatorProps {
  onClose: () => void;
  /** Goes on to a new trade filled with these figures. */
  onUse: (trade: Partial<Trade>) => void;
}

/** How many lots to take for a given loss at the stop. */
const RiskCalculator = ({ onClose, onUse }: RiskCalculatorProps) => {
  const [asset, setAsset] = useState<string>('XAUUSD');
  const [{ capital, riskPercent }, setSettings] = useState(readSettings);
  const [entry, setEntry] = useState(0);
  const [stop, setStop] = useState(0);
  const position = positionSize({ asset, capital, riskPercent, entry, stop });

  const update = (change: Partial<{ capital: number; riskPercent: number }>) => {
    const next = { capital, riskPercent, ...change };
    setSettings(next);
    localStorage.setItem(KEY, JSON.stringify(next));
  };
  const field = (id: string, label: string, value: number, onValueChange: (v: number) => void) => (
    <div className="space-y-1.5">
      <Label htmlFor={`calc-${id}`}>{label}</Label>
      <NumberInput id={`calc-${id}`} step="any" min={0} value={value} onValueChange={onValueChange} className="h-11 border-border bg-secondary" />
    </div>
  );

  return (
    <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent className="max-h-[92vh] max-w-md overflow-y-auto border-border bg-card">
        <DialogHeader>
          <DialogTitle>Taille de position</DialogTitle>
          <DialogDescription>Combien de lots prendre pour ne risquer que ce que vous avez décidé.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="calc-asset">Actif</Label>
            <Select value={asset} onValueChange={setAsset}>
              <SelectTrigger id="calc-asset" className="h-11 border-border bg-secondary"><SelectValue /></SelectTrigger>
              <SelectContent>{ACTIFS.map(a => <SelectItem key={a} value={a}>{a}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {field('capital', 'Capital ($)', capital, v => update({ capital: v }))}
            {field('risk', 'Risque (%)', riskPercent, v => update({ riskPercent: v }))}
            {field('entry', "Prix d'entrée", entry, setEntry)}
            {field('stop', 'Stop loss', stop, setStop)}
          </div>
          <div aria-live="polite" className="rounded-2xl bg-secondary p-4">
            {position ? (
              <div className="flex items-end justify-between gap-3">
                <div>
                  <p className="text-sm text-muted-foreground">Taille à prendre</p>
                  <p className="text-3xl font-bold tabular-nums text-gold">{position.lots.toLocaleString('fr-FR', { minimumFractionDigits: 2 })} lot{position.lots >= 2 ? 's' : ''}</p>
                </div>
                <p className="text-right text-sm text-muted-foreground">Perte au stop<br /><strong className="tabular-nums text-foreground">{position.risk.toLocaleString('fr-FR', { maximumFractionDigits: 2 })} $</strong></p>
              </div>
            ) : <p className="text-sm text-muted-foreground">Entrez votre prix d'entrée et votre stop.</p>}
            {position?.lots === 0 && <p className="mt-2 text-sm text-loss-light">Le stop est trop loin pour ce capital : même 0,01 lot dépasserait votre risque.</p>}
          </div>
          {VARIES.includes(asset) && <p className="text-xs text-muted-foreground">Calculé pour 1 $ par point et par lot. Vérifiez la valeur d'un lot chez votre courtier : elle varie pour cet actif.</p>}
          <Button
            disabled={!position || position.lots === 0}
            onClick={() => onUse({ actif: asset, prixEntree: entry, stopLoss: stop, risquePourcentage: riskPercent, taillePosition: position!.lots, direction: entry > stop ? 'Buy' : 'Sell' })}
            className="gradient-gold h-12 w-full rounded-full font-semibold text-primary-foreground"
          >
            Noter ce trade
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default RiskCalculator;
