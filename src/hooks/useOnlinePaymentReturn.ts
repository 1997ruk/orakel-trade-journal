import { useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useToast } from '@/hooks/use-toast';
import { isNativeApp } from '@/lib/nativeApp';
import { checkOnlinePayment, forgetPayment, readRememberedPayment } from '@/services/onlinePayment';

const CHECK_EVERY_MS = 4000;
const CHECKS = 8;

/**
 * Finishes a payment that was left: the customer comes back from the card page, with
 * `?paiement=<id>` in the address, or had closed the site before confirming on the phone.
 */
export function useOnlinePaymentReturn(userId: string | undefined, onPaid: () => void) {
  const { toast } = useToast();
  const [params, setParams] = useSearchParams();
  const returned = params.get('paiement');

  useEffect(() => {
    if (!userId || isNativeApp()) return;
    const id = returned ?? readRememberedPayment();
    if (!id) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout>;

    const follow = async (left: number) => {
      const result = await checkOnlinePayment(id).catch(() => null);
      if (!active) return;
      if ((!result || result.status === 'pending') && left > 1) { timer = setTimeout(() => follow(left - 1), CHECK_EVERY_MS); return; }
      if (returned) setParams(p => { p.delete('paiement'); return p; }, { replace: true });
      if (!result || result.status === 'pending') {
        if (returned) toast({ title: 'Paiement en cours de vérification', description: "Votre accès s'ouvrira dès sa confirmation. Ne payez pas une deuxième fois." });
        return; // looked at again next time
      }
      forgetPayment();
      if (result.status === 'failed') {
        if (returned) toast({ title: 'Paiement refusé ou annulé', description: "Votre accès n'a pas changé.", variant: 'destructive' });
        return;
      }
      toast(result.test
        ? { title: 'Essai réussi', description: "Aucun argent n'a été débité et aucun accès n'a été ouvert." }
        : { title: 'Paiement reçu', description: 'Vos outils Premium sont ouverts.' });
      onPaid();
    };
    void follow(CHECKS);
    return () => { active = false; clearTimeout(timer); };
    // Once for each payment: the rest does not change what is followed
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, returned]);
}
