/**
 * Google Play forbids apps that sell access to their tools in any other way than its own billing.
 * The app published there therefore sells nothing: people sign in and use what their account
 * already opens. It says so by opening the site with `?app=play` (see PlayLauncherActivity).
 *
 * Kept for the tab only: the app shares its storage with the phone's Chrome, where the site must
 * go on offering payments.
 */
const KEY = 'orakel:play-app';

/** To call before the first page is shown: moving to another one drops the parameter. */
export function rememberPlayApp() {
  if (new URLSearchParams(window.location.search).get('app') === 'play') sessionStorage.setItem(KEY, '1');
}

export const isPlayApp = () => sessionStorage.getItem(KEY) === '1';
