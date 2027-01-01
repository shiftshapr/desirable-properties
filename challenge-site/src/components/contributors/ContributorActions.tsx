'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth-context';
import { usePersonalLink } from '@/lib/attribution/use-personal-link';
import { SITE_ORIGIN } from '@/lib/site-metadata';

const PRIMARY = 'inline-flex min-h-[2.5rem] items-center rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-60';
const SECONDARY = 'inline-flex min-h-[2.5rem] items-center rounded-lg border border-slate-600 px-4 py-2 text-sm font-semibold text-white hover:border-slate-400';

/** Under a contributor's name: "This is me" for a visitor; edit and share for the person whose page it is. */
export default function ContributorActions({ slug, name, claimed }: { slug: string; name: string; claimed: boolean }) {
  const { user, checked } = useAuth();
  const link = usePersonalLink();
  const [mine, setMine] = useState(false);
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(false);
  const id = user?.id;

  useEffect(() => {
    if (!id) return;
    let stale = false;
    fetch('/api/contributors/me', { cache: 'no-store' })
      .then((r) => r.json())
      .then((b) => !stale && setMine(b.slug === slug))
      .catch(() => undefined);
    return () => {
      stale = true;
    };
  }, [id, slug]);

  async function claim(ev: React.FormEvent) {
    ev.preventDefault();
    setBusy(true);
    setMessage('');
    try {
      const res = await fetch(`/api/contributors/${slug}/claim`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ note }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || !body.ok) throw new Error(body.message || 'That did not work. Please try again.');
      if (body.result === 'yours') {
        window.location.assign(`/p/${slug}/edit`);
        return;
      }
      if (body.result === 'other_page') setMessage('Your account already has a contributor page. You can open it from your account page.');
      else {
        setSent(true);
        setMessage('Thank you. We could not match this account to the credits by ourselves, so we will check it. Come back here in a day or two and choose Edit your page.');
      }
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'That did not work. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(link.url(`${SITE_ORIGIN}/p/${slug}`));
      setMessage('Link copied.');
    } catch {
      setMessage('Copying is blocked in this browser. Copy the address from the address bar.');
    }
  }

  if (!checked) return <div className="mt-5 min-h-[2.5rem]" />;

  if (id && mine) {
    const url = link.url(`${SITE_ORIGIN}/p/${slug}`);
    return (
      <div className="mt-5">
        <div className="flex flex-wrap gap-2">
          <Link href={`/p/${slug}/edit`} className={PRIMARY}>Edit your page</Link>
          <a href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`} target="_blank" rel="noopener noreferrer" className={SECONDARY}>Share on LinkedIn</a>
          <button type="button" onClick={() => void copy()} className={SECONDARY}>Copy link</button>
        </div>
        <p role="status" className="mt-2 text-sm text-slate-300">{message}</p>
      </div>
    );
  }

  return (
    <div className="mt-5 text-sm">
      {sent ? null : !open ? (
        <button type="button" onClick={() => setOpen(true)} className={claimed ? 'text-slate-400 underline-offset-4 hover:text-cyan-200 hover:underline' : SECONDARY}>
          {claimed ? 'Is this you?' : 'This is me'}
        </button>
      ) : !id ? (
        <p className="text-slate-300">
          <Link href={`/login?next=${encodeURIComponent(`/p/${slug}`)}`} className="text-cyan-300 hover:text-cyan-200">Sign in</Link>{' '}
          with the account you used for the Desirable Properties, if you have one, then choose this again.
        </p>
      ) : (
        <form onSubmit={claim} className="max-w-xl space-y-3 rounded-lg border border-slate-700 bg-slate-950/60 p-4">
          <p className="text-slate-300">
            If you are {name}, you can add your photo, what you bring and more. We match your account to the credits first.
          </p>
          <label className="block">
            <span className="text-slate-200">Anything that helps us know it is you (optional)</span>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={800}
              rows={2}
              placeholder="For example, the email address you used when you sent your input"
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100"
            />
          </label>
          <button type="submit" disabled={busy} className={PRIMARY}>{busy ? 'Checking…' : 'This is me'}</button>
        </form>
      )}
      <p role="status" className="mt-2 max-w-xl text-slate-300">{message}</p>
    </div>
  );
}
