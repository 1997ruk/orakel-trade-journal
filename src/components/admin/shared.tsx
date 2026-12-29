import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import type { Failure } from '@/hooks/useAdminData';

export const Card = ({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) => (
  <section className="panel space-y-4 p-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-lg font-semibold">{title}</h2>
      {action}
    </div>
    {children}
  </section>
);

export const LoadState = ({ failed, onRetry }: { failed: Failure; onRetry: () => void }) => {
  if (!failed) return <p className="py-16 text-center text-muted-foreground">Chargement...</p>;
  return (
    <div className="space-y-4 py-16 text-center">
      <p className="text-muted-foreground">
        {failed === 'not-installed'
          ? "Cette partie s'ouvrira après la mise à jour de la base de données."
          : "Les données n'ont pas pu être chargées. Vérifiez votre connexion."}
      </p>
      <Button variant="outline" className="rounded-full border-border" onClick={onRetry}>Réessayer</Button>
    </div>
  );
};

/** A date and a time, short. */
export const formatMoment = (iso: string) => new Date(iso).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' });
