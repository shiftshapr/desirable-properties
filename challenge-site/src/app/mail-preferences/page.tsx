import { Suspense } from 'react';
import type { Metadata } from 'next';
import MailPreferencesClient from './MailPreferencesClient';

export const metadata: Metadata = {
  title: 'Email preferences – Desirable Properties',
  description: 'Choose how much Desirable Properties email you get, or leave the active list.',
  robots: { index: false, follow: false },
};

export default function MailPreferencesPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-xl px-4 py-10 text-slate-400">Loading…</div>}>
      <MailPreferencesClient />
    </Suspense>
  );
}
