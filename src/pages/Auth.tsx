import { useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Eye, EyeOff, MailCheck } from 'lucide-react';
import Brand from '@/components/Brand';
import EyeGauge from '@/components/EyeGauge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/use-toast';
import { isNativeApp } from '@/lib/nativeApp';
import { HELP_PATH, PRIVACY_PATH, SIGN_UP_PATH, SITE_URL } from '@/lib/site';
import { cn } from '@/lib/utils';
import { authErrorMessage, MIN_PASSWORD } from '@/utils/authErrors';

type Step = 'form' | 'reset' | 'reset-sent' | 'confirm';

const TITLES = {
  signIn: ['Content de vous revoir', 'Vos trades vous attendent.'],
  signUp: ['Créez votre journal', "C'est gratuit et prêt en une minute."],
};

/** Signing in and signing up: two tabs of one screen, each with its own address. */
const Auth = () => {
  const { pathname, state } = useLocation();
  const navigate = useNavigate();
  const signingUp = pathname === SIGN_UP_PATH;
  const [step, setStep] = useState<Step>('form');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { signIn, signUp, resetPassword, resendConfirmation } = useAuth();
  const { toast } = useToast();

  const go = (path: string) => { setStep('form'); setError(null); navigate(path, { replace: true, state }); };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const { error: failure } = step === 'reset' ? await resetPassword(email) : signingUp ? await signUp(email, password) : await signIn(email, password);
    setLoading(false);
    if (failure?.code === 'email_not_confirmed') setStep('confirm');
    else if (failure) setError(authErrorMessage(failure));
    else if (step === 'reset') setStep('reset-sent');
    else if (signingUp) setStep('confirm');
  };

  const handleResend = async () => {
    setLoading(true);
    const { error: failure } = await resendConfirmation(email);
    setLoading(false);
    toast(failure
      ? { title: "L'e-mail n'a pas été renvoyé", description: authErrorMessage(failure), variant: 'destructive' }
      : { title: 'E-mail renvoyé', description: 'Il arrive en général en moins de deux minutes.' });
  };

  const [title, subtitle] = TITLES[signingUp ? 'signUp' : 'signIn'];
  const emailField = (
    <div className="space-y-1.5">
      <Label htmlFor="auth-email">E-mail</Label>
      <Input id="auth-email" autoComplete="email" type="email" inputMode="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="vous@exemple.com" required className="h-12 border-border bg-secondary" />
    </div>
  );
  const alert = error && <p role="alert" className="rounded-xl bg-loss/10 px-4 py-3 text-sm text-loss-light">{error}</p>;
  const submit = (label: string) => (
    <Button type="submit" disabled={loading} className="gradient-gold h-12 w-full rounded-full text-base font-semibold text-primary-foreground">{loading ? 'Un instant...' : label}</Button>
  );

  return (
    <div className="aura flex min-h-screen flex-col">
      <Helmet>
        <title>{signingUp ? 'Créer un compte' : 'Connexion'} — Orakel Trading Journal</title>
        <meta name="description" content={signingUp ? 'Créez gratuitement votre journal de trading Orakel : trades, statistiques et objectifs, sur téléphone et ordinateur.' : 'Connectez-vous à Orakel Trading Journal pour retrouver vos trades, vos statistiques et vos objectifs.'} />
        <link rel="canonical" href={`${SITE_URL}${signingUp ? SIGN_UP_PATH : '/login'}`} />
      </Helmet>

      <header className="container mx-auto flex items-center justify-between px-4 py-4">
        {isNativeApp() ? <Brand /> : <Link to="/" aria-label="Retour à l'accueil"><Brand /></Link>}
        <Link to={HELP_PATH} className="px-2 py-2 text-sm text-muted-foreground hover:text-foreground">Aide</Link>
      </header>

      <main className="container mx-auto flex flex-1 flex-col items-center justify-center gap-6 px-4 pb-10">
        <EyeGauge value={100} label="Orakel" className="w-36 sm:w-44"><span className="h-3 w-3 rounded-full bg-gold" /></EyeGauge>

        {step === 'form' && (
          <>
            <div className="text-center">
              <h1 className="text-3xl font-bold">{title}</h1>
              <p className="mt-2 text-muted-foreground">{subtitle}</p>
            </div>
            <div className="panel w-full max-w-md p-5 sm:p-7">
              <div role="tablist" aria-label="Accès à votre compte" className="mb-6 grid grid-cols-2 rounded-full bg-secondary p-1 text-sm font-medium">
                {[['/login', 'Connexion'], [SIGN_UP_PATH, 'Inscription']].map(([path, label]) => {
                  const selected = (path === SIGN_UP_PATH) === signingUp;
                  return (
                    <button key={path} type="button" role="tab" aria-selected={selected} onClick={() => go(path)} className={cn('h-10 rounded-full transition-colors', selected ? 'bg-card text-foreground shadow' : 'text-muted-foreground hover:text-foreground')}>
                      {label}
                    </button>
                  );
                })}
              </div>
              <form onSubmit={handleSubmit} className="space-y-4">
                {emailField}
                <div className="space-y-1.5">
                  <div className="flex items-baseline justify-between">
                    <Label htmlFor="auth-password">Mot de passe</Label>
                    {!signingUp && <button type="button" onClick={() => { setStep('reset'); setError(null); }} className="text-sm text-gold hover:underline">Mot de passe oublié ?</button>}
                  </div>
                  <div className="relative">
                    <Input id="auth-password" autoComplete={signingUp ? 'new-password' : 'current-password'} type={visible ? 'text' : 'password'} value={password} onChange={e => setPassword(e.target.value)} required minLength={signingUp ? MIN_PASSWORD : undefined} aria-describedby={signingUp ? 'auth-password-help' : undefined} className="h-12 border-border bg-secondary pr-12" />
                    <button type="button" onClick={() => setVisible(v => !v)} aria-label={visible ? 'Masquer le mot de passe' : 'Afficher le mot de passe'} className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-muted-foreground hover:text-foreground">
                      {visible ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                    </button>
                  </div>
                  {signingUp && (
                    <p id="auth-password-help" className={cn('text-xs', password.length >= MIN_PASSWORD ? 'text-profit' : 'text-muted-foreground')}>
                      {password.length >= MIN_PASSWORD ? 'Longueur suffisante.' : `Au moins ${MIN_PASSWORD} caractères, que vous n'utilisez nulle part ailleurs.`}
                    </p>
                  )}
                </div>
                {alert}
                {submit(signingUp ? 'Créer mon compte' : 'Se connecter')}
              </form>
              {signingUp && (
                <p className="mt-4 text-center text-xs text-muted-foreground">
                  En créant un compte, vous acceptez notre <Link to={PRIVACY_PATH} className="text-gold hover:underline">politique de confidentialité</Link>. Réservé aux personnes de 18 ans et plus.
                </p>
              )}
            </div>
          </>
        )}

        {step === 'reset' && (
          <div className="panel w-full max-w-md space-y-5 p-6 sm:p-7">
            <div>
              <h1 className="text-2xl font-bold">Mot de passe oublié</h1>
              <p className="mt-2 text-sm text-muted-foreground">Nous vous envoyons un lien pour en choisir un nouveau.</p>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">{emailField}{alert}{submit('Envoyer le lien')}</form>
            <BackToSignIn onClick={() => go('/login')} />
          </div>
        )}

        {(step === 'confirm' || step === 'reset-sent') && (
          <div role="status" className="panel w-full max-w-md space-y-5 p-6 text-center sm:p-7">
            <MailCheck className="mx-auto h-10 w-10 text-gold" />
            <div>
              <h1 className="text-2xl font-bold">Ouvrez votre boîte mail</h1>
              <p className="mt-2 text-muted-foreground">
                {step === 'confirm' ? 'Touchez le lien envoyé à ' : 'Si un compte existe, un lien a été envoyé à '}
                <strong className="break-all text-foreground">{email}</strong>
                {step === 'confirm' ? ' pour activer votre journal.' : '.'}
              </p>
            </div>
            <p className="text-sm text-muted-foreground">Rien reçu ? Regardez dans les courriers indésirables.</p>
            {step === 'confirm' && <Button variant="outline" disabled={loading} onClick={handleResend} className="h-11 rounded-full border-border">Renvoyer l'e-mail</Button>}
            <BackToSignIn onClick={() => go('/login')} />
          </div>
        )}
      </main>
    </div>
  );
};

const BackToSignIn = ({ onClick }: { onClick: () => void }) => (
  <button type="button" onClick={onClick} className="mx-auto flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" /> Retour à la connexion</button>
);

export default Auth;
