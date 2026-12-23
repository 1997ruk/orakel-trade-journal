import { useState, useEffect, useCallback } from 'react';
import { useAuth } from './useAuth';
import { getLocalGoals, putLocalGoals } from '@/services/indexedDB';
import { fullSync, onSyncStatusChange } from '@/services/syncService';

export interface WeeklyGoals {
  trades_target: number;
  winrate_target: number;
  r_target: number;
}

const DEFAULTS: WeeklyGoals = { trades_target: 5, winrate_target: 60, r_target: 3 };

export function useWeeklyGoals() {
  const { user } = useAuth();
  const [goals, setGoals] = useState<WeeklyGoals>(DEFAULTS);
  const [loading, setLoading] = useState(true);

  const loadLocal = useCallback(async (userId: string) => {
    const local = await getLocalGoals(userId);
    if (local) {
      setGoals({
        trades_target: local.trades_target,
        winrate_target: local.winrate_target,
        r_target: local.r_target,
      });
    }
    setLoading(false);
  }, []);

  // Goals are sent and fetched by the same sync as the trades: show what it stored
  useEffect(() => {
    if (!user) return;
    loadLocal(user.id);
    return onSyncStatusChange(({ state }) => {
      if (state !== 'syncing') loadLocal(user.id);
    });
  }, [user, loadLocal]);

  const saveGoals = useCallback(async (g: WeeklyGoals) => {
    if (!user) return;
    setGoals(g);
    await putLocalGoals({
      user_id: user.id,
      ...g,
      sync_status: 'pending',
      updated_at: Date.now(),
    });
    await fullSync(user.id);
  }, [user]);

  return { goals, loading, saveGoals };
}
