/**
 * Address of the app. Also written in index.html, scripts/generate-sitemap.ts, android/app/build.gradle
 * and supabase/functions/notify-payment/index.ts.
 */
export const SITE_URL = 'https://orakel-journal.pages.dev';

/** The former addresses, at Lovable and Vercel: they only send people to the new one. */
const OLD_HOSTS = ['orakel-trade-journal.lovable.app', 'orakel-trade-journal.vercel.app'];
export const isOldHost = (host: string) => OLD_HOSTS.includes(host);
