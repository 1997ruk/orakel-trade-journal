import type { ReactNode } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link } from 'react-router-dom';
import Brand from '@/components/Brand';
import { CONTACT_EMAIL, SITE_URL } from '@/lib/site';

interface InfoPageProps {
  title: string;
  description: string;
  path: string;
  children: ReactNode;
}

/** A page of text, open to everyone. */
const InfoPage = ({ title, description, path, children }: InfoPageProps) => (
  <div className="min-h-screen bg-background">
    <Helmet>
      <title>{`${title} — Orakel Trading Journal`}</title>
      <meta name="description" content={description} />
      <link rel="canonical" href={SITE_URL + path} />
    </Helmet>
    <header className="border-b border-border">
      <div className="container mx-auto px-4 py-4">
        <Link to="/" className="inline-block min-w-0"><Brand /></Link>
      </div>
    </header>
    <main className="container mx-auto max-w-3xl space-y-4 px-4 py-10 text-muted-foreground [&_h2]:pt-4 [&_h2]:text-xl [&_h2]:font-bold [&_h2]:text-foreground [&_h3]:pt-2 [&_h3]:font-semibold [&_h3]:text-foreground [&_ol]:list-decimal [&_ol]:space-y-2 [&_ol]:pl-6 [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-6">
      <h1 className="text-3xl font-bold text-foreground sm:text-4xl">{title}</h1>
      {children}
    </main>
  </div>
);

export const ContactLink = () => (
  <a href={`mailto:${CONTACT_EMAIL}`} className="text-gold hover:underline break-all">{CONTACT_EMAIL}</a>
);

export default InfoPage;
