import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { HelmetProvider } from 'react-helmet-async';
import { MemoryRouter } from 'react-router-dom';
import Auth from './Auth';

const { auth } = vi.hoisted(() => ({ auth: { signIn: vi.fn(), signUp: vi.fn(), resetPassword: vi.fn(), resendConfirmation: vi.fn() } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => auth }));

const open = (path: string) => render(<HelmetProvider><MemoryRouter initialEntries={[path]}><Auth /></MemoryRouter></HelmetProvider>);
const fill = (email: string, password: string) => {
  fireEvent.change(screen.getByLabelText('E-mail'), { target: { value: email } });
  fireEvent.change(screen.getByLabelText('Mot de passe'), { target: { value: password } });
};

beforeEach(() => Object.values(auth).forEach(f => f.mockReset().mockResolvedValue({ error: null })));
afterEach(cleanup);

it('signs up, then says which mailbox to open and can send the e-mail again', async () => {
  open('/inscription');
  fill('a@b.co', 'motdepasse9');
  fireEvent.click(screen.getByRole('button', { name: 'Créer mon compte' }));
  expect(await screen.findByText('a@b.co')).toBeInTheDocument();
  expect(auth.signUp).toHaveBeenCalledWith('a@b.co', 'motdepasse9');
  fireEvent.click(screen.getByRole('button', { name: "Renvoyer l'e-mail" }));
  expect(auth.resendConfirmation).toHaveBeenCalledWith('a@b.co');
});

it('keeps the e-mail when changing tabs, and signs in', () => {
  open('/inscription');
  fill('a@b.co', 'motdepasse9');
  fireEvent.click(screen.getByRole('tab', { name: 'Connexion' }));
  expect(screen.getByLabelText('E-mail')).toHaveValue('a@b.co');
  fireEvent.click(screen.getByRole('button', { name: 'Se connecter' }));
  expect(auth.signIn).toHaveBeenCalledWith('a@b.co', 'motdepasse9');
});

it('tells someone who never confirmed the address to do it, instead of an error', async () => {
  auth.signIn.mockResolvedValue({ error: { code: 'email_not_confirmed', message: 'Email not confirmed' } });
  open('/login');
  fill('a@b.co', 'motdepasse9');
  fireEvent.click(screen.getByRole('button', { name: 'Se connecter' }));
  expect(await screen.findByRole('button', { name: "Renvoyer l'e-mail" })).toBeInTheDocument();
  expect(screen.queryByRole('alert')).toBeNull();
});
