import { useState } from 'react';
import { FileDown } from 'lucide-react';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, LoadState } from '@/components/admin/shared';
import { useAdminData } from '@/hooks/useAdminData';
import { formatPrice, listPayments, PAYMENT_STATUS, reviewPayment, type ReviewedPayment } from '@/services/billing';
import { toCsv } from '@/utils/csv';
import { saveText } from '@/utils/saveFile';
import { formatDay, todayISO } from '@/utils/trades';

const describe = (p: ReviewedPayment) => `${formatPrice(p.amount, p.currency)} · ${p.operator} · ${p.reference}`;

const paymentsToCsv = (payments: ReviewedPayment[]) => toCsv(
  ['Date', 'E-mail', 'Opérateur', 'Téléphone', 'Référence', 'Montant', 'Devise', 'Jours', 'État', 'Note'],
  payments.map(p => [formatDay(p.created_at, 'dd/MM/yyyy HH:mm'), p.email, p.operator, p.phone, p.reference, p.amount, p.currency, p.days, PAYMENT_STATUS[p.status]?.label, p.note]),
);

/** Checking the payments that customers have reported. */
const Payments = ({ onChange }: { onChange: () => void }) => {
  const { data: payments, failed, load, run } = useAdminData(listPayments, onChange);
  const [review, setReview] = useState<{ payment: ReviewedPayment; approve: boolean } | null>(null);
  const [note, setNote] = useState('');

  if (!payments) return <LoadState failed={failed} onRetry={load} />;

  const pending = payments.filter(p => p.status === 'pending');
  const reviewed = payments.filter(p => p.status !== 'pending');

  return (
    <div className="space-y-6">
      <Card title={`À vérifier (${pending.length})`}>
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

      {reviewed.length > 0 && (
        <Card
          title="Historique"
          action={<Button variant="outline" onClick={() => void saveText(paymentsToCsv(payments), `orakel-paiements-${todayISO()}.csv`)} className="gap-2 rounded-full border-border"><FileDown className="h-4 w-4 text-gold" /> Excel</Button>}
        >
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

export default Payments;
