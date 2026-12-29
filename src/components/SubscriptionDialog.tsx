import { useCallback, useEffect, useState } from 'react';
import { Copy } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import {
  billingError, fetchMyPayments, fetchPaymentAccounts, formatPrice, hasSubscription, PAYMENT_STATUS, submitPayment,
  type Access, type Payment, type PaymentAccount,
} from '@/services/billing';
import OnlinePayment from '@/components/OnlinePayment';
import PromoCodeForm from '@/components/PromoCodeForm';
import { fetchOnlineMode, type OnlineMode } from '@/services/onlinePayment';
import { formatDay } from '@/utils/trades';

interface SubscriptionDialogProps {
  userId: string;
  access: Access;
  onClose: () => void;
}

const SubscriptionDialog = ({ userId, access, onClose }: SubscriptionDialogProps) => {
  const { toast } = useToast();
  const [online, setOnline] = useState<OnlineMode>('off');
  const [following, setFollowing] = useState(false);
  const [accounts, setAccounts] = useState<PaymentAccount[] | null>(null);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [operator, setOperator] = useState('');
  const [phone, setPhone] = useState('');
  const [reference, setReference] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [numbers, mine] = await Promise.all([fetchPaymentAccounts(), fetchMyPayments(userId)]);
      const usable = numbers.filter(a => a.active);
      setAccounts(usable);
      setPayments(mine);
      setOperator(current => current || (usable[0]?.operator ?? ''));
    } catch (err) {
      console.error('Payment details failed to load', err);
      setError('Les informations de paiement n\'ont pas pu être chargées. Vérifiez votre connexion.');
    }
  }, [userId]);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => { void fetchOnlineMode().then(setOnline); }, []);

  const copy = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      toast({ title: 'Numéro copié' });
    } catch {
      toast({ title: 'La copie a échoué', description: 'Sélectionnez le numéro pour le copier.', variant: 'destructive' });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    setError(null);
    try {
      await submitPayment(operator, phone, reference);
      setReference('');
      toast({ title: 'Paiement envoyé', description: 'Votre accès s\'ouvrira dès qu\'il aura été vérifié.' });
      await load();
    } catch (err) {
      console.error('Payment report failed', err);
      setError(billingError(err as Error));
    } finally {
      setSending(false);
    }
  };

  const price = formatPrice(access.price, access.currency);

  return (
    <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-gold text-xl">Outils Premium : {price} pour {access.days} jours</DialogTitle>
          <DialogDescription>
            {hasSubscription(access)
              ? `Votre accès est ouvert jusqu'au ${formatDay(access.expires_at!)}. Un nouveau paiement ajoute ${access.days} jours.`
              : `Paiement par ${online === 'off' ? '' : 'carte ou '}Mobile Money, sans renouvellement automatique.`}
          </DialogDescription>
        </DialogHeader>

        {online !== 'off' && (
          <section className="space-y-3">
            <h3 className="font-semibold">Payer en ligne : accès ouvert tout de suite</h3>
            <OnlinePayment price={price} cards={access.currency === 'USD'} test={online === 'test'} onPaid={() => void load()} onFollow={setFollowing} />
            {!following && accounts && accounts.length > 0 && <p className="border-t border-border pt-4 text-sm text-muted-foreground">Ou envoyez l'argent vous-même : votre accès s'ouvrira après vérification.</p>}
          </section>
        )}

        {!following && accounts && accounts.length > 0 && (
          <>
            <section className="space-y-2">
              <h3 className="font-semibold">1. Envoyez {price} à l'un de ces numéros</h3>
              <ul className="space-y-2">
                {accounts.map(a => (
                  <li key={a.operator} className="flex items-center justify-between gap-3 rounded-lg border border-border bg-secondary p-3">
                    <div className="min-w-0">
                      <p className="text-xs text-muted-foreground">{a.operator} · {a.holder}</p>
                      <p className="font-mono font-semibold break-all">{a.phone}</p>
                    </div>
                    <Button type="button" variant="ghost" size="icon" aria-label={`Copier le numéro ${a.operator}`} onClick={() => copy(a.phone)}>
                      <Copy className="w-4 h-4" />
                    </Button>
                  </li>
                ))}
              </ul>
            </section>

            <form onSubmit={handleSubmit} className="space-y-3">
              <h3 className="font-semibold">2. Indiquez votre transaction</h3>
              <div>
                <Label htmlFor="payment-operator">Opérateur utilisé</Label>
                <Select value={operator} onValueChange={setOperator}>
                  <SelectTrigger id="payment-operator" className="bg-secondary border-border"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {accounts.map(a => <SelectItem key={a.operator} value={a.operator}>{a.operator}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="payment-phone">Votre numéro Mobile Money</Label>
                <Input id="payment-phone" type="tel" autoComplete="tel" required value={phone} onChange={e => setPhone(e.target.value)} className="bg-secondary border-border" />
              </div>
              <div>
                <Label htmlFor="payment-reference">Référence de la transaction</Label>
                <Input id="payment-reference" required autoComplete="off" value={reference} onChange={e => setReference(e.target.value)} aria-describedby="payment-reference-help" className="bg-secondary border-border" />
                <p id="payment-reference-help" className="mt-1 text-xs text-muted-foreground">Elle figure dans le SMS de confirmation de votre opérateur.</p>
              </div>
              <Button type="submit" disabled={sending} className="w-full gradient-gold text-primary-foreground font-semibold">
                {sending ? 'Envoi...' : "J'ai payé"}
              </Button>
            </form>
          </>
        )}

        {accounts?.length === 0 && <p className="text-muted-foreground">Le paiement n'est pas disponible pour le moment.</p>}
        {!accounts && !error && <p className="text-muted-foreground">Chargement...</p>}
        {error && <p role="alert" className="text-sm text-loss-light">{error}</p>}
        {error && !accounts && <Button variant="outline" className="border-border" onClick={load}>Réessayer</Button>}

        {!following && <PromoCodeForm onDone={onClose} />}

        {payments.length > 0 && (
          <section className="space-y-2">
            <h3 className="font-semibold">Vos derniers paiements</h3>
            <ul className="space-y-1 text-sm">
              {payments.map(p => (
                <li key={p.id} className="flex flex-wrap justify-between gap-x-3">
                  <span className="text-muted-foreground break-all">{formatDay(p.created_at)} · {p.operator} · {p.reference}</span>
                  <span className={PAYMENT_STATUS[p.status]?.className}>
                    {PAYMENT_STATUS[p.status]?.label}{p.note && ` : ${p.note}`}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default SubscriptionDialog;
