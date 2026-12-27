import { AuthApiError, AuthRetryableFetchError, AuthSessionMissingError } from '@supabase/supabase-js';
import { expect, it } from 'vitest';
import { authErrorMessage } from './authErrors';

it('explains failures in French', () => {
  expect(authErrorMessage(new AuthApiError('Invalid login credentials', 400, 'invalid_credentials'))).toBe('E-mail ou mot de passe incorrect.');
  expect(authErrorMessage(new AuthRetryableFetchError('Failed to fetch', 0))).toContain('Vérifiez votre connexion');
  expect(authErrorMessage(new AuthSessionMissingError())).toContain("n'est plus valable");
  expect(authErrorMessage(new AuthApiError('Something new', 400, undefined))).toBe('La demande a échoué. Réessayez dans un instant.');
});
