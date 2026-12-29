import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Loader2, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  checkOnlinePayment, forgetPayment, ONLINE_METHODS, onlinePaymentError, startOnlinePayment,
  type OnlineMethod, type PaymentStatus,
} from '@/services/onlinePayment';

const CHECK_EVERY_MS = 4000;
const GIVE_UP_MS = 3 * 60 * 1000;

interface OnlinePaymentProps {
  price: string;
  /** Cards are charged in dollars only. */
  cards: boolean;
  test: boolean;
  onPaid: () => void;
  /** A payment is being followed: nothing else should be offered meanwhile. */
  onFollow?: (following: boolean) => void;
}

/** Paying by Mobile Money, confirmed on the phone, or by card, on the page of MaishaPay. */
const OnlinePayment = ({ price, cards, test, onPaid, onFollow }: OnlinePaymentProps) => {
  const [method, setMethod] = useState<OnlineMethod>('MPESA');
  const [form, setForm] = useState({ phone: '', firstName: '', lastName: '', address: '', city: 'Kinshasa' });
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [payment, setPayment] = useState<{ id: string; status: PaymentStatus | 'slow' } | null>(null);
  const paid = useRef(onPaid);
  paid.current = onPaid;

  const methods = ONLINE_METHODS.filter(m => cards || !m.card);
  const isCard = ONLINE_METHODS.find(m => m.id === method)!.card;
  const following = payment?.status === 'pending' ? payment.id : null;

  // The customer answers on their phone: ask regularly what became of the payment
  useEffect(() => {
    if (!following) return;
    const giveUpAt = Date.now() + GIVE_UP_MS;
    let timer: ReturnType<typeof setTimeout>;
    let active = true;
    const check = async () => {
      const status = await checkOnlinePayment(following).then(r => r.status, () => 'pending' as const);
      if (!active) return;
      if (status === 'pending' && Date.now() < giveUpAt) { timer = setTimeout(check, CHECK_EVERY_MS); return; }
      setPayment({ id: following, status: status === 'pending' ? 'slow' : status });
      if (status !== 'pending') forgetPayment();
      if (status === 'paid') paid.current();
    };
    timer = setTimeout(check, CHECK_EVERY_MS);
    return () => { active = false; clearTimeout(timer); };
  }, [following]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    setError(null);
    try {
      const { id, page } = await startOnlinePayment({ method, ...form });
      if (page) { window.location.assign(page); return; } // stays on "sending" until the page changes
      setPayment({ id, status: 'pending' });
      onFollow?.(true);
    } catch (err) {
      console.error('Online payment not started', err);
      setError(onlinePaymentError(err));
    }
    setSending(false);
  };

  const field = (key: keyof typeof form, label: string, props: React.ComponentProps<typeof Input> = {}) => (
    <div>
      <Label htmlFor={`online-${key}`}>{label}</Label>
      <Input id={`online-${key}`} required minLength={2} maxLength={100} value={form[key]} onChange={e => setForm(f => ({ ...f, [key]: e.target.value }))} className="bg-secondary border-border" {...props} />
    </div>
  );

  if (payment) return (
    <div role="status" className="space-y-3 rounded-lg border border-border bg-secondary p-4 text-center">
      {payment.status === 'pending' && (
        <>
          <Loader2 className="mx-auto h-8 w-8 animate-spin text-gold" />
          <p className="font-semibold">Confirmez sur votre téléphone</p>
          <p className="text-sm text-muted-foreground">Une demande de {price} va s'afficher. Entrez votre code PIN Mobile Money sur le téléphone, jamais ici.</p>
        </>
      )}
      {payment.status === 'paid' && (
        <>
          <CheckCircle2 className="mx-auto h-8 w-8 text-profit" />
          <p className="font-semibold">{test ? 'Essai réussi' : 'Paiement reçu'}</p>
          <p className="text-sm text-muted-foreground">{test ? "Aucun argent n'a été débité et aucun accès n'a été ouvert." : 'Vos outils Premium sont ouverts.'}</p>
        </>
      )}
      {payment.status === 'failed' && (
        <>
          <XCircle className="mx-auto h-8 w-8 text-loss-light" />
          <p className="font-semibold">Paiement refusé ou annulé</p>
          <p className="text-sm text-muted-foreground">Vérifiez votre solde, puis réessayez.</p>
        </>
      )}
      {payment.status === 'slow' && (
        <>
          <p className="font-semibold">Toujours en attente</p>
          <p className="text-sm text-muted-foreground">Si vous avez confirmé, ne payez pas une deuxième fois : votre accès s'ouvrira dès que l'opérateur aura répondu.</p>
        </>
      )}
      {(payment.status === 'failed' || payment.status === 'slow' || (payment.status === 'paid' && test)) && (
        <Button variant="outline" size="sm" className="border-border" onClick={() => {
          setPayment(payment.status === 'slow' ? { ...payment, status: 'pending' } : null);
          if (payment.status !== 'slow') onFollow?.(false);
        }}>
          {payment.status === 'slow' ? 'Vérifier encore' : 'Recommencer'}
        </Button>
      )}
    </div>
  );

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <div>
        <Label htmlFor="online-method">Moyen de paiement</Label>
        <Select value={method} onValueChange={m => setMethod(m as OnlineMethod)}>
          <SelectTrigger id="online-method" className="bg-secondary border-border"><SelectValue /></SelectTrigger>
          <SelectContent>{methods.map(m => <SelectItem key={m.id} value={m.id}>{m.label}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      {isCard && (
        <>
          <div className="grid grid-cols-2 gap-3">
            {field('firstName', 'Prénom', { autoComplete: 'given-name' })}
            {field('lastName', 'Nom', { autoComplete: 'family-name' })}
          </div>
          {field('address', 'Adresse', { autoComplete: 'street-address' })}
          {field('city', 'Ville', { autoComplete: 'address-level2' })}
        </>
      )}
      {field('phone', isCard ? 'Votre téléphone' : 'Votre numéro Mobile Money', { type: 'tel', autoComplete: 'tel', placeholder: '0812345678' })}
      {isCard && <p className="text-xs text-muted-foreground">Vous entrerez votre carte sur la page sécurisée de MaishaPay. Nous ne voyons jamais son numéro.</p>}
      {error && <p role="alert" className="text-sm text-loss-light">{error}</p>}
      <Button type="submit" disabled={sending} className="w-full gradient-gold text-primary-foreground font-semibold">
        {sending ? 'Un instant...' : test ? `Essayer de payer ${price}` : `Payer ${price}`}
      </Button>
    </form>
  );
};

export default OnlinePayment;
