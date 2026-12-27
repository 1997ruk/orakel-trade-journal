/**
 * Address of the app. Also written in index.html, scripts/generate-sitemap.ts, android/app/build.gradle
 * and supabase/functions/notify-payment/index.ts.
 */
export const SITE_URL = 'https://orakel-trade-journal.vercel.app';

/** The former address, still served by Lovable: it only sends people to the new one. */
export const OLD_HOST = 'orakel-trade-journal.lovable.app';

/** Who publishes the app, as shown on its Google Play page. */
export const PUBLISHER = 'Orakel Trading Academy';

/** Where people write about their data. Google Play requires one: fill it in before publishing. */
export const CONTACT_EMAIL: string | null = null;

export const PRIVACY_PATH = '/confidentialite';
export const DELETE_ACCOUNT_PATH = '/supprimer-mon-compte';
