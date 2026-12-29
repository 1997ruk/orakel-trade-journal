import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { redeemPromoCode, type PromoResult } from '@/services/community';

const REFUSALS: Record<Exclude<PromoResult['result'], 'ok'>, string> = {
  unknown_code: "Ce code n'existe pas ou n'est plus valable.",
  already_used: 'Vous avez déjà utilisé ce code.',
  used_up: 'Ce code a déjà servi à toutes les personnes prévues.',
  too_many_attempts: 'Trop de codes essayés. Réessayez dans une heure.',
};

/** Free days of Premium. On the site only: Google Play does not allow it in the Android app. */
const PromoCodeForm = ({ onDone }: { onDone: () => void }) => {
  const { toast } = useToast();
  const [code, setCode] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    setError(null);
    try {
      const answer = await redeemPromoCode(code);
      if (answer.result === 'ok') {
        toast({ title: `${answer.days} jour${answer.days > 1 ? 's' : ''} de Premium offert${answer.days > 1 ? 's' : ''}`, description: 'Votre accès est ouvert.' });
        onDone();
      } else setError(REFUSALS[answer.result]);
    } catch (err) {
      console.error('Promo code failed', err);
      setError("Le code n'a pas pu être vérifié. Vérifiez votre connexion, puis réessayez.");
    } finally {
      setSending(false);
    }
  };

  return (
    <details className="border-t border-border pt-4">
      <summary className="cursor-pointer text-sm text-gold">J'ai un code promo</summary>
      <form onSubmit={handleSubmit} className="mt-3 flex gap-2">
        <Input aria-label="Code promo" value={code} onChange={e => setCode(e.target.value.toUpperCase())} autoComplete="off" required maxLength={30} className="border-border bg-secondary font-mono" />
        <Button type="submit" variant="outline" disabled={sending} className="shrink-0 border-border">Utiliser</Button>
      </form>
      {error && <p role="alert" className="mt-2 text-sm text-loss-light">{error}</p>}
    </details>
  );
};

export default PromoCodeForm;
