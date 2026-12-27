import { Helmet } from 'react-helmet-async';
import { Link } from 'react-router-dom';
import Brand from '@/components/Brand';
import { Button } from '@/components/ui/button';
import { isPlayApp } from '@/lib/playApp';
import { SITE_URL } from '@/lib/site';

const StatsInfo = () => (
  <div className="min-h-screen bg-background">
    <Helmet>
      <title>Statistiques de trading — Orakel Trading Journal</title>
      <meta name="description" content="Winrate, R-multiple moyen, drawdown maximum, séries de gains et pertes, performance par setup, actif, jour et émotion." />
      <link rel="canonical" href={`${SITE_URL}/stats`} />
      <meta property="og:title" content="Statistiques de trading — Orakel Trading Journal" />
      <meta property="og:description" content="Analysez vos performances : equity curve, drawdown, discipline et risk management." />
      <meta property="og:url" content={`${SITE_URL}/stats`} />
      <meta property="og:type" content="website" />
    </Helmet>

    <header className="border-b border-border">
      <div className="container mx-auto px-4 py-4 flex items-center justify-between">
        <Link to="/" className="min-w-0"><Brand /></Link>
        <Link to="/login" className="text-sm text-gold hover:underline">Se connecter</Link>
      </div>
    </header>

    <main className="container mx-auto px-4 py-12 max-w-3xl space-y-6">
      <h1 className="text-4xl font-bold">Statistiques de trading</h1>
      <p className="text-muted-foreground text-lg">
        Le dashboard calcule automatiquement vos indicateurs à partir de vos trades,
        par semaine, mois, trimestre ou sur l'ensemble de votre historique.
      </p>
      <h2 className="text-2xl font-bold pt-4">Indicateurs disponibles</h2>
      <ul className="list-disc pl-6 space-y-2 text-muted-foreground">
        <li>Courbe de performance (equity curve) en R</li>
        <li>Drawdown maximum et courbe de drawdown</li>
        <li>Séries de gains et de pertes consécutives</li>
        <li>Meilleur et pire trade</li>
        <li>Performance par setup, par actif, par jour et par émotion</li>
        <li>Score de discipline et score de risk management</li>
        <li>Objectifs hebdomadaires : nombre de trades, winrate cible, R cible</li>
      </ul>
      <p className="text-muted-foreground">
        Les statistiques avancées peuvent demander un accès Premium{!isPlayApp() && ', payable par Mobile Money'}.
        Le résumé du tableau de bord est gratuit.
      </p>
      <div className="flex flex-wrap gap-3 pt-4">
        <Link to="/"><Button className="gradient-gold text-primary-foreground font-semibold">Commencer gratuitement</Button></Link>
        <Link to="/trades"><Button variant="outline" className="border-border">Voir le journal</Button></Link>
      </div>
    </main>
  </div>
);

export default StatsInfo;
