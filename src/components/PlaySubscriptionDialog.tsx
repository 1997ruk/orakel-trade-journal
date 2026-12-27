import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { hasSubscription, PREMIUM_TOOLS, type Access } from '@/services/billing';
import { buyPremium, type PlayProduct } from '@/services/playBilling';
import { formatDay } from '@/utils/trades';

interface PlaySubscriptionDialogProps {
  userId: string;
  access: Access;
  product: PlayProduct;
  onClose: () => void;
}

/** Buying the Premium access in the Android app: Google Play takes the payment. */
const PlaySubscriptionDialog = ({ userId, access, product, onClose }: PlaySubscriptionDialogProps) => {
  const { toast } = useToast();
  const [buying, setBuying] = useState(false);
  const [error, setError] = useState(false);

  const handleBuy = async () => {
    setBuying(true);
    setError(false);
    try {
      const result = await buyPremium(userId);
      if (result === 'cancelled') return;
      toast(result === 'paid'
        ? { title: 'Paiement reçu', description: 'Vos outils Premium sont ouverts.' }
        : { title: 'Paiement en attente', description: "Votre accès s'ouvrira dès que Google aura reçu le paiement." });
      onClose();
    } catch (err) {
      console.error('Google Play purchase failed', err);
      setError(true);
    } finally {
      setBuying(false);
    }
  };

  return (
    <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-gold text-xl">Accès Premium : {product.priceString} pour {access.days} jours</DialogTitle>
          <DialogDescription>
            {hasSubscription(access)
              ? `Votre accès est ouvert jusqu'au ${formatDay(access.expires_at!)}. Un nouvel achat ajoute ${access.days} jours.`
              : 'Un seul paiement, sans renouvellement automatique.'}
          </DialogDescription>
        </DialogHeader>
        <ul className="list-disc space-y-1 pl-5 text-sm">
          {access.tools.map(t => <li key={t}>{PREMIUM_TOOLS[t]}</li>)}
        </ul>
        {error && (
          <p role="alert" className="text-sm text-loss-light">
            L'achat n'a pas pu être confirmé. Si vous avez été débité, votre accès s'ouvrira de lui-même à la prochaine
            ouverture de l'application avec une connexion.
          </p>
        )}
        <Button onClick={handleBuy} disabled={buying} className="w-full gradient-gold text-primary-foreground font-semibold">
          {buying ? 'Paiement en cours...' : `Payer ${product.priceString} avec Google Play`}
        </Button>
      </DialogContent>
    </Dialog>
  );
};

export default PlaySubscriptionDialog;
