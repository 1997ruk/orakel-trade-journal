import { Helmet } from 'react-helmet-async';
import { Link, Navigate } from 'react-router-dom';
import { ArrowRight, Check, Lock, WifiOff } from 'lucide-react';
import Brand from '@/components/Brand';
import EyeGauge from '@/components/EyeGauge';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/useAuth';
import { DELETE_ACCOUNT_PATH, HELP_PATH, PRIVACY_PATH, SIGN_UP_PATH, SITE_URL } from '@/lib/site';

const DESCRIPTION = 'Créez votre journal de trading gratuit : enregistrez vos trades, suivez winrate, R-multiple, drawdown et discipline sur un tableau de bord clair, en ligne et hors ligne.';

const FREE = ['Journal illimité, avec captures', 'Tableau de bord et calendrier', 'Objectifs de la semaine', 'Calculateur de taille de position', 'Mode hors connexion'];
const PREMIUM = ['Statistiques avancées et drawdown', 'Graphiques de marché en direct', 'Backtest de vos stratégies', 'Export de votre journal en PDF'];

/** What a visitor sees first. People who already have an account go straight to their journal. */
const Landing = () => {
  const { user, loading } = useAuth();
  if (!loading && user) return <Navigate to="/dashboard" replace />;

  return (
    <div className="aura min-h-screen">
      <Helmet>
        <title>Orakel Trading Journal — Journal de trading & statistiques</title>
        <meta name="description" content={DESCRIPTION} />
        <link rel="canonical" href={`${SITE_URL}/`} />
        <meta property="og:title" content="Orakel Trading Journal — Voyez clair dans votre trading" />
        <meta property="og:description" content="Notez vos trades, comprenez ce qui marche, travaillez votre discipline." />
        <meta property="og:url" content={`${SITE_URL}/`} />
        <meta property="og:type" content="website" />
        <script type="application/ld+json">{JSON.stringify({
          '@context': 'https://schema.org',
          '@type': 'SoftwareApplication',
          name: 'Orakel Trading Journal',
          publisher: { '@type': 'Organization', name: 'Orakel Trading Academy' },
          applicationCategory: 'FinanceApplication',
          operatingSystem: 'Web, Android',
          description: DESCRIPTION,
          url: `${SITE_URL}/`,
          offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
        })}</script>
      </Helmet>

      <header className="container mx-auto flex items-center justify-between gap-3 px-4 py-4">
        <Brand />
        <nav className="flex items-center gap-1 sm:gap-3 text-sm">
          <Link to={HELP_PATH} className="hidden px-3 py-2 text-muted-foreground hover:text-foreground sm:inline">Aide</Link>
          <Button asChild variant="outline" className="rounded-full border-border bg-transparent px-5"><Link to="/login">Se connecter</Link></Button>
        </nav>
      </header>

      <main>
        <section className="container mx-auto grid items-center gap-10 px-4 pb-16 pt-8 md:grid-cols-[1.05fr_1fr] md:gap-14 md:pb-24 md:pt-16">
          <div className="space-y-6">
            <h1 className="text-[2.6rem] font-bold leading-[1.04] sm:text-6xl">Voyez clair dans votre trading</h1>
            <p className="max-w-xl text-lg text-muted-foreground">
              Notez chaque trade en une minute. Orakel vous montre ce qui marche, ce qui vous coûte, et si vous suivez vraiment votre plan.
            </p>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <Button asChild size="lg" className="gradient-gold h-14 rounded-full px-8 text-base font-semibold text-primary-foreground">
                <Link to={SIGN_UP_PATH}>Créer mon journal gratuit <ArrowRight className="ml-2 h-5 w-5" /></Link>
              </Button>
              <a href="#comment" className="px-2 py-2 text-center text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">Voir comment ça marche</a>
            </div>
            <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground">
              <li className="flex items-center gap-2"><Lock className="h-4 w-4 text-gold" /> Vous seul voyez vos trades</li>
              <li className="flex items-center gap-2"><WifiOff className="h-4 w-4 text-gold" /> Marche sans connexion</li>
            </ul>
          </div>
          <Preview />
        </section>

        <section id="comment" className="scroll-mt-6 border-y border-border bg-card/50">
          <div className="container mx-auto grid gap-10 px-4 py-16 md:grid-cols-3 md:gap-8">
            <Step title="Notez" text="Actif, prix, stop, objectif. Le R se calcule tout seul. Ajoutez une capture et ce que vous ressentiez.">
              <div className="panel space-y-2 p-4 text-sm">
                <Row left="XAUUSD · Buy" right="+2.4R" tone="text-profit" />
                <Row left="Plan respecté" right="Oui" />
                <Row left="Émotion" right="Discipline" />
              </div>
            </Step>
            <Step title="Voyez" text="Votre courbe, votre winrate et vos meilleurs setups se mettent à jour à chaque trade.">
              <div className="panel p-4"><Curve className="h-[104px] w-full" /></div>
            </Step>
            <Step title="Corrigez" text="Orakel compare vos trades dans le plan et hors plan. L'écart est souvent la première chose à corriger.">
              <div className="panel space-y-3 p-4 text-sm">
                <Bar label="Dans le plan" value="+1.2R" width="78%" color="bg-[hsl(var(--gain))]" />
                <Bar label="Hors plan" value="-0.8R" width="52%" color="bg-[hsl(var(--loss-mark))]" />
              </div>
            </Step>
          </div>
          <p className="container mx-auto -mt-8 px-4 pb-8 text-xs text-muted-foreground">Les chiffres montrés sur cette page sont des exemples.</p>
        </section>

        <section className="container mx-auto px-4 py-16 md:py-24">
          <h2 className="text-3xl font-bold sm:text-4xl">Gratuit pour tenir votre journal</h2>
          <p className="mt-3 max-w-2xl text-muted-foreground">Le Premium ajoute les outils d'analyse. Il se paie une fois, par Mobile Money, sans renouvellement automatique.</p>
          <div className="mt-8 grid gap-4 md:grid-cols-2">
            <Offer title="Gratuit" items={FREE} />
            <Offer title="Premium" items={PREMIUM} highlighted />
          </div>
        </section>

        <section className="border-t border-border bg-card/50">
          <div className="container mx-auto flex flex-col items-start gap-6 px-4 py-14 md:flex-row md:items-center md:justify-between">
            <div>
              <h2 className="text-3xl font-bold">Commencez par votre dernier trade</h2>
              <p className="mt-2 text-muted-foreground">Une adresse e-mail et un mot de passe suffisent.</p>
            </div>
            <Button asChild size="lg" className="gradient-gold h-14 rounded-full px-8 text-base font-semibold text-primary-foreground"><Link to={SIGN_UP_PATH}>Créer mon journal</Link></Button>
          </div>
        </section>
      </main>

      <footer className="container mx-auto flex flex-wrap gap-x-5 gap-y-3 px-4 py-8 text-sm text-muted-foreground">
        <Link to="/trades" className="hover:text-foreground">Le journal</Link>
        <Link to="/stats" className="hover:text-foreground">Les statistiques</Link>
        <Link to={HELP_PATH} className="hover:text-foreground">Aide</Link>
        <Link to={PRIVACY_PATH} className="hover:text-foreground">Confidentialité</Link>
        <Link to={DELETE_ACCOUNT_PATH} className="hover:text-foreground">Supprimer mon compte</Link>
        <p className="w-full text-xs">Orakel ne passe aucun ordre et ne donne pas de conseil en investissement. Le trading comporte un risque de perte.</p>
      </footer>
    </div>
  );
};

/** The journal at a glance, with example figures. */
const Preview = () => (
  <div className="relative">
    <EyeGauge value={87} label="Exemple de score de discipline" className="mx-auto max-w-[460px]">
      <span className="text-4xl font-bold tabular-nums sm:text-5xl">87</span>
      <span className="mt-1 text-xs text-muted-foreground sm:text-sm">discipline</span>
    </EyeGauge>
    <div className="panel relative mx-auto mt-3 max-w-[460px] p-5">
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="text-sm text-muted-foreground">Profit net du mois · exemple</p>
          <p className="text-4xl font-bold tabular-nums text-profit">+13.4R</p>
        </div>
        <p className="text-right text-sm text-muted-foreground"><span className="font-semibold text-foreground">60 %</span> de gains<br />15 trades</p>
      </div>
      <Curve className="mt-4 h-24 w-full" />
    </div>
  </div>
);

const POINTS = [0, 2, 1, 0, 2.5, 4.5, 6.5, 5.5, 8, 7, 9.5, 11.5, 10.5, 12.5, 13.4];
const Curve = ({ className }: { className?: string }) => {
  const at = (r: number, i: number) => `${(i / (POINTS.length - 1)) * 300},${92 - (r / 13.4) * 82}`;
  return (
    <svg viewBox="0 0 300 100" preserveAspectRatio="none" role="img" aria-label="Exemple de courbe de performance qui monte" className={className}>
      <polygon points={`0,100 ${POINTS.map(at).join(' ')} 300,100`} fill="hsl(var(--gold) / 0.1)" />
      <polyline points={POINTS.map(at).join(' ')} fill="none" stroke="hsl(var(--gold))" strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
};

const Step = ({ title, text, children }: { title: string; text: string; children: React.ReactNode }) => (
  <div className="flex flex-col gap-4">
    <div>
      <h2 className="text-2xl font-bold">{title}</h2>
      <p className="mt-2 text-muted-foreground">{text}</p>
    </div>
    <div className="mt-auto">{children}</div>
  </div>
);

const Row = ({ left, right, tone }: { left: string; right: string; tone?: string }) => (
  <p className="flex justify-between gap-3"><span className="text-muted-foreground">{left}</span><span className={`font-semibold ${tone ?? ''}`}>{right}</span></p>
);

const Bar = ({ label, value, width, color }: { label: string; value: string; width: string; color: string }) => (
  <div>
    <p className="mb-1.5 flex justify-between gap-3"><span className="text-muted-foreground">{label}</span><span className="font-semibold tabular-nums">{value} par trade</span></p>
    <div className={`h-2.5 rounded-r ${color}`} style={{ width }} />
  </div>
);

const Offer = ({ title, items, highlighted }: { title: string; items: string[]; highlighted?: boolean }) => (
  <div className={`panel p-6 sm:p-8 ${highlighted ? '!border-gold/40' : ''}`}>
    <h3 className={`text-xl font-bold ${highlighted ? 'text-gold' : ''}`}>{title}</h3>
    <ul className="mt-5 space-y-3">
      {items.map(item => <li key={item} className="flex gap-3"><Check className="mt-0.5 h-5 w-5 shrink-0 text-gold" />{item}</li>)}
    </ul>
  </div>
);

export default Landing;
