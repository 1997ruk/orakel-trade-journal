import type { Product, Transaction } from '@capgo/native-purchases';
import { supabase } from '@/integrations/supabase/client';
import { isNativeApp } from '@/lib/nativeApp';

/** The product created in the Play Console. Also written in supabase/functions/verify-play-purchase/google.ts. */
const PRODUCT = 'acces_premium';

export type PlayProduct = Pick<Product, 'priceString'>;
export type PurchaseResult = 'paid' | 'pending' | 'cancelled';

// Loaded on demand: the site never needs it
const billing = () => import('@capgo/native-purchases');

/** The Premium access as sold by Google Play here, or null where it is not: nothing is offered then. */
export async function fetchPlayProduct(): Promise<PlayProduct | null> {
  if (!isNativeApp()) return null;
  try {
    const { NativePurchases, PURCHASE_TYPE } = await billing();
    if (!(await NativePurchases.isBillingSupported()).isBillingSupported) return null;
    const { product } = await NativePurchases.getProduct({ productIdentifier: PRODUCT, productType: PURCHASE_TYPE.INAPP });
    return product;
  } catch (err) {
    console.warn('Google Play sells nothing here', err);
    return null;
  }
}

/** Has the server check the purchase with Google and open the access. */
async function redeem(purchaseToken: string): Promise<'paid' | 'pending'> {
  const { data, error } = await supabase.functions.invoke('verify-play-purchase', { body: { purchaseToken } });
  if (error) throw error;
  return data.state;
}

const isPurchased = (t: Transaction) => t.productIdentifier === PRODUCT && t.purchaseState === '1';

/**
 * Opens the access for purchases that were paid but not reported: the network failed, the app was
 * closed, or the money was paid later in cash. Returns whether there was one.
 */
export async function redeemWaitingPurchases(userId: string): Promise<boolean> {
  if (!isNativeApp()) return false;
  const { NativePurchases, PURCHASE_TYPE } = await billing();
  const { purchases } = await NativePurchases.getPurchases({ productType: PURCHASE_TYPE.INAPP, appAccountToken: userId });
  const tokens = purchases.filter(isPurchased).flatMap(t => t.purchaseToken ?? []);
  for (const token of tokens) await redeem(token);
  return tokens.length > 0;
}

export async function buyPremium(userId: string): Promise<PurchaseResult> {
  const { NativePurchases, PURCHASE_TYPE } = await billing();
  let purchase: Transaction;
  try {
    purchase = await NativePurchases.purchaseProduct({
      productIdentifier: PRODUCT,
      productType: PURCHASE_TYPE.INAPP,
      // Google keeps who bought, and the server checks it
      appAccountToken: userId,
      // The server closes the purchase, once the access is open
      autoAcknowledgePurchases: false,
    });
  } catch (err) {
    const { code, message } = err as { code?: string; message?: string };
    if (/pending/i.test(`${code} ${message}`)) return 'pending';
    if (/cancel/i.test(`${code} ${message}`)) return 'cancelled';
    throw err;
  }
  if (!purchase.purchaseToken) throw new Error('Google Play gave no purchase token');
  return redeem(purchase.purchaseToken);
}
