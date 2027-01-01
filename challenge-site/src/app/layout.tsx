import type { Metadata } from 'next';
import localFont from 'next/font/local';
import SiteShell from '@/components/SiteShell';
import CanonicalHostScript from '@/components/CanonicalHostScript';
import CanopiAuthReturnScript from '@/components/CanopiAuthReturnScript';
import Web3AuthConfigScript from '@/components/Web3AuthConfigScript';
import { refreshSessionFromCanopi } from '@/lib/auth-profile';
import { readSession, sessionToAuthUser, setSessionCookies } from '@/lib/auth-session';
import { cookies } from 'next/headers';
import { buildSiteNavLinks } from '@/lib/siteNav';
import { thisWeekNow } from '@/lib/this-week.server';
import { landingPadsEnabled } from '@/lib/landing-pads/flag';
import { SHARE_IMAGE, SITE_NAME, SITE_ORIGIN } from '@/lib/site-metadata';
import './globals.css';

// Self-hosted (src/fonts, from @fontsource-variable, OFL): a build must never depend on fetching Google Fonts,
// which failed two staging deploys on 7 Dec 2026.
const geistSans = localFont({
  src: '../fonts/geist-latin-wght-normal.woff2',
  variable: '--font-geist-sans',
  weight: '100 900',
  display: 'swap',
});

const geistMono = localFont({
  src: '../fonts/geist-mono-latin-wght-normal.woff2',
  variable: '--font-geist-mono',
  weight: '100 900',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Desirable Properties Challenge',
  description:
    'A living governance challenge to define, refine, and operationalize the Desirable Properties of a trustworthy Meta-Layer.',
  // Absolute URLs for og:image etc. Without this Next.js emits http://localhost:$PORT.
  metadataBase: new URL(SITE_ORIGIN),
  // Default share card. No title/description here so pages without their own
  // openGraph fall back to their <title> and meta description in crawlers.
  openGraph: {
    type: 'website',
    siteName: SITE_NAME,
    locale: 'en_US',
    images: [SHARE_IMAGE],
  },
  twitter: {
    card: 'summary_large_image',
    images: [SHARE_IMAGE],
  },
  // icons resolved automatically from src/app/icon.svg (Desirable Properties book cover)
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await readSession();
  let initialUser = sessionToAuthUser(session);
  if (session) {
    const refreshed = await refreshSessionFromCanopi(session);
    if (refreshed) {
      initialUser = {
        ...sessionToAuthUser(session)!,
        profileImage: refreshed.profileImage,
        canopiUserId: refreshed.canopiUserId,
      };
      if (refreshed.changed) {
        const store = await cookies();
        await setSessionCookies(
          store,
          {
            ...session,
            profileImage: refreshed.profileImage,
            canopiUserId: refreshed.canopiUserId,
          },
          store,
        );
      }
    }
  }
  // The header's "This week" tag reads the session store (vote and review times set from the admin).
  const week = await thisWeekNow();
  const navLinks = buildSiteNavLinks({
    landingPads: landingPadsEnabled(),
    currentSessionHref: week.session.href,
    thisWeek: { label: week.tag, tone: week.tone },
  });

  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full`}>
      <head>
        <CanonicalHostScript />
        <CanopiAuthReturnScript />
        <Web3AuthConfigScript />
      </head>
      <body className="flex min-h-dvh flex-col bg-slate-950 text-slate-100 antialiased">
        <SiteShell initialUser={initialUser} initialChecked navLinks={navLinks} accountSettings>
          {children}
        </SiteShell>
      </body>
    </html>
  );
}
