import { useEffect, useState } from 'react';
import { fetchPlayProduct, redeemWaitingPurchases, type PlayProduct } from '@/services/playBilling';

/**
 * In the Android app: what Google Play sells, if anything. Also finishes purchases left halfway,
 * then calls `onRedeemed`.
 */
export function usePlayProduct(userId: string | undefined, onRedeemed: () => void) {
  const [product, setProduct] = useState<PlayProduct | null>(null);

  useEffect(() => { void fetchPlayProduct().then(setProduct); }, []);

  useEffect(() => {
    if (!userId || !product) return;
    const finish = () => {
      if (document.hidden) return;
      redeemWaitingPurchases(userId).then(
        found => { if (found) onRedeemed(); },
        err => console.error('A purchase is still waiting', err), // tried again next time
      );
    };
    finish();
    document.addEventListener('visibilitychange', finish);
    window.addEventListener('online', finish);
    return () => {
      document.removeEventListener('visibilitychange', finish);
      window.removeEventListener('online', finish);
    };
  }, [userId, product, onRedeemed]);

  return product;
}
