import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { SITE_URL } from '@/lib/site';

/**
 * True in the Android app, false on the site.
 *
 * Google Play forbids selling access to tools in any other way than its own billing: the app must
 * never mention Mobile Money, nor lead to it. What it sells goes through src/services/playBilling.ts.
 */
export const isNativeApp = () => Capacitor.isNativePlatform();

/** Where the links in our e-mails lead: the pages of the app have no public address. */
export const linkOrigin = () => (isNativeApp() ? SITE_URL : window.location.origin);

/** What the back button closes before it leaves the page: windows, menus, full-screen chart. */
const isSomethingOpen = () =>
  document.querySelector('[role="dialog"], [role="alertdialog"], [role="listbox"]') !== null ||
  document.body.style.overflow === 'hidden';

export function goBack(canGoBack: boolean) {
  if (isSomethingOpen()) {
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
  } else if (canGoBack && !['/dashboard', '/login', '/inscription'].includes(window.location.pathname)) {
    window.history.back();
  } else {
    void App.minimizeApp();
  }
}

/** Opens a link of the site, received in an e-mail, at the same page of the app. */
export function openLink(link: string) {
  const { origin, pathname, search, hash } = new URL(link);
  if (origin !== SITE_URL) return;
  window.history.replaceState(null, '', pathname + search + hash);
  // The link signs the user in, which is only looked at when the app starts
  window.location.reload();
}

export function startNativeApp() {
  if (!isNativeApp()) return;
  void App.addListener('backButton', ({ canGoBack }) => goBack(canGoBack));
  void App.addListener('appUrlOpen', ({ url }) => openLink(url));
}
