import { useState, useEffect, useCallback, useMemo } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { Trade } from '@/types/trade';
import { computeStats } from '@/utils/computeStats';
import { getAllLocalTrades, recordLocalChange, type LocalTrade } from '@/services/indexedDB';
import { supabase } from '@/integrations/supabase/client';
import { startAutoSync, fullSync, onSyncStatusChange } from '@/services/syncService';

function toTrade(lt: LocalTrade): Trade {
  return {
    id: lt.id,
    date: lt.date,
    heure: lt.heure,
    createdAt: lt.created_at,
    actif: lt.actif,
    setup: lt.setup,
    direction: lt.direction as Trade['direction'],
    prixEntree: lt.prix_entree,
    stopLoss: lt.stop_loss,
    takeProfit: lt.take_profit,
    risquePourcentage: lt.risque_pourcentage,
    taillePosition: lt.taille_position,
    resultat: lt.resultat as Trade['resultat'],
    rMultiple: lt.r_multiple,
    tradeRespecte: lt.trade_respecte,
    emotion: lt.emotion as Trade['emotion'],
    noteAvant: lt.note_avant || '',
    noteApres: lt.note_apres || '',
    imageUrl: lt.image_url,
    tags: lt.tags || [],
  };
}

export function useTrades() {
  const { user, sessionReady } = useAuth();
  const [trades, setTrades] = useState<Trade[]>([]);
  const [loading, setLoading] = useState(true);

  const loadLocal = useCallback(async () => {
    if (!user) { setTrades([]); setLoading(false); return; }
    const local = await getAllLocalTrades(user.id);
    setTrades(local.map(toTrade));
    setLoading(false);
  }, [user]);

  // Start auto-sync and load from IndexedDB
  useEffect(() => {
    if (!user) { setTrades([]); setLoading(false); return; }

    loadLocal();

    // Show what a sync brought, and what another tab may have changed in the meantime
    const stopListening = onSyncStatusChange(({ state }) => { if (state !== 'syncing') void loadLocal(); });
    const onVisible = () => { if (!document.hidden) void loadLocal(); };
    document.addEventListener('visibilitychange', onVisible);
    const stopSync = startAutoSync(user.id, sessionReady);

    return () => {
      stopSync();
      stopListening();
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [user, sessionReady, loadLocal]);

  const addTrade = useCallback(async (trade: Omit<Trade, 'id'>) => {
    if (!user) return;
    const id = crypto.randomUUID();
    const localTrade: LocalTrade = {
      id,
      user_id: user.id,
      date: trade.date,
      heure: trade.heure || undefined,
      created_at: new Date().toISOString(),
      actif: trade.actif,
      setup: trade.setup,
      direction: trade.direction,
      prix_entree: trade.prixEntree,
      stop_loss: trade.stopLoss,
      take_profit: trade.takeProfit,
      risque_pourcentage: trade.risquePourcentage,
      taille_position: trade.taillePosition,
      resultat: trade.resultat,
      r_multiple: trade.rMultiple,
      trade_respecte: trade.tradeRespecte,
      emotion: trade.emotion,
      note_avant: trade.noteAvant,
      note_apres: trade.noteApres,
      image_url: trade.imageUrl || null,
      tags: trade.tags || [],
      sync_status: 'pending',
    };

    await recordLocalChange({
      id: crypto.randomUUID(),
      user_id: user.id,
      type: 'insert',
      trade_id: id,
      data: localTrade,
      timestamp: Date.now(),
    });

    // Optimistic UI update
    setTrades(prev => [toTrade(localTrade), ...prev]);

    // Try immediate sync
    fullSync(user.id).then(loadLocal);
  }, [user, loadLocal]);

  const updateTrade = useCallback(async (id: string, updates: Partial<Trade>) => {
    if (!user) return;

    const dbUpdates: Partial<LocalTrade> = {};
    if (updates.date !== undefined) dbUpdates.date = updates.date;
    if (updates.heure !== undefined) dbUpdates.heure = updates.heure || null;
    if (updates.actif !== undefined) dbUpdates.actif = updates.actif;
    if (updates.setup !== undefined) dbUpdates.setup = updates.setup;
    if (updates.direction !== undefined) dbUpdates.direction = updates.direction;
    if (updates.prixEntree !== undefined) dbUpdates.prix_entree = updates.prixEntree;
    if (updates.stopLoss !== undefined) dbUpdates.stop_loss = updates.stopLoss;
    if (updates.takeProfit !== undefined) dbUpdates.take_profit = updates.takeProfit;
    if (updates.risquePourcentage !== undefined) dbUpdates.risque_pourcentage = updates.risquePourcentage;
    if (updates.taillePosition !== undefined) dbUpdates.taille_position = updates.taillePosition;
    if (updates.resultat !== undefined) dbUpdates.resultat = updates.resultat;
    if (updates.rMultiple !== undefined) dbUpdates.r_multiple = updates.rMultiple;
    if (updates.tradeRespecte !== undefined) dbUpdates.trade_respecte = updates.tradeRespecte;
    if (updates.emotion !== undefined) dbUpdates.emotion = updates.emotion;
    if (updates.noteAvant !== undefined) dbUpdates.note_avant = updates.noteAvant;
    if (updates.noteApres !== undefined) dbUpdates.note_apres = updates.noteApres;
    if (updates.imageUrl !== undefined) dbUpdates.image_url = updates.imageUrl;
    if (updates.tags !== undefined) dbUpdates.tags = updates.tags;

    await recordLocalChange({
      id: crypto.randomUUID(),
      user_id: user.id,
      type: 'update',
      trade_id: id,
      data: dbUpdates,
      timestamp: Date.now(),
    });

    // Optimistic
    setTrades(prev => prev.map(t => t.id === id ? { ...t, ...updates } : t));

    fullSync(user.id).then(loadLocal);
  }, [user, loadLocal]);

  const deleteTrade = useCallback(async (id: string) => {
    if (!user) return;
    const image = trades.find(t => t.id === id)?.imageUrl;

    await recordLocalChange({
      id: crypto.randomUUID(),
      user_id: user.id,
      type: 'delete',
      trade_id: id,
      timestamp: Date.now(),
    });

    setTrades(prev => prev.filter(t => t.id !== id));

    fullSync(user.id).then(loadLocal);
    // Without a network, the image stays until the account is deleted
    if (image) void supabase.storage.from('trade-screenshots').remove([image]);
  }, [user, trades, loadLocal]);

  const stats = useMemo(() => computeStats(trades), [trades]);

  return { trades, stats, loading, addTrade, updateTrade, deleteTrade };
}
