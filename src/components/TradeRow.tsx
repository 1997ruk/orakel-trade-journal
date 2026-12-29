import { AlertCircle, ArrowDownRight, ArrowUpRight, ImageIcon, Pencil, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { Trade } from '@/types/trade';
import { formatDay, formatR, signedR } from '@/utils/trades';

interface TradeRowProps {
  trade: Trade;
  onEdit: (trade: Trade) => void;
  onDelete: (trade: Trade) => void;
}

/** One trade. The whole line opens it: on a phone, a small pencil is hard to hit. */
const TradeRow = ({ trade, onEdit, onDelete }: TradeRowProps) => {
  const isGain = trade.resultat === 'Gain';
  const Arrow = trade.direction === 'Buy' ? ArrowUpRight : ArrowDownRight;

  return (
    <div className="flex items-center gap-1 rounded-2xl border border-border bg-card pr-1.5 transition-colors hover:border-gold/30 sm:pr-3">
      <button type="button" onClick={() => onEdit(trade)} aria-label={`Ouvrir ${trade.actif} du ${formatDay(trade.date)}`} className="flex min-w-0 flex-1 items-center gap-3 rounded-2xl p-3 text-left sm:gap-4 sm:p-4">
        <span aria-hidden="true" className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl', isGain ? 'bg-[hsl(var(--gain)/0.16)] text-profit' : 'bg-loss/15 text-loss')}>
          <Arrow className="h-5 w-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2">
            <span className="font-semibold">{trade.actif}</span>
            <span className="text-sm text-muted-foreground">{trade.direction}</span>
            {trade.imageUrl && <ImageIcon className="h-3.5 w-3.5 shrink-0 text-gold/80" aria-label="Avec capture" />}
          </span>
          <span className="block truncate text-sm text-muted-foreground">{formatDay(trade.date, 'dd/MM')}{trade.heure && ` ${trade.heure}`} · {trade.setup}<span className="hidden sm:inline"> · {trade.emotion}</span></span>
        </span>
        <span className="hidden gap-1.5 lg:flex">
          {trade.tags?.slice(0, 2).map(tag => <Badge key={tag} variant="outline" className="border-border font-normal text-muted-foreground">{tag}</Badge>)}
        </span>
        <span className="shrink-0 text-right">
          <span className={cn('block text-lg font-bold tabular-nums', isGain ? 'text-profit' : 'text-loss')}>{formatR(signedR(trade))}</span>
          {!trade.tradeRespecte && <span className="flex items-center justify-end gap-1 text-xs text-loss-light"><AlertCircle className="h-3 w-3" /> hors plan</span>}
        </span>
      </button>
      <Button variant="ghost" size="icon" aria-label="Modifier le trade" onClick={() => onEdit(trade)} className="hidden h-10 w-10 rounded-full text-muted-foreground hover:text-gold sm:inline-flex"><Pencil className="h-4 w-4" /></Button>
      <Button variant="ghost" size="icon" aria-label="Supprimer le trade" onClick={() => onDelete(trade)} className="h-10 w-10 rounded-full text-muted-foreground hover:text-loss-light"><Trash2 className="h-4 w-4" /></Button>
    </div>
  );
};

export default TradeRow;
