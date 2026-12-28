import { useState, useEffect } from 'react';
import { WifiOff, RefreshCw, Check, AlertCircle } from 'lucide-react';
import { getSyncStatus, onSyncStatusChange, type SyncState } from '@/services/syncService';

const config: Record<SyncState, { icon: React.ReactNode; label: string; className: string }> = {
  'auth-required': {
    icon: <AlertCircle className="w-3.5 h-3.5" />,
    label: 'Connexion requise',
    className: 'bg-muted text-muted-foreground',
  },
  offline: {
    icon: <WifiOff className="w-3.5 h-3.5" />,
    label: 'Hors ligne',
    className: 'bg-muted text-muted-foreground',
  },
  syncing: {
    icon: <RefreshCw className="w-3.5 h-3.5 animate-spin" />,
    label: 'Synchronisation...',
    className: 'bg-accent/20 text-accent',
  },
  synced: {
    icon: <Check className="w-3.5 h-3.5" />,
    label: 'Synchronisé',
    className: 'bg-profit/20 text-profit',
  },
  error: {
    icon: <AlertCircle className="w-3.5 h-3.5" />,
    label: 'Erreur sync',
    className: 'bg-loss/20 text-loss-light',
  },
};

export default function SyncIndicator() {
  const [{ state, pending }, setStatus] = useState(getSyncStatus);

  useEffect(() => onSyncStatusChange(setStatus), []);

  const c = config[state];
  // During a sync the count changes with each trade sent: show it once the sync has stopped
  const waiting = state === 'syncing' ? 0 : pending;
  const label = waiting > 0 ? `${c.label} · ${waiting} en attente` : c.label;

  return (
    <div
      role="status"
      title={label}
      className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium whitespace-nowrap ${c.className}`}
    >
      {c.icon}
      {waiting > 0 && <span className="sm:hidden" aria-hidden="true">{waiting}</span>}
      <span className="sr-only sm:not-sr-only">{label}</span>
    </div>
  );
}
