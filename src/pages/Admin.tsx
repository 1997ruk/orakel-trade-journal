import { Helmet } from 'react-helmet-async';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import Brand from '@/components/Brand';
import Overview from '@/components/admin/Overview';
import Payments from '@/components/admin/Payments';
import Settings from '@/components/admin/Settings';
import Subscribers from '@/components/admin/Subscribers';
import { LoadState } from '@/components/admin/shared';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAccess } from '@/hooks/useAccess';

const TAB = 'data-[state=active]:bg-card data-[state=active]:text-gold';

/** Managing subscriptions. The database refuses all of it to non-administrators. */
const Admin = () => {
  const { access, failed, refresh } = useAccess();
  // The e-mail about a new payment links straight to the payments
  const [params] = useSearchParams();
  const firstTab = params.get('tab') === 'payments' ? 'payments' : 'overview';

  return (
    <div className="min-h-screen bg-background">
      <Helmet>
        <title>Espace admin — Orakel Trading Journal</title>
        <meta name="robots" content="noindex" />
      </Helmet>
      <header className="border-b border-border">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between gap-2">
          <Brand compact />
          <Button asChild variant="outline" className="gap-2 border-border text-muted-foreground hover:text-foreground">
            <Link to="/dashboard"><ArrowLeft className="w-4 h-4" /> Mon journal</Link>
          </Button>
        </div>
      </header>

      <main className="container mx-auto px-4 py-6 space-y-6">
        <h1 className="text-2xl font-bold">Espace admin</h1>
        {!access && <LoadState failed={failed} onRetry={refresh} />}
        {access && !access.is_admin && (
          <p className="py-16 text-center text-muted-foreground">Cet espace est réservé à l'administrateur.</p>
        )}
        {access?.is_admin && (
          <Tabs defaultValue={firstTab} className="space-y-6">
            <TabsList className="h-auto flex-wrap justify-start bg-secondary border border-border">
              <TabsTrigger value="overview" className={TAB}>Vue d'ensemble</TabsTrigger>
              <TabsTrigger value="subscribers" className={TAB}>Abonnés</TabsTrigger>
              <TabsTrigger value="payments" className={TAB}>Paiements{!!access.pending && ` (${access.pending})`}</TabsTrigger>
              <TabsTrigger value="settings" className={TAB}>Réglages</TabsTrigger>
            </TabsList>
            <TabsContent value="overview"><Overview /></TabsContent>
            <TabsContent value="subscribers"><Subscribers access={access} /></TabsContent>
            <TabsContent value="payments"><Payments onChange={refresh} /></TabsContent>
            <TabsContent value="settings"><Settings access={access} onChange={refresh} /></TabsContent>
          </Tabs>
        )}
      </main>
    </div>
  );
};

export default Admin;
