import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { canUse, fetchAccess, readCachedAccess, type Access, type PremiumTool } from '@/services/billing';

const REFRESH_INTERVAL_MS = 5 * 60 * 1000;

export type ToolState = 'open' | 'locked' | 'checking' | 'unknown';

/** What the signed-in user has paid for. */
export function useAccess() {
  const { user, sessionReady } = useAuth();
  const userId = user?.id;
  const [access, setAccess] = useState<Access | null>(() => (userId ? readCachedAccess(userId) : null));
  const [failed, setFailed] = useState(false);

  const refresh = useCallback(async () => {
    if (!userId || sessionReady === false) return;
    try {
      setAccess(await fetchAccess(userId));
      setFailed(false);
    } catch (err) {
      console.error('Access check failed', err); // keep what is known, for instance offline
      setFailed(true);
    }
  }, [userId, sessionReady]);

  // A payment is approved from another device: look again when the user comes back
  useEffect(() => {
    void refresh();
    const onVisible = () => { if (!document.hidden) void refresh(); };
    window.addEventListener('online', refresh);
    document.addEventListener('visibilitychange', onVisible);
    const interval = setInterval(refresh, REFRESH_INTERVAL_MS);
    return () => {
      window.removeEventListener('online', refresh);
      document.removeEventListener('visibilitychange', onVisible);
      clearInterval(interval);
    };
  }, [refresh]);

  const stateOf = (tool: PremiumTool): ToolState => {
    if (access) return canUse(access, tool) ? 'open' : 'locked';
    return failed ? 'unknown' : 'checking';
  };

  return { access, failed, stateOf, refresh };
}
