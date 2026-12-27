import { useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import logo from '@/assets/logo.svg';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { isNativeApp } from '@/lib/nativeApp';
import { HELP_PATH, PRIVACY_PATH, SITE_URL } from '@/lib/site';
import { Mail, Lock, User } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { authErrorMessage, MIN_PASSWORD } from '@/utils/authErrors';

const Auth = () => {
  const [isLogin, setIsLogin] = useState(true);
  const [showReset, setShowReset] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const { signIn, signUp, resetPassword } = useAuth();
  const { toast } = useToast();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    if (showReset) {
      const { error } = await resetPassword(email);
      setLoading(false);
      if (error) {
        toast({ title: 'Erreur', description: authErrorMessage(error), variant: 'destructive' });
      } else {
        toast({ title: 'Email envoyé', description: 'Vérifiez votre boîte mail pour réinitialiser votre mot de passe.' });
        setShowReset(false);
      }
      return;
    }

    const { error } = isLogin ? await signIn(email, password) : await signUp(email, password);
    setLoading(false);

    if (error) {
      toast({ title: 'Erreur', description: authErrorMessage(error), variant: 'destructive' });
    } else if (!isLogin) {
      toast({ title: 'Compte créé', description: 'Vérifiez votre email pour confirmer votre inscription.' });
    }
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <Helmet>
        <title>Connexion — Orakel Trading Journal</title>
        <meta name="description" content="Connectez-vous à Orakel Trading Journal pour accéder à votre journal de trades, vos statistiques et vos objectifs hebdomadaires." />
        <link rel="canonical" href={`${SITE_URL}/login`} />
      </Helmet>
      <div className="w-full max-w-md space-y-8">
        <div className="text-center">
          <img src={logo} alt="Orakel Trading Academy" width={259} height={71} className="mx-auto mb-4 h-auto w-60" />
          <h1 className="text-xl font-semibold">Journal de trading</h1>
          <p className="text-muted-foreground mt-2">
            {showReset ? 'Réinitialiser le mot de passe' : isLogin ? 'Connectez-vous à votre compte' : 'Créez votre compte'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 rounded-lg border border-border bg-card p-6">
          <div>
            <Label htmlFor="auth-email" className="flex items-center gap-2"><Mail className="w-4 h-4" /> Email</Label>
            <Input
              id="auth-email"
              autoComplete="email"
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="trader@exemple.com"
              required
              className="bg-secondary border-border mt-1"
            />
          </div>

          {!showReset && (
            <div>
              <Label htmlFor="auth-password" className="flex items-center gap-2"><Lock className="w-4 h-4" /> Mot de passe</Label>
              <Input
                id="auth-password"
                autoComplete={isLogin ? 'current-password' : 'new-password'}
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="••••••••"
                required
                minLength={isLogin ? undefined : MIN_PASSWORD}
                className="bg-secondary border-border mt-1"
              />
            </div>
          )}

          <Button type="submit" className="w-full gradient-gold text-primary-foreground font-semibold" disabled={loading}>
            {loading ? 'Chargement...' : showReset ? 'Envoyer le lien' : isLogin ? 'Se connecter' : "S'inscrire"}
          </Button>

          <div className="flex flex-col items-center gap-2 text-sm">
            {!showReset && (
              <button type="button" onClick={() => setShowReset(true)} className="text-gold hover:underline">
                Mot de passe oublié ?
              </button>
            )}
            <button
              type="button"
              onClick={() => { setShowReset(false); setIsLogin(!isLogin); }}
              className="text-muted-foreground hover:text-foreground"
            >
              {isLogin ? "Pas de compte ? S'inscrire" : 'Déjà un compte ? Se connecter'}
            </button>
          </div>
        </form>
        <p className="flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm">
          <Link to={HELP_PATH} className="text-muted-foreground hover:text-foreground">Aide</Link>
          <Link to={PRIVACY_PATH} className="text-muted-foreground hover:text-foreground">Confidentialité</Link>
          {!isNativeApp() && <Link to="/" className="text-muted-foreground hover:text-foreground">← Retour à l'accueil</Link>}
        </p>
      </div>
    </div>
  );
};

export default Auth;
