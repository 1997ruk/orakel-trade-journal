import { useCallback, useEffect, useRef, useState } from 'react';
import { useToast } from '@/hooks/use-toast';
import { billingError } from '@/services/billing';
import { isNotInstalled } from '@/services/community';

export type Failure = boolean | 'not-installed';

/** Loads what an admin screen shows, and runs its changes. `onChange` tells the rest of the app. */
export function useAdminData<T>(fetchData: () => Promise<T>, onChange?: () => void) {
  const { toast } = useToast();
  const [data, setData] = useState<T | null>(null);
  const [failed, setFailed] = useState<Failure>(false);
  const fetchRef = useRef(fetchData);

  const load = useCallback(async () => {
    try {
      setData(await fetchRef.current());
      setFailed(false);
    } catch (err) {
      console.error('Admin data failed to load', err);
      setFailed(isNotInstalled(err) ? 'not-installed' : true);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  /** Runs a change, says how it went, and shows the result. */
  const run = useCallback(async (change: () => Promise<void>, done: string) => {
    try {
      await change();
      toast({ title: done });
    } catch (err) {
      console.error('Admin change failed', err);
      toast({ title: 'Erreur', description: billingError(err as Error), variant: 'destructive' });
    }
    await load();
    onChange?.();
  }, [load, onChange, toast]);

  return { data, failed, load, run };
}
