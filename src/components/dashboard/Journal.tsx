import { useMemo, useState } from 'react';
import { BookOpen, FileDown, Lock, Search, X } from 'lucide-react';
import TradeRow from '@/components/TradeRow';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { ACTIFS, SETUPS, type Trade } from '@/types/trade';
import { formatR, signedR, sortNewestFirst } from '@/utils/trades';

type Result = 'all' | 'Gain' | 'Perte' | 'off-plan';
const RESULTS: Record<Result, string> = { all: 'Tous', Gain: 'Gains', Perte: 'Pertes', 'off-plan': 'Hors plan' };
const EMPTY = { text: '', date: '', actif: 'all', setup: 'all', result: 'all' as Result };

/** Upper case and accents do not matter in a search. */
const plain = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

interface JournalProps {
  trades: Trade[];
  pdfLocked: boolean;
  onExportPdf: () => void;
  onEdit: (trade: Trade) => void;
  onDelete: (trade: Trade) => void;
}

const Journal = ({ trades, pdfLocked, onExportPdf, onEdit, onDelete }: JournalProps) => {
  const [filters, setFilters] = useState(EMPTY);
  const set = (change: Partial<typeof EMPTY>) => setFilters(f => ({ ...f, ...change }));
  const filtering = JSON.stringify(filters) !== JSON.stringify(EMPTY);

  const shown = useMemo(() => {
    const words = plain(filters.text).split(/\s+/).filter(Boolean);
    return sortNewestFirst(trades).filter(t => {
      if (filters.actif !== 'all' && t.actif !== filters.actif) return false;
      if (filters.setup !== 'all' && t.setup !== filters.setup) return false;
      if (filters.date && t.date !== filters.date) return false;
      if (filters.result === 'off-plan' ? t.tradeRespecte : filters.result !== 'all' && t.resultat !== filters.result) return false;
      const text = plain([t.actif, t.setup, t.emotion, t.noteAvant, t.noteApres, ...t.tags].join(' '));
      return words.every(word => text.includes(word));
    });
  }, [trades, filters]);
  const total = shown.reduce((sum, t) => sum + signedR(t), 0);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-3xl font-bold">Journal</h2>
        <Button variant="outline" onClick={onExportPdf} title={pdfLocked ? 'Export PDF (Premium)' : 'Export PDF'} className="gap-2 rounded-full border-border">
          {pdfLocked ? <Lock className="h-4 w-4 text-gold" /> : <FileDown className="h-4 w-4 text-gold" />} Export PDF
        </Button>
      </div>

      <div className="space-y-3">
        <div className="relative">
          <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input type="search" value={filters.text} onChange={e => set({ text: e.target.value })} placeholder="Chercher dans vos notes, tags, setups" aria-label="Chercher un trade" className="h-12 rounded-full border-border bg-card pl-11" />
        </div>
        <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
          <div role="group" aria-label="Résultat" className="flex shrink-0 gap-2">
            {(Object.keys(RESULTS) as Result[]).map(r => (
              <button key={r} type="button" aria-pressed={filters.result === r} onClick={() => set({ result: r })} className={cn('h-10 shrink-0 rounded-full border px-4 text-sm', filters.result === r ? 'border-gold/50 bg-gold/10 text-gold' : 'border-border text-muted-foreground hover:text-foreground')}>{RESULTS[r]}</button>
            ))}
          </div>
          <Select value={filters.actif} onValueChange={actif => set({ actif })}>
            <SelectTrigger aria-label="Filtrer par actif" className="h-10 w-auto shrink-0 gap-2 rounded-full border-border bg-transparent px-4"><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value="all">Tous les actifs</SelectItem>{ACTIFS.map(a => <SelectItem key={a} value={a}>{a}</SelectItem>)}</SelectContent>
          </Select>
          <Select value={filters.setup} onValueChange={setup => set({ setup })}>
            <SelectTrigger aria-label="Filtrer par setup" className="h-10 w-auto shrink-0 gap-2 rounded-full border-border bg-transparent px-4"><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value="all">Tous les setups</SelectItem>{SETUPS.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
          </Select>
          <Input type="date" value={filters.date} onChange={e => set({ date: e.target.value })} aria-label="Filtrer par date" className="h-10 w-auto shrink-0 rounded-full border-border bg-transparent px-4" />
        </div>
      </div>

      {trades.length > 0 && (
        <p aria-live="polite" className="flex items-center gap-3 text-sm text-muted-foreground">
          <span>{shown.length} trade{shown.length > 1 ? 's' : ''} · <strong className={cn('tabular-nums', total >= 0 ? 'text-profit' : 'text-loss')}>{formatR(total)}</strong></span>
          {filtering && <button type="button" onClick={() => setFilters(EMPTY)} className="flex items-center gap-1 text-gold hover:underline"><X className="h-3.5 w-3.5" /> Effacer les filtres</button>}
        </p>
      )}

      {shown.length === 0 ? (
        <div className="panel py-16 text-center">
          <BookOpen className="mx-auto mb-3 h-10 w-10 text-gold/70" />
          <p className="text-muted-foreground">{trades.length === 0 ? 'Votre premier trade apparaîtra ici.' : 'Aucun trade ne correspond à ces filtres.'}</p>
        </div>
      ) : <div className="space-y-2">{shown.map(t => <TradeRow key={t.id} trade={t} onEdit={onEdit} onDelete={onDelete} />)}</div>}
    </div>
  );
};

export default Journal;
