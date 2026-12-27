import { useState } from 'react';
import { Link } from 'react-router-dom';
import InfoPage, { ContactLink } from '@/components/InfoPage';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/useAuth';
import { CONTACT_EMAIL, DELETE_ACCOUNT_PATH, PUBLISHER } from '@/lib/site';
import { deleteAccountError } from '@/services/account';

/** Also the address given to Google Play, for people who no longer have the app. */
const DeleteAccount = () => {
  const { user, loading, deleteAccount } = useAuth();
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleted, setDeleted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleDelete = async () => {
    setDeleting(true);
    setError(null);
    try {
      await deleteAccount();
      setDeleted(true);
    } catch (err) {
      console.error('Account deletion failed', err);
      setError(deleteAccountError(err as Error));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <InfoPage
      title="Supprimer mon compte"
      description="Supprimez votre compte Orakel Trading Journal et toutes les données qui y sont liées."
      path={DELETE_ACCOUNT_PATH}
    >
      {deleted ? (
        <p role="status" className="text-foreground">Votre compte et vos données ont été supprimés.</p>
      ) : (
        <>
          <p>
            Ici, vous supprimez votre compte Orakel Trading Journal (application « Orakel Journal » de {PUBLISHER}).
            La suppression est immédiate et définitive. Elle efface :
          </p>
          <ul>
            <li>votre adresse e-mail et votre mot de passe ;</li>
            <li>vos trades, vos notes, vos objectifs et vos captures d'écran ;</li>
            <li>l'historique de vos paiements et votre accès Premium, même s'il reste des jours.</li>
          </ul>
          <p>Si l'export PDF est ouvert sur votre compte, vous pouvez d'abord garder une copie de votre journal.</p>

          {user && (
            <div className="space-y-4 rounded-lg border border-border bg-card p-5">
              <p>Compte connecté : <strong className="text-foreground break-all">{user.email}</strong></p>
              <Button variant="destructive" disabled={deleting} onClick={() => setConfirming(true)}>
                {deleting ? 'Suppression...' : 'Supprimer mon compte'}
              </Button>
              {error && <p role="alert" className="text-sm text-loss-light">{error}</p>}
            </div>
          )}
          {!user && !loading && (
            <div className="space-y-4 rounded-lg border border-border bg-card p-5">
              <p>Connectez-vous pour confirmer que ce compte est le vôtre. Vous reviendrez ensuite sur cette page.</p>
              <Button asChild className="gradient-gold text-primary-foreground font-semibold">
                <Link to="/login" state={{ from: DELETE_ACCOUNT_PATH }}>Se connecter</Link>
              </Button>
            </div>
          )}
          {CONTACT_EMAIL && (
            <p>
              Vous ne pouvez plus vous connecter ? Écrivez à <ContactLink /> depuis l'adresse e-mail de votre compte.
            </p>
          )}
        </>
      )}

      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent className="bg-card border-border">
          <AlertDialogHeader>
            <AlertDialogTitle>Supprimer définitivement ce compte ?</AlertDialogTitle>
            <AlertDialogDescription>
              Le compte {user?.email} et tout son journal seront effacés. Personne ne pourra les récupérer.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="border-border">Annuler</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Supprimer définitivement
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </InfoPage>
  );
};

export default DeleteAccount;
