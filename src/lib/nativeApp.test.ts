import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { goBack, linkOrigin, openLink } from './nativeApp';

const { native, minimizeApp } = vi.hoisted(() => ({ native: vi.fn(), minimizeApp: vi.fn() }));
vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: native } }));
vi.mock('@capacitor/app', () => ({ App: { minimizeApp } }));

const at = (path: string) => window.history.replaceState(null, '', path);
beforeEach(() => { vi.clearAllMocks(); at('/'); });
afterEach(() => { vi.restoreAllMocks(); document.body.innerHTML = ''; });

describe('links in e-mails', () => {
  it('lead to the site, even when the app asks for them', () => {
    native.mockReturnValue(true);
    expect(linkOrigin()).toBe('https://orakel-trade-journal.vercel.app');
    native.mockReturnValue(false);
    expect(linkOrigin()).toBe(window.location.origin);
  });

  it('ignore other sites', () => {
    openLink('https://exemple.com/login#access_token=x');
    expect(window.location.pathname).toBe('/');
  });
});

describe('back button', () => {
  it('closes what is open first', () => {
    at('/dashboard');
    document.body.innerHTML = '<div role="dialog"></div>';
    const pressed = vi.fn();
    document.addEventListener('keydown', e => pressed(e.key), { once: true });
    goBack(true);
    expect(pressed).toHaveBeenCalledWith('Escape');
    expect(minimizeApp).not.toHaveBeenCalled();
  });

  it('leaves the app from the journal instead of going back to the sign-in page', () => {
    at('/dashboard');
    const back = vi.spyOn(window.history, 'back').mockImplementation(() => {});
    goBack(true);
    expect(back).not.toHaveBeenCalled();
    expect(minimizeApp).toHaveBeenCalledOnce();
  });

  it('goes back from the other pages', () => {
    at('/confidentialite');
    const back = vi.spyOn(window.history, 'back').mockImplementation(() => {});
    goBack(true);
    expect(back).toHaveBeenCalledOnce();
    expect(minimizeApp).not.toHaveBeenCalled();
  });
});
