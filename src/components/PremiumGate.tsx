import type { ReactNode } from 'react';
import { Lock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { formatPrice, hasSubscription, PREMIUM_TOOLS, type Access, type PremiumTool } from '@/services/billing';
import type { ToolState } from '@/hooks/useAccess';
import { formatDay } from '@/utils/trades';

interface PremiumGateProps {
  tool: PremiumTool;
  state: ToolState;
  access: Access | null;
  /** Missing in the app from Google Play, which sells nothing. */
  onSubscribe?: () => void;
  onRetry: () => void;
  children: ReactNode;
}

/** Shows a tool to those who can use it, and how to get it to the others. */
const PremiumGate = ({ tool, state, access, onSubscribe, onRetry, children }: PremiumGateProps) => {
  if (state === 'checking') return <p className="py-16 text-center text-muted-foreground">Chargement...</p>;

  if (state === 'unknown') return (
    <div className="py-16 text-center space-y-4">
      <p className="text-muted-foreground">Votre accès n'a pas pu être vérifié. Vérifiez votre connexion.</p>
      <Button variant="outline" className="border-border" onClick={onRetry}>Réessayer</Button>
    </div>
  );

  if (state === 'locked' && access) return (
    <div className="mx-auto max-w-lg rounded-lg border border-gold/40 bg-card p-6 sm:p-8 text-center space-y-4">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-gold/15">
        <Lock className="h-6 w-6 text-gold" />
      </div>
      <h2 className="text-xl font-bold">{PREMIUM_TOOLS[tool]} : outil Premium</h2>
      <p className="text-muted-foreground">
        {access.expires_at && `Votre accès s'est terminé le ${formatDay(access.expires_at)}. `}
        {onSubscribe
          ? `Un seul paiement par Mobile Money ouvre tous les outils Premium pendant ${access.days} jours :`
          : "Cet outil n'est pas ouvert sur votre compte."}
      </p>
      {onSubscribe && (
        <>
          <ul className="text-sm">
            {access.tools.map(t => <li key={t}>{PREMIUM_TOOLS[t]}</li>)}
          </ul>
          <Button onClick={onSubscribe} className="gradient-gold text-primary-foreground font-semibold">
            Débloquer pour {formatPrice(access.price, access.currency)}
          </Button>
        </>
      )}
    </div>
  );

  const paid = access?.enabled && access.tools.includes(tool) && !access.is_admin && hasSubscription(access);
  return (
    <>
      {paid && (
        <p className="mb-4 text-sm text-muted-foreground">
          Accès Premium jusqu'au {formatDay(access.expires_at!)}.{' '}
          {onSubscribe && <button type="button" onClick={onSubscribe} className="text-gold hover:underline">Prolonger</button>}
        </p>
      )}
      {children}
    </>
  );
};

export default PremiumGate;
