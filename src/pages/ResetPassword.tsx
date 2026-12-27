import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import logo from '@/assets/logo.svg';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { authErrorMessage, MIN_PASSWORD } from '@/utils/authErrors';
import { useNavigate } from 'react-router-dom';
import { Lock } from 'lucide-react';

const ResetPassword = () => {
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    // Check for recovery event
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') {
        // User arrived via recovery link
      }
    });
    return () => subscription.unsubscribe();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const { error } = await supabase.auth.updateUser({ password });
    setLoading(false);
    if (error) {
      toast({ title: 'Erreur', description: authErrorMessage(error), variant: 'destructive' });
    } else {
      toast({ title: 'Succès', description: 'Mot de passe mis à jour.' });
      navigate('/');
    }
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-8">
        <div className="text-center">
          <img src={logo} alt="Orakel Trading Academy" width={259} height={71} className="mx-auto mb-4 h-auto w-60" />
          <h1 className="text-xl font-semibold">Journal de trading</h1>
          <p className="text-muted-foreground mt-2">Nouveau mot de passe</p>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4 rounded-lg border border-border bg-card p-6">
          <div>
            <Label htmlFor="new-password" className="flex items-center gap-2"><Lock className="w-4 h-4" /> Nouveau mot de passe</Label>
            <Input id="new-password" autoComplete="new-password" type="password" value={password} onChange={e => setPassword(e.target.value)} required minLength={MIN_PASSWORD} className="bg-secondary border-border mt-1" />
          </div>
          <Button type="submit" className="w-full gradient-gold text-primary-foreground font-semibold" disabled={loading}>
            {loading ? 'Chargement...' : 'Mettre à jour'}
          </Button>
        </form>
      </div>
    </div>
  );
};

export default ResetPassword;
