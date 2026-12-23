import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';

export const Card = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="rounded-lg border border-border bg-card p-5 space-y-4">
    <h2 className="text-lg font-semibold">{title}</h2>
    {children}
  </section>
);

export const LoadState = ({ failed, onRetry }: { failed: boolean; onRetry: () => void }) => (
  failed ? (
    <div className="py-16 text-center space-y-4">
      <p className="text-muted-foreground">Les données n'ont pas pu être chargées. Vérifiez votre connexion.</p>
      <Button variant="outline" className="border-border" onClick={onRetry}>Réessayer</Button>
    </div>
  ) : <p className="py-16 text-center text-muted-foreground">Chargement...</p>
);
