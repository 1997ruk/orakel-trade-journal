import { useCallback, useEffect, useState } from 'react';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import NumberInput from '@/components/NumberInput';
import { PAYMENT_STATUS } from '@/components/SubscriptionDialog';
import { useToast } from '@/hooks/use-toast';
import {
  billingError, fetchPaymentAccounts, formatPrice, listPayments, OPERATORS, PREMIUM_TOOLS, reviewPayment,
  saveBillingSettings, savePaymentAccount, type Access, type PaymentAccount, type PremiumTool, type ReviewedPayment,
} from '@/services/billing';
import { formatDay } from '@/utils/trades';

interface PaymentsAdminProps {
  access: Access;
  /** The price, the tools or the numbers have changed. */
  onChange: () => void;
}

const Card = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section className="rounded-lg border border-border bg-card p-5 space-y-4">
    <h2 className="text-lg font-semibold">{title}</h2>
    {children}
  </section>
);

/** Checking payments and setting what is sold. The database refuses all of it to non-administrators. */
const PaymentsAdmin = ({ access, onChange }: PaymentsAdminProps) => {
  const { toast } = useToast();
  const [payments, setPayments] = useState<ReviewedPayment[] | null>(null);
  const [accounts, setAccounts] = useState<PaymentAccount[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [review, setReview] = useState<{ payment: ReviewedPayment; approve: boolean } | null>(null);
  const [note, setNote] = useState('');

  const load = useCallback(async () => {
    try {
      const [list, numbers] = await Promise.all([listPayments(), fetchPaymentAccounts()]);
      setPayments(list);
      setAccounts(numbers);
      setFailed(false);
    } catch (err) {
      console.error('Payments failed to load', err);
      setFailed(true);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  /** Runs a change, says how it went, and shows the result. */
  const run = async (change: () => Promise<void>, done: string) => {
    try {
      await change();
      toast({ title: done });
    } catch (err) {
      console.error('Billing change failed', err);
      toast({ title: 'Erreur', description: billingError(err as Error), variant: 'destructive' });
    }
    await load();
    onChange();
  };

  if (failed) return (
    <div className="py-16 text-center space-y-4">
      <p className="text-muted-foreground">Les paiements n'ont pas pu être chargés. Vérifiez votre connexion.</p>
      <Button variant="outline" className="border-border" onClick={load}>Réessayer</Button>
    </div>
  );
  if (!payments || !accounts) return <p className="py-16 text-center text-muted-foreground">Chargement...</p>;

  const pending = payments.filter(p => p.status === 'pending');
  const reviewed = payments.filter(p => p.status !== 'pending');
  const describe = (p: ReviewedPayment) => `${formatPrice(p.amount, p.currency)} · ${p.operator} · ${p.reference}`;

  return (
    <div className="space-y-6">
      <Card title={`Paiements à vérifier (${pending.length})`}>
        {pending.length === 0 && <p className="text-muted-foreground">Aucun paiement en attente.</p>}
        <ul className="space-y-3">
          {pending.map(p => (
            <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-secondary p-4">
              <div className="min-w-0 text-sm">
                <p className="font-semibold break-all">{describe(p)}</p>
                <p className="text-muted-foreground break-all">{p.email} · payé depuis {p.phone} · {formatDay(p.created_at, 'dd/MM/yyyy HH:mm')}</p>
              </div>
              <div className="flex gap-2">
                <Button size="sm" className="gradient-gold text-primary-foreground font-semibold" onClick={() => setReview({ payment: p, approve: true })}>Valider</Button>
                <Button size="sm" variant="outline" className="border-border" onClick={() => { setNote(''); setReview({ payment: p, approve: false }); }}>Refuser</Button>
              </div>
            </li>
          ))}
        </ul>
      </Card>

      <Card title="Numéros pour recevoir l'argent">
        <p className="text-sm text-muted-foreground">
          {access.enabled
            ? 'Les outils Premium sont fermés aux comptes qui n\'ont pas payé. Désactivez tous les numéros pour les rouvrir à tous.'
            : 'Dès qu\'un numéro est actif, les outils Premium se ferment aux comptes qui n\'ont pas payé.'}
        </p>
        <div className="grid md:grid-cols-3 gap-4">
          {OPERATORS.map(operator => {
            const saved = accounts.find(a => a.operator === operator);
            return (
              <AccountForm
                key={`${operator}-${saved?.phone}-${saved?.holder}-${saved?.active}`}
                operator={operator}
                saved={saved}
                onSave={account => run(() => savePaymentAccount(account), `Numéro ${operator} enregistré`)}
              />
            );
          })}
        </div>
      </Card>

      <Card title="Tarif et outils Premium">
        <SettingsForm access={access} onSave={settings => run(() => saveBillingSettings(settings), 'Tarif enregistré')} />
      </Card>

      {reviewed.length > 0 && (
        <Card title="Historique">
          <ul className="divide-y divide-border text-sm">
            {reviewed.map(p => (
              <li key={p.id} className="flex flex-wrap justify-between gap-x-4 gap-y-1 py-2">
                <span className="break-all">{describe(p)} <span className="text-muted-foreground">· {p.email} · {formatDay(p.created_at)}</span></span>
                <span className={PAYMENT_STATUS[p.status]?.className}>{PAYMENT_STATUS[p.status]?.label}{p.note && ` : ${p.note}`}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <AlertDialog open={review !== null} onOpenChange={open => { if (!open) setReview(null); }}>
        {review && (
          <AlertDialogContent className="bg-card border-border">
            <AlertDialogHeader>
              <AlertDialogTitle>{review.approve ? 'Avez-vous bien reçu cet argent ?' : 'Refuser ce paiement ?'}</AlertDialogTitle>
              <AlertDialogDescription>
                {describe(review.payment)}, depuis {review.payment.phone}.{' '}
                {review.approve
                  ? `Vérifiez-le sur votre téléphone : la validation ouvre ${review.payment.days} jours d'accès à ${review.payment.email}.`
                  : `${review.payment.email} pourra envoyer une nouvelle référence.`}
              </AlertDialogDescription>
            </AlertDialogHeader>
            {!review.approve && (
              <div>
                <Label htmlFor="review-note">Raison, visible par le client (facultatif)</Label>
                <Input id="review-note" maxLength={300} value={note} onChange={e => setNote(e.target.value)} className="bg-secondary border-border" />
              </div>
            )}
            <AlertDialogFooter>
              <AlertDialogCancel className="border-border">Annuler</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => run(
                  () => reviewPayment(review.payment.id, review.approve, review.approve ? undefined : note),
                  review.approve ? 'Accès ouvert' : 'Paiement refusé',
                )}
              >
                {review.approve ? 'Oui, ouvrir l\'accès' : 'Refuser'}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        )}
      </AlertDialog>
    </div>
  );
};

const AccountForm = ({ operator, saved, onSave }: {
  operator: string; saved?: PaymentAccount; onSave: (account: PaymentAccount) => void;
}) => {
  const [phone, setPhone] = useState(saved?.phone ?? '');
  const [holder, setHolder] = useState(saved?.holder ?? '');
  const [active, setActive] = useState(saved?.active ?? true);
  const id = `account-${operator.toLowerCase().replace(/\s/g, '-')}`;

  return (
    <form
      className="space-y-3 rounded-lg border border-border p-4"
      onSubmit={e => { e.preventDefault(); onSave({ operator, phone: phone.replace(/[\s.()-]/g, ''), holder: holder.trim(), active }); }}
    >
      <h3 className="font-semibold">{operator}</h3>
      <div>
        <Label htmlFor={`${id}-phone`}>Numéro</Label>
        <Input
          id={`${id}-phone`} type="tel" required pattern="\+?[0-9 .()\-]{9,20}" title="Entre 9 et 15 chiffres"
          value={phone} onChange={e => setPhone(e.target.value)} className="bg-secondary border-border"
        />
      </div>
      <div>
        <Label htmlFor={`${id}-holder`}>Nom du titulaire</Label>
        <Input id={`${id}-holder`} required minLength={2} maxLength={80} value={holder} onChange={e => setHolder(e.target.value)} className="bg-secondary border-border" />
      </div>
      <div className="flex items-center gap-2">
        <Switch id={`${id}-active`} checked={active} onCheckedChange={setActive} />
        <Label htmlFor={`${id}-active`}>Actif</Label>
      </div>
      <Button type="submit" size="sm" variant="outline" className="border-border">Enregistrer</Button>
    </form>
  );
};

const SettingsForm = ({ access, onSave }: {
  access: Access; onSave: (settings: Pick<Access, 'price' | 'days' | 'tools'>) => void;
}) => {
  const [price, setPrice] = useState(access.price);
  const [days, setDays] = useState(access.days);
  const [tools, setTools] = useState<PremiumTool[]>(access.tools);

  return (
    <form className="space-y-4" onSubmit={e => { e.preventDefault(); onSave({ price, days, tools }); }}>
      <div className="grid grid-cols-2 gap-4 max-w-sm">
        <div>
          <Label htmlFor="billing-price">Prix ({access.currency})</Label>
          <NumberInput id="billing-price" required min={0.01} step="any" value={price} onValueChange={setPrice} className="bg-secondary border-border" />
        </div>
        <div>
          <Label htmlFor="billing-days">Durée (jours)</Label>
          <NumberInput id="billing-days" required min={1} max={3660} step={1} value={days} onValueChange={setDays} className="bg-secondary border-border" />
        </div>
      </div>
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium mb-2">Outils réservés aux comptes Premium</legend>
        {(Object.keys(PREMIUM_TOOLS) as PremiumTool[]).map(tool => (
          <div key={tool} className="flex items-center gap-2">
            <Checkbox
              id={`premium-${tool}`}
              checked={tools.includes(tool)}
              onCheckedChange={checked => setTools(list => (checked ? [...list, tool] : list.filter(t => t !== tool)))}
            />
            <Label htmlFor={`premium-${tool}`}>{PREMIUM_TOOLS[tool]}</Label>
          </div>
        ))}
      </fieldset>
      <p className="text-xs text-muted-foreground">Un changement ne modifie ni les paiements déjà envoyés ni les accès en cours.</p>
      <Button type="submit" size="sm" variant="outline" className="border-border">Enregistrer</Button>
    </form>
  );
};

export default PaymentsAdmin;
