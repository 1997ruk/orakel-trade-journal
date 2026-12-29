import { useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import Brand from '@/components/Brand';
import Log from '@/components/admin/Log';
import Marketing from '@/components/admin/Marketing';
import Messages from '@/components/admin/Messages';
import Overview, { type AdminTab } from '@/components/admin/Overview';
import Payments from '@/components/admin/Payments';
import Settings from '@/components/admin/Settings';
import Subscribers from '@/components/admin/Subscribers';
import { LoadState } from '@/components/admin/shared';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAccess } from '@/hooks/useAccess';

const TABS: [AdminTab, string][] = [
  ['overview', "Vue d'ensemble"], ['subscribers', 'Utilisateurs'], ['payments', 'Paiements'],
  ['messages', 'Messages'], ['marketing', 'Annonces et codes'], ['settings', 'Réglages'],
];

/** Managing subscriptions. The database refuses all of it to non-administrators. */
const Admin = () => {
  const { access, failed, refresh } = useAccess();
  // The e-mail about a new payment links straight to the payments
  const [params] = useSearchParams();
  const [tab, setTab] = useState<AdminTab>(params.get('tab') === 'payments' ? 'payments' : 'overview');
  const waiting: Partial<Record<AdminTab, number>> = { payments: access?.pending, messages: access?.messages };

  return (
    <div className="min-h-screen">
      <Helmet>
        <title>Espace admin — Orakel Trading Journal</title>
        <meta name="robots" content="noindex" />
      </Helmet>
      <header className="sticky top-0 z-40 border-b border-border/60 bg-background/85 backdrop-blur-xl">
        <div className="container mx-auto flex h-16 items-center justify-between gap-2 px-4">
          <Brand compact />
          <Button asChild variant="outline" className="gap-2 rounded-full border-border">
            <Link to="/dashboard"><ArrowLeft className="w-4 h-4" /> Mon journal</Link>
          </Button>
        </div>
      </header>

      <main className="container mx-auto px-4 py-6 space-y-6">
        <h1 className="text-3xl font-bold">Espace admin</h1>
        {!access && <LoadState failed={failed} onRetry={refresh} />}
        {access && !access.is_admin && (
          <p className="py-16 text-center text-muted-foreground">Cet espace est réservé à l'administrateur.</p>
        )}
        {access?.is_admin && (
          <Tabs value={tab} onValueChange={next => setTab(next as AdminTab)} className="space-y-5">
            <div className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none]">
              <TabsList className="h-auto rounded-full border border-border bg-card p-1">
                {TABS.map(([id, label]) => (
                  <TabsTrigger key={id} value={id} className="h-10 gap-2 rounded-full px-4 data-[state=active]:bg-secondary data-[state=active]:text-gold">
                    {label}
                    {!!waiting[id] && <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-gold px-1 text-xs font-bold text-primary-foreground">{waiting[id]}</span>}
                  </TabsTrigger>
                ))}
              </TabsList>
            </div>
            <TabsContent value="overview"><Overview onOpen={setTab} /></TabsContent>
            <TabsContent value="subscribers"><Subscribers access={access} /></TabsContent>
            <TabsContent value="payments"><Payments onChange={refresh} /></TabsContent>
            <TabsContent value="messages"><Messages onChange={refresh} /></TabsContent>
            <TabsContent value="marketing"><Marketing /></TabsContent>
            <TabsContent value="settings" className="space-y-6"><Settings access={access} onChange={refresh} /><Log /></TabsContent>
          </Tabs>
        )}
      </main>
    </div>
  );
};

export default Admin;
