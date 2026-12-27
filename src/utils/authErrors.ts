import { isAuthRetryableFetchError, type AuthError } from '@supabase/supabase-js';

export const MIN_PASSWORD = 8;

const MESSAGES: Record<string, string> = {
  invalid_credentials: 'E-mail ou mot de passe incorrect.',
  email_not_confirmed: "Confirmez d'abord votre adresse : ouvrez le lien reçu par e-mail.",
  user_already_exists: 'Un compte existe déjà avec cette adresse. Connectez-vous.',
  email_address_invalid: "Cette adresse e-mail n'est pas valide.",
  weak_password: `Choisissez un mot de passe plus sûr : au moins ${MIN_PASSWORD} caractères, et pas un mot de passe courant.`,
  same_password: "Choisissez un mot de passe différent de l'ancien.",
  over_email_send_rate_limit: "Trop d'e-mails demandés. Patientez quelques minutes, puis réessayez.",
  over_request_rate_limit: 'Trop de tentatives. Patientez quelques minutes, puis réessayez.',
  session_not_found: "Ce lien n'est plus valable. Demandez-en un nouveau avec « Mot de passe oublié ? ».",
};

/** What to tell the user when signing in or up fails. */
export function authErrorMessage(error: AuthError): string {
  const code = error.name === 'AuthSessionMissingError' ? 'session_not_found' : error.code ?? '';
  if (code in MESSAGES) return MESSAGES[code];
  return isAuthRetryableFetchError(error)
    ? 'Le serveur ne répond pas. Vérifiez votre connexion, puis réessayez.'
    : 'La demande a échoué. Réessayez dans un instant.';
}
