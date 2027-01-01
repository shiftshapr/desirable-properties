'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useAuth } from '@/lib/auth-context';
import { usePersonalLink } from '@/lib/attribution/use-personal-link';
import { getCanopiAppBase } from '@/lib/canopi-api';
import { SITE_ORIGIN } from '@/lib/site-metadata';

/**
 * "Invite people" on /account: the signed-in person's own link to Start here
 * (Daveed, 2027-01-01: referrals are captured as on Canopi). Canopi keeps the one count for the whole ecosystem. Every other
 * share button on the site carries the same credit (use-personal-link.ts).
 */
export default function InvitePeople() {
  const { user } = useAuth();
  const link = usePersonalLink();
  const [status, setStatus] = useState('');
  const mine = link.url(`${SITE_ORIGIN}/start-here`);

  async function copy() {
    try {
      await navigator.clipboard.writeText(mine);
      setStatus('Link copied.');
    } catch {
      setStatus('Copying is blocked in this browser. Select the link and copy it.');
    }
    window.setTimeout(() => setStatus(''), 4000);
  }

  return (
    <section id="invite" aria-labelledby="invite-heading" className="scroll-mt-24 rounded-xl border border-slate-800 bg-slate-900/40 px-5 py-5">
      <h2 id="invite-heading" className="text-xl font-semibold text-white">Invite people</h2>
      {!user ? (
        <p className="mt-3 text-sm text-slate-300">
          <Link href="/login?next=%2Faccount%23invite" className="text-cyan-300 hover:text-cyan-200">Sign in</Link> to get your own invite link.
        </p>
      ) : !link.id ? (
        <p className="mt-3 text-sm text-slate-300">Your invite link is not ready yet. Reload this page in a minute.</p>
      ) : (
        <>
          <p className="mt-3 text-sm text-slate-300">
            This is your own link to Start here. When someone new joins by it, you get the credit. The share buttons and
            the invite panels on this site use your link too while you are signed in.
          </p>
          <div className="mt-4 flex flex-col gap-2 sm:flex-row">
            <input
              type="text"
              readOnly
              value={mine}
              aria-label="Your invite link"
              onFocus={(e) => e.currentTarget.select()}
              className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-200"
            />
            <button type="button" onClick={() => void copy()} className="min-h-[2.5rem] rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400">
              Copy link
            </button>
          </div>
          <p role="status" aria-live="polite" className="mt-2 min-h-[1.25rem] text-sm text-emerald-300">{status}</p>
          <p className="mt-1 text-xs text-slate-400">
            Referrals count once across Canopi, Desirable Properties and Gov Hub, so someone who already has an account
            does not count. The link contains your Canopi account id. See your count on{' '}
            <a href={`${getCanopiAppBase()}/referrals`} target="_blank" rel="noopener noreferrer" className="text-cyan-300 hover:text-cyan-200">
              Canopi&apos;s referrals page
            </a>
            .
          </p>
        </>
      )}
    </section>
  );
}
