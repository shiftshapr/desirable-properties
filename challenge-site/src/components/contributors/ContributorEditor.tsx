'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth-context';
import { BACKGROUNDS, CONTRIBUTOR_LIMITS as MAX, EMPTY_PROFILE, type Background, type ContributorProfile } from '@/lib/contributors-core';
import type { OwnerView } from '@/lib/contributors.server';

const PRIMARY = 'inline-flex min-h-[2.5rem] items-center rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-60';
const SECONDARY = 'inline-flex min-h-[2.5rem] cursor-pointer items-center rounded-lg border border-slate-600 px-4 py-2 text-sm font-semibold text-white hover:border-slate-400 disabled:opacity-60';
const INPUT = 'mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100';
const CARD = 'rounded-xl border border-slate-800 bg-slate-900/40 p-5';
const SOURCES: Record<string, string> = { linkedin: 'your LinkedIn profile' };

type TextField = 'headline' | 'bio' | 'brings' | 'next';
const FIELDS: { key: TextField; label: string; hint?: string; rows: number }[] = [
  { key: 'headline', label: 'One line about you', hint: 'Shown under your name.', rows: 1 },
  { key: 'bio', label: 'About you', rows: 5 },
  { key: 'brings', label: 'What you bring', hint: 'Skills, experience, a community, a question you keep asking.', rows: 4 },
  { key: 'next', label: 'What you would like to work on next', rows: 3 },
];

/** The person's own form. Nothing here is public until they press Publish (a photo they pick themselves goes up at once). */
export default function ContributorEditor({ slug, name }: { slug: string; name: string }) {
  const { user, checked } = useAuth();
  const [view, setView] = useState<OwnerView | null | undefined>(undefined);
  const [form, setForm] = useState<ContributorProfile>(EMPTY_PROFILE);
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [message, setMessage] = useState<{ good: boolean; text: string } | null>(null);
  const id = user?.id;
  const api = `/api/contributors/${slug}`;

  const take = useCallback((v: OwnerView | null, fill: boolean) => {
    setView(v);
    if (v && fill) {
      setForm({ ...EMPTY_PROFILE, ...(v.draft ?? v.published ?? {}) });
      setDirty(false);
    }
  }, []);

  const read = useCallback(async () => {
    const body = await fetch(api, { cache: 'no-store' }).then((r) => r.json());
    if (!body.ok) throw new Error(body.message || 'Your page could not be loaded.');
    return body.view as OwnerView | null;
  }, [api]);

  useEffect(() => {
    if (!id) return;
    let stale = false;
    read().then((v) => !stale && take(v, true)).catch((e) => !stale && setMessage({ good: false, text: e.message }));
    return () => {
      stale = true;
    };
  }, [id, read, take]);

  // Typed work is never lost without a warning.
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  async function run(call: () => Promise<Response>, done: string, fill: boolean) {
    setBusy(true);
    setMessage(null);
    try {
      const res = await call();
      const body = await res.json().catch(() => ({}));
      if (!res.ok || !body.ok) throw new Error(body.message || 'It could not be saved. Please try again.');
      take(body.view !== undefined ? body.view : await read(), fill);
      setMessage({ good: true, text: done });
    } catch (err) {
      setMessage({ good: false, text: err instanceof Error ? err.message : 'It could not be saved.' });
    } finally {
      setBusy(false);
    }
  }
  const json = (path: string, method: string, body: object) => () =>
    fetch(api + path, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const save = (action: string, done: string, fill = true) => run(json('', 'PUT', { action, profile: form }), done, fill);
  const photo = (action: string, done: string) => run(json('/photo', 'POST', { action }), done, false);

  const change = (patch: Partial<ContributorProfile>) => {
    setForm((f) => ({ ...f, ...patch }));
    setDirty(true);
  };

  if (!checked) return <p className="mt-6 text-slate-400">Loading…</p>;
  if (!id) {
    return (
      <p className="mt-6 text-slate-300">
        <Link href={`/login?next=${encodeURIComponent(`/p/${slug}/edit`)}`} className="text-cyan-300 hover:text-cyan-200">Sign in</Link> to edit your page.
      </p>
    );
  }
  if (view === undefined) return <p role="status" className="mt-6 text-slate-300">{message?.text ?? 'Loading…'}</p>;
  if (view === null) {
    return (
      <p className="mt-6 text-slate-300">
        This account does not have {name}&rsquo;s page. If you are {name}, open <Link href={`/p/${slug}`} className="text-cyan-300 hover:text-cyan-200">the page</Link> and
        choose &ldquo;This is me&rdquo;.
      </p>
    );
  }

  const from = view.draft && view.draftSource !== 'own' ? SOURCES[view.draftSource ?? ''] ?? 'what we could find' : null;
  const links = [...form.links, ...(form.links.length < MAX.links ? [{ label: '', url: '' }] : [])];
  const status = message ? (
    <p role="status" className={`text-sm ${message.good ? 'text-emerald-300' : 'text-rose-300'}`}>{message.text}</p>
  ) : null;

  return (
    <div className="mt-4 space-y-6">
      <p className="text-slate-300">
        Your name and credits come from the book. Everything below is yours to add, change or leave empty.{' '}
        <Link href={`/p/${slug}`} className="text-cyan-300 hover:text-cyan-200">See your page</Link>
      </p>
      {view.hidden ? (
        <p className="rounded-lg border border-amber-700/60 bg-amber-950/30 px-4 py-3 text-sm text-amber-200">Your page is taken down. Nobody can see it until you put it back.</p>
      ) : null}
      {from ? (
        <div className="rounded-lg border border-cyan-700/60 bg-cyan-950/30 px-4 py-3 text-sm text-cyan-100">
          <p>We drafted this from {from}. Only you can see it. Change anything you like, then press Publish, or discard it.</p>
          <button type="button" disabled={busy} onClick={() => void save('discard', 'Draft discarded.')} className="mt-2 underline underline-offset-4">Discard the draft</button>
        </div>
      ) : view.draft ? (
        <p className="rounded-lg border border-slate-700 px-4 py-3 text-sm text-slate-300">You have a saved draft. It is not on your page yet.</p>
      ) : null}

      <section className={CARD} aria-labelledby="photo-heading">
        <h2 id="photo-heading" className="text-lg font-semibold text-white">Photo</h2>
        {view.draftPhoto ? (
          <div className="mt-3 flex flex-wrap items-center gap-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`${api}/photo?draft=1&v=${view.draftPhoto}`} alt="The photo we found for you" className="h-28 w-28 rounded-full border border-slate-700 object-cover" />
            <div className="text-sm">
              <p className="text-slate-300">We found this photo of you. Only you can see it. Use it on your page?</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <button type="button" disabled={busy} onClick={() => void photo('approve', 'The photo is on your page.')} className={PRIMARY}>Use this photo</button>
                <button type="button" disabled={busy} onClick={() => void photo('discard', 'The photo is deleted.')} className={SECONDARY}>No, delete it</button>
              </div>
            </div>
          </div>
        ) : null}
        <div className="mt-3 flex flex-wrap items-center gap-3">
          {view.photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={`${api}/photo?v=${view.photo}`} alt="Your photo" className="h-28 w-28 rounded-full border border-slate-700 object-cover" />
          ) : null}
          <label className={`${SECONDARY} focus-within:ring-2 focus-within:ring-cyan-300`}>
            {view.photo ? 'Change photo' : 'Add your photo'}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={busy}
              className="sr-only"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = '';
                if (f) void run(() => fetch(`${api}/photo`, { method: 'PUT', headers: { 'Content-Type': f.type }, body: f }), 'The photo is on your page.', false);
              }}
            />
          </label>
          {view.photo ? <button type="button" disabled={busy} onClick={() => void photo('remove', 'The photo is off your page.')} className={SECONDARY}>Remove</button> : null}
        </div>
        <p className="mt-2 text-xs text-slate-400">A photo you choose goes on your page straight away. We crop it to a square and remove hidden details such as where it was taken.</p>
      </section>

      <form
        className={`${CARD} space-y-5`}
        onSubmit={(e) => {
          e.preventDefault();
          void save('publish', 'Published. It is on your page now.');
        }}
      >
        {FIELDS.map((f) => (
          <label key={f.key} className="block">
            <span className="font-medium text-slate-100">{f.label}</span>
            {f.hint ? <span className="block text-sm text-slate-400">{f.hint}</span> : null}
            {f.rows === 1 ? (
              <input type="text" value={form[f.key]} maxLength={MAX[f.key]} onChange={(e) => change({ [f.key]: e.target.value })} className={INPUT} />
            ) : (
              <textarea value={form[f.key]} maxLength={MAX[f.key]} rows={f.rows} onChange={(e) => change({ [f.key]: e.target.value })} className={INPUT} />
            )}
          </label>
        ))}

        <fieldset>
          <legend className="font-medium text-slate-100">Links</legend>
          <div className="mt-1 space-y-2">
            {links.map((l, i) => {
              const set = (patch: object) => change({ links: links.map((x, j) => (j === i ? { ...x, ...patch } : x)).filter((x, j) => x.url || x.label || j === i) });
              return (
                <div key={i} className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
                  <input type="text" aria-label={`Link ${i + 1}: what it is`} placeholder="What it is" value={l.label} maxLength={MAX.linkLabel} onChange={(e) => set({ label: e.target.value })} className={INPUT} />
                  <input type="text" inputMode="url" aria-label={`Link ${i + 1}: web address`} placeholder="https://" value={l.url} maxLength={MAX.url} onChange={(e) => set({ url: e.target.value })} className={INPUT} />
                </div>
              );
            })}
          </div>
        </fieldset>

        <fieldset>
          <legend className="font-medium text-slate-100">Which of these describe you? (optional)</legend>
          <p className="text-sm text-slate-400">Choose any. We count the answers, without names, to show who made this book.</p>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {(Object.keys(BACKGROUNDS) as Background[]).map((b) => (
              <label key={b} className="flex items-center gap-2 text-sm text-slate-200">
                <input
                  type="checkbox"
                  checked={form.background.includes(b)}
                  onChange={(e) => change({ background: e.target.checked ? [...form.background, b] : form.background.filter((x) => x !== b) })}
                />
                {BACKGROUNDS[b]}
              </label>
            ))}
          </div>
          <label className="mt-3 flex items-center gap-2 text-sm text-slate-200">
            <input type="checkbox" checked={form.backgroundPublic} onChange={(e) => change({ backgroundPublic: e.target.checked })} />
            Also show my answers on my page
          </label>
        </fieldset>

        {view.canopiHandle ? (
          <label className="flex items-center gap-2 text-sm text-slate-200">
            <input type="checkbox" checked={form.showCanopi} onChange={(e) => change({ showCanopi: e.target.checked })} />
            Link my Canopi profile (@{view.canopiHandle})
          </label>
        ) : null}

        <div className="flex flex-wrap items-center gap-3 border-t border-slate-800 pt-4">
          <button type="submit" disabled={busy} className={PRIMARY}>Publish</button>
          <button type="button" disabled={busy} onClick={() => void save('draft', 'Draft saved. Only you can see it.')} className={SECONDARY}>Save as draft</button>
          {status}
        </div>
      </form>

      <section className={CARD} aria-labelledby="down-heading">
        <h2 id="down-heading" className="text-lg font-semibold text-white">{view.hidden ? 'Put your page back' : 'Take your page down'}</h2>
        <p className="mt-1 text-sm text-slate-400">
          {view.hidden ? 'Your page and your place in the contributors list come back as they were.' : 'Your page and your place in the contributors list disappear at once. Your credit in the book stays. You can put the page back at any time.'}
        </p>
        <button type="button" disabled={busy} onClick={() => void run(json('', 'PUT', { action: view.hidden ? 'show' : 'hide' }), view.hidden ? 'Your page is back.' : 'Your page is down.', false)} className={`${SECONDARY} mt-3`}>
          {view.hidden ? 'Put it back' : 'Take it down'}
        </button>
      </section>
    </div>
  );
}
