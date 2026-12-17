'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '@/lib/auth-context';
import { refreshSessionIdToken } from '@/lib/web3auth-login';
import {
  answerLine,
  changedFields,
  currentText,
  EXISTS_STATUS_LABEL,
  existsGroups,
  STATUS_LABEL,
  type IdeaField,
  type IdeaQuote,
  type IdeaState,
  type IdeaSuggestion,
} from '@/lib/pads/idea-pad-core';

/**
 * An idea pad (Gov Hub pad kind `idea`, interface-gov-hub docs/IDEA-PADS.md). Everything is read from and written to
 * Gov Hub through /api/pads/ideas/<slug>/…; Gov Hub decides who may do what, and the buttons only show what it allows.
 * Text being typed is kept in this browser until Gov Hub has it (owner, 11 Dec 2026: "I should not lose my work on a
 * pad").
 */
type LoadState = { kind: 'loading' } | { kind: 'private' } | { kind: 'error'; text: string } | { kind: 'ready'; pad: IdeaState };

const box = 'rounded-xl border border-slate-800 bg-slate-900/40 p-4';
const btn = 'rounded-lg px-3 py-1.5 text-sm font-semibold disabled:opacity-50';
const btnMain = `${btn} bg-emerald-600 text-white hover:bg-emerald-500`;
const btnQuiet = `${btn} border border-slate-600 text-slate-200 hover:bg-slate-800`;
const input = 'w-full rounded-lg border border-slate-700 bg-slate-950 p-2 text-sm text-slate-100';

function when(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

async function fetchWithFreshToken(url: string, init?: RequestInit): Promise<Response> {
  const res = await fetch(url, init);
  if (res.status !== 401) return res;
  const refreshed = await refreshSessionIdToken().catch(() => false);
  return refreshed ? fetch(url, init) : res;
}

/** Text boxes keep what is typed in this browser until it is saved. */
function useDrafts(slug: string) {
  const key = `idea-pad-drafts:${slug}`;
  // Read once on the client. The first render (server and client alike) is "Loading…", which shows no box, so the
  // restored drafts cannot make the two renders differ.
  const [drafts, setDrafts] = useState<Record<string, string>>(() => {
    if (typeof window === 'undefined') return {};
    try {
      const v = JSON.parse(window.localStorage.getItem(key) || '{}');
      return v && typeof v === 'object' ? v : {};
    } catch {
      return {};
    }
  });
  const write = useCallback(
    (k: string, v: string | null) =>
      setDrafts((d) => {
        const next = { ...d };
        if (v) next[k] = v;
        else delete next[k];
        try {
          window.localStorage.setItem(key, JSON.stringify(next));
        } catch {
          /* storage full or private browsing */
        }
        return next;
      }),
    [key],
  );
  return [drafts, write] as const;
}

function Quote({ q, person, words }: { q: IdeaQuote; person: string; words?: string | null }) {
  return (
    <blockquote className="border-l-4 border-emerald-700 pl-3 text-slate-200">
      <p className="italic">&ldquo;{words || q.text}&rdquo;</p>
      <p className="mt-1 text-xs text-slate-400">
        {q.by || person}
        {q.at ? `, ${q.at}` : ''}
        {q.href ? (
          <>
            {' · '}
            <a className="underline" href={q.href}>
              where this was said
            </a>
          </>
        ) : null}
      </p>
    </blockquote>
  );
}

function Section({ title, children, id }: { title: string; children: React.ReactNode; id?: string }) {
  return (
    <section id={id} className="border-t border-slate-800 pt-6">
      <h2 className="text-xl font-bold text-white">{title}</h2>
      <div className="mt-4 space-y-4">{children}</div>
    </section>
  );
}


// A host's link to a picture (a mockup, a screenshot) shows as the picture, with its label as the caption (owner,
// 17 Dec 2026: "I don't see the mockup"). Other links stay links.
function isImageLink(l: { href: string }): boolean {
  return /\.(png|jpe?g|gif|webp|svg)(\?|#|$)/i.test(l.href);
}

export default function IdeaPadClient({ slug }: { slug: string }) {
  const { user, checked, login, loginBusy } = useAuth();
  const [state, setState] = useState<LoadState>({ kind: 'loading' });
  const [reload, setReload] = useState(0);
  const [busy, setBusy] = useState<string | null>(null);
  const [flash, setFlash] = useState<{ ok: boolean; text: string } | null>(null);
  const [drafts, setDraft] = useDrafts(slug);
  const [editing, setEditing] = useState<Record<string, boolean>>({});
  const [answerMode, setAnswerMode] = useState<Record<string, 'no' | 'write' | undefined>>({});
  const [credit, setCredit] = useState<'name' | 'link'>('name');
  const [showHistory, setShowHistory] = useState(false);
  const base = `/api/pads/ideas/${encodeURIComponent(slug)}`;
  const polls = useRef(0);

  useEffect(() => {
    if (!checked) return;
    let cancelled = false;
    const load = async () => {
      // Signed in: what this person may do. If Gov Hub does not know them for this pad, the public view.
      let res = user ? await fetchWithFreshToken(`${base}/me/`, { cache: 'no-store' }) : null;
      if (!res || !res.ok) res = await fetch(`${base}/`, { cache: 'no-store' });
      const data = await res.json().catch(() => ({}));
      if (cancelled) return;
      if (res.status === 404) setState({ kind: 'private' });
      else if (!res.ok || !data.content) setState({ kind: 'error', text: data.error || 'The pad could not be loaded.' });
      else setState({ kind: 'ready', pad: data as IdeaState });
    };
    load().catch(() => {
      if (!cancelled) setState({ kind: 'error', text: 'The pad could not be loaded. Try again in a moment.' });
    });
    return () => {
      cancelled = true;
    };
  }, [checked, user, base, reload]);

  // While a redraft is being written from an answer (about a minute), refresh quietly until it is in.
  const pending = state.kind === 'ready' && (state.pad.suggestions || []).some((s) => s.status === 'queued');
  useEffect(() => {
    if (!pending) {
      polls.current = 0;
      return;
    }
    if (polls.current >= 40) return;
    const t = setTimeout(() => {
      polls.current += 1;
      setReload((n) => n + 1);
    }, 5000);
    return () => clearTimeout(t);
  }, [pending, state]);

  async function act(key: string, action: string, body: Record<string, unknown> = {}, ok = 'Saved.', clear: string[] = []) {
    setBusy(key);
    setFlash(null);
    try {
      const res = await fetchWithFreshToken(`${base}/${action}/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFlash({ ok: false, text: res.status === 401 ? 'Your sign-in has expired. Sign in again; what you typed is kept.' : data.error || 'That did not work. Try again.' });
        return false;
      }
      if (data.state) setState({ kind: 'ready', pad: data.state as IdeaState });
      clear.forEach((k) => setDraft(k, null));
      setFlash({ ok: true, text: ok });
      return true;
    } catch {
      setFlash({ ok: false, text: 'That did not work. Try again. What you typed is kept.' });
      return false;
    } finally {
      setBusy(null);
    }
  }

  if (state.kind === 'loading') return <main className="mx-auto max-w-3xl px-4 py-12 text-slate-300">Loading the pad…</main>;
  if (state.kind === 'error') return <main className="mx-auto max-w-3xl px-4 py-12 text-red-300">{state.text}</main>;
  if (state.kind === 'private') {
    return (
      <main className="mx-auto max-w-2xl px-4 py-12 text-slate-200">
        <h1 className="text-2xl font-bold text-white">A private pad</h1>
        <p className="mt-3">
          This pad is still private. Only the person it belongs to, and the people they invited, can open it.
        </p>
        {user ? (
          <p className="mt-3 text-sm text-slate-400">
            You are signed in, but this address is not one the pad is open to. If you were invited with another address, sign
            in with that one.
          </p>
        ) : (
          <>
            <p className="mt-3 text-sm text-slate-400">
              If it is your idea or you were invited, sign in with that email address. There is no password: we send a one-time
              code.
            </p>
            <p className="mt-4">
              <button type="button" className={btnMain} disabled={loginBusy} onClick={() => void login()}>
                {loginBusy ? 'Signing in…' : 'Sign in'}
              </button>
            </p>
          </>
        )}
      </main>
    );
  }

  const pad = state.pad;
  const c = pad.content;
  const me = pad.me;
  const owner = me.owner;
  const host = me.host;
  const live = pad.status !== 'proposed';
  const quotes: Record<string, IdeaQuote> = Object.fromEntries(c.quotes.map((q) => [q.id, q]));
  const opp = c.variant === 'opportunity';
  const offered = (pad.suggestions || []).filter((s) => s.status === 'offered');
  const held = (pad.suggestions || []).filter((s) => s.status === 'held');
  const queued = (pad.suggestions || []).some((s) => s.status === 'queued');
  const fieldLabel = (id: string) => c.fields.find((f) => f.id === id)?.label || id;

  function fieldBlock(f: IdeaField) {
    const text = currentText(f, pad);
    const key = `field:${f.id}`;
    const open = editing[f.id] || drafts[key] !== undefined;
    return (
      <div key={f.id} className={box}>
        <h3 className="font-semibold text-emerald-300">{f.label}</h3>
        {open && owner && live ? (
          <div className="mt-2 space-y-2">
            <textarea
              className={input}
              rows={4}
              aria-label={f.label}
              value={drafts[key] ?? text}
              onChange={(e) => setDraft(key, e.target.value)}
            />
            <div className="flex gap-2">
              <button
                type="button"
                className={btnMain}
                disabled={busy === key}
                onClick={async () => {
                  if (await act(key, 'edit', { fields: { [f.id]: drafts[key] ?? text } }, 'Saved as a new version.', [key])) {
                    setEditing((e) => ({ ...e, [f.id]: false }));
                  }
                }}
              >
                Save
              </button>
              <button
                type="button"
                className={btnQuiet}
                onClick={() => {
                  setDraft(key, null);
                  setEditing((e) => ({ ...e, [f.id]: false }));
                }}
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <>
            {text ? (
              <p className="mt-2 whitespace-pre-wrap text-slate-100">{text}</p>
            ) : (
              <p className="mt-2 text-sm text-slate-500">{f.hint ? `Not said yet. ${f.hint}` : 'Not said yet.'}</p>
            )}
            {pad.version === 1 && f.from.length ? (
              <p className="mt-2 text-xs text-slate-400">
                From {owner ? 'your' : `${c.person}'s`} words at {[...new Set(f.from.map((id) => quotes[id]?.at || id))].join(', ')}
              </p>
            ) : null}
            {owner && live ? (
              <button type="button" className={`${btnQuiet} mt-3`} onClick={() => setEditing((e) => ({ ...e, [f.id]: true }))}>
                {text ? 'Change this' : 'Write this'}
              </button>
            ) : null}
          </>
        )}
      </div>
    );
  }

  function suggestionBlock(s: IdeaSuggestion) {
    const fields = s.fields || {};
    const key = `use:${s.id}`;
    return (
      <div key={s.id} className={`${box} border-emerald-800`}>
        <p className="text-sm text-slate-400">
          {s.byRole === 'host' ? `Suggested by ${s.byName || 'a host'}` : 'A new wording from your answer'}
          {s.status === 'held' ? ` · held: uses words ${c.person} never wrote (${s.heldTerms.join(', ')})` : ''}
        </p>
        {s.explanation ? <p className="mt-1 text-sm text-slate-300">{s.explanation}</p> : null}
        {Object.entries(fields).map(([fid, text]) => (
          <div key={fid} className="mt-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">{fieldLabel(fid)}</p>
            <p className="mt-1 text-sm text-slate-400 line-through">{pad.fields[fid] || '(empty)'}</p>
            <p className="mt-1 whitespace-pre-wrap text-slate-100">{text}</p>
          </div>
        ))}
        <div className="mt-3 flex flex-wrap gap-2">
          {owner && s.status === 'offered' ? (
            <>
              <button type="button" className={btnMain} disabled={busy === key} onClick={() => void act(key, 'use', { suggestion: s.id }, 'Used. The proposal has a new version.')}>
                Use this
              </button>
              <button
                type="button"
                className={btnQuiet}
                onClick={() => {
                  Object.entries(fields).forEach(([fid, text]) => {
                    setDraft(`field:${fid}`, text);
                    setEditing((e) => ({ ...e, [fid]: true }));
                  });
                  void act(`d:${s.id}`, 'dismiss', { suggestion: s.id }, 'Copied into the boxes above. Change it and save.');
                }}
              >
                Edit it first
              </button>
              <button type="button" className={btnQuiet} disabled={busy === `d:${s.id}`} onClick={() => void act(`d:${s.id}`, 'dismiss', { suggestion: s.id }, 'Kept your wording.')}>
                Keep mine
              </button>
            </>
          ) : null}
          {host && s.status === 'held' ? (
            <>
              <button type="button" className={btnMain} disabled={busy === `r:${s.id}`} onClick={() => void act(`r:${s.id}`, 'release', { suggestion: s.id }, `Released. ${c.person} sees it now.`)}>
                Release to {c.person}
              </button>
              <button type="button" className={btnQuiet} disabled={busy === `d:${s.id}`} onClick={() => void act(`d:${s.id}`, 'dismiss', { suggestion: s.id }, 'Dismissed.')}>
                Dismiss
              </button>
            </>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <main className="mx-auto max-w-3xl space-y-8 px-4 py-10 text-slate-200">
      <header>
        <p className="text-sm uppercase tracking-wide text-emerald-400">{opp ? 'Opportunity pad' : 'Idea pad'}</p>
        <h1 className="mt-1 text-3xl font-bold text-white">{pad.title}</h1>
        <p className="mt-2 text-sm text-slate-400">
          {c.person}&apos;s {opp ? 'opportunity' : 'idea'} · {STATUS_LABEL[pad.status]} · {pad.open ? 'open to the public' : 'private: only you, the hosts and the people invited'}
          {pad.version > 1 ? ` · version ${pad.version}` : ''}
        </p>
        {c.intro && owner ? <p className="mt-3">{c.intro}</p> : null}
        {!owner && me.invited ? <p className="mt-3 text-sm text-slate-300">{c.person} invited you to read this and comment.</p> : null}
        {flash ? (
          <p role="status" className={`mt-3 text-sm ${flash.ok ? 'text-emerald-300' : 'text-red-300'}`}>
            {flash.text}
          </p>
        ) : null}
      </header>

      {pad.status === 'proposed' ? (
        <div className={box}>
          <p className="font-semibold text-white">This idea was proposed{pad.proposedAt ? ` on ${when(pad.proposedAt)}` : ''}.</p>
          {pad.proposedHref ? (
            <p className="mt-1">
              <a className="underline" href={pad.proposedHref}>
                See where it went
              </a>
            </p>
          ) : null}
          {pad.proposedNote ? <p className="mt-1 text-sm">{pad.proposedNote}</p> : null}
        </div>
      ) : null}

      <Section title={opp ? 'In their words' : owner ? 'In your words' : `In ${c.person}'s words`}>
        {c.source.title ? (
          <p className="text-sm text-slate-400">
            {c.source.href ? (
              <a className="underline" href={c.source.href}>
                {c.source.title}
              </a>
            ) : (
              c.source.title
            )}
          </p>
        ) : null}
        {c.quotes.map((q) => (
          <Quote key={q.id} q={q} person={c.person} />
        ))}
      </Section>

      <Section title={opp ? 'The opportunity so far' : 'The proposal so far'} id="proposal">
        {owner && live ? <p className="text-sm text-slate-400">Only you change it. Every version is kept.</p> : null}
        {queued ? <p className="text-sm text-slate-400">Writing a new wording from your answer. This takes about a minute.</p> : null}
        {offered.map(suggestionBlock)}
        {host ? held.map(suggestionBlock) : null}
        {c.fields.map(fieldBlock)}
      </Section>

      {c.exists && existsGroups(c.exists).length ? (
        <Section title={c.exists.title || 'What already exists'} id="exists">
          <p className="text-sm text-slate-400">
            From the hosts{c.exists.asOf ? `, as of ${c.exists.asOf}` : ''}. This is not {owner ? 'your' : `${c.person}'s`} proposal: it is what already exists, so the proposal can build on it.
          </p>
          {c.exists.intro ? <p>{c.exists.intro}</p> : null}
          {existsGroups(c.exists).map((g) => (
            <div key={g.status} className="space-y-3">
              <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-400">{EXISTS_STATUS_LABEL[g.status]}</h3>
              {g.items.map((it) => (
                <div key={it.id} className={`${box} ${g.status === 'live' ? 'border-emerald-900' : g.status === 'built' ? 'border-amber-900' : 'border-slate-700 border-dashed'}`}>
                  <p className="font-semibold text-white">
                    {it.title}
                    <span className={`ml-2 rounded px-1.5 py-0.5 text-xs font-medium ${g.status === 'live' ? 'bg-emerald-900/60 text-emerald-200' : g.status === 'built' ? 'bg-amber-900/60 text-amber-200' : 'bg-slate-800 text-slate-300'}`}>
                      {EXISTS_STATUS_LABEL[it.status]}
                    </span>
                  </p>
                  {it.since ? <p className="mt-0.5 text-xs text-slate-400">{it.since}</p> : null}
                  <p className="mt-2 text-sm text-slate-200">{it.text}</p>
                  {it.links.some(isImageLink) ? (
                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                      {it.links.filter(isImageLink).map((l) => (
                        <figure key={l.href} className="m-0">
                          <a href={l.href} target="_blank" rel="noopener noreferrer" title="Open full size">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={l.href} alt={l.label} loading="lazy" className="w-full rounded border border-slate-700" />
                          </a>
                          <figcaption className="mt-1 text-xs text-slate-400">{l.label}</figcaption>
                        </figure>
                      ))}
                    </div>
                  ) : null}
                  {it.links.some((l) => !isImageLink(l)) ? (
                    <p className="mt-2 text-sm">
                      {it.links.filter((l) => !isImageLink(l)).map((l, i) => (
                        <span key={l.href}>
                          {i ? ' · ' : ''}
                          <a className="underline" href={l.href}>
                            {l.label}
                          </a>
                        </span>
                      ))}
                    </p>
                  ) : null}
                  {it.relatesTo.length ? (
                    <p className="mt-2 text-xs text-slate-400">
                      Relates to what {owner ? 'you' : c.person} said at {[...new Set(it.relatesTo.map((id) => quotes[id]?.at || id))].join(', ')}
                    </p>
                  ) : null}
                </div>
              ))}
            </div>
          ))}
        </Section>
      ) : null}

      {c.questions.length ? (
        <Section title={owner ? 'Questions for you' : `Questions for ${c.person}`}>
          {c.questions.map((q) => {
            const a = pad.answers[q.id];
            const mode = answerMode[q.id];
            const key = `answer:${q.id}`;
            return (
              <div key={q.id} className={box}>
                <p className="font-medium text-white">{q.text}</p>
                {quotes[q.quote.id] ? (
                  <div className="mt-2">
                    <Quote q={quotes[q.quote.id]} person={c.person} words={q.quote.words} />
                  </div>
                ) : null}
                {a ? (
                  <p className="mt-3 text-sm">
                    <span className="font-semibold">{owner ? 'Your answer' : 'Answer'}: </span>
                    {answerLine(a)}
                  </p>
                ) : (
                  <p className="mt-3 text-sm text-slate-500">Not answered yet.</p>
                )}
                {owner && live ? (
                  mode ? (
                    <div className="mt-3 space-y-2">
                      <label className="block text-sm text-slate-300" htmlFor={key}>
                        {mode === 'no' ? 'What did you mean instead?' : 'Your answer'}
                      </label>
                      <textarea id={key} className={input} rows={3} value={drafts[key] ?? ''} onChange={(e) => setDraft(key, e.target.value)} />
                      <p className="text-xs text-slate-500">Your words can change the proposal. You decide whether to use the new wording.</p>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          className={btnMain}
                          disabled={busy === key || (mode === 'write' && !(drafts[key] || '').trim())}
                          onClick={async () => {
                            if (await act(key, 'answer', { question: q.id, choice: mode === 'no' ? 'no' : null, text: drafts[key] || '' }, 'Answer saved.', [key])) {
                              setAnswerMode((m) => ({ ...m, [q.id]: undefined }));
                            }
                          }}
                        >
                          Save answer
                        </button>
                        <button type="button" className={btnQuiet} onClick={() => setAnswerMode((m) => ({ ...m, [q.id]: undefined }))}>
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button type="button" className={btnQuiet} disabled={busy === key} onClick={() => void act(key, 'answer', { question: q.id, choice: 'yes' }, 'Answer saved.')}>
                        Yes
                      </button>
                      <button type="button" className={btnQuiet} onClick={() => setAnswerMode((m) => ({ ...m, [q.id]: 'no' }))}>
                        No
                      </button>
                      <button type="button" className={btnQuiet} onClick={() => setAnswerMode((m) => ({ ...m, [q.id]: 'write' }))}>
                        Write an answer instead
                      </button>
                    </div>
                  )
                ) : null}
              </div>
            );
          })}
        </Section>
      ) : null}

      {owner || host ? (
        <Section title="Who can see it">
          <div className={box}>
            {pad.open ? (
              <p>Open to the public: anyone can read it and anyone signed in can comment. New open ideas are mentioned in the weekly verification and voting emails.</p>
            ) : (
              <p>Private: only {owner ? 'you' : c.person}, the hosts and the people invited can read it and comment.</p>
            )}
            {owner ? (
              <button
                type="button"
                className={`${pad.open ? btnQuiet : btnMain} mt-3`}
                disabled={busy === 'open'}
                onClick={() => void act('open', pad.open ? 'close' : 'open', {}, pad.open ? 'Private again. Comments are kept.' : 'Open to the public.')}
              >
                {pad.open ? 'Make it private again' : 'Open it to the public'}
              </button>
            ) : null}
          </div>
          <div className={box}>
            <h3 className="font-semibold text-white">Invite someone</h3>
            <p className="mt-1 text-sm text-slate-400">They get one email with the link and can read and comment, open or private.</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <input className={`${input} max-w-xs`} type="email" placeholder="Their email address" aria-label="Their email address" value={drafts['invite:email'] ?? ''} onChange={(e) => setDraft('invite:email', e.target.value)} />
              <input className={`${input} max-w-[12rem]`} placeholder="Name (optional)" aria-label="Their name" value={drafts['invite:name'] ?? ''} onChange={(e) => setDraft('invite:name', e.target.value)} />
              <button
                type="button"
                className={btnMain}
                disabled={busy === 'invite' || !(drafts['invite:email'] || '').trim()}
                onClick={() => void act('invite', 'invite', { email: drafts['invite:email'], name: drafts['invite:name'] || null }, 'Invited.', ['invite:email', 'invite:name'])}
              >
                Invite
              </button>
            </div>
            {(pad.invites || []).length ? (
              <ul className="mt-3 space-y-1 text-sm">
                {(pad.invites || []).map((i) => (
                  <li key={i.id} className="flex items-center gap-2">
                    <span>
                      {i.name ? `${i.name} ` : ''}&lt;{i.email}&gt;
                    </span>
                    <button type="button" className="text-xs underline" disabled={busy === `u:${i.id}`} onClick={() => void act(`u:${i.id}`, 'uninvite', { invite: i.id }, 'Invitation removed.')}>
                      remove
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        </Section>
      ) : null}

      <Section title="Comments" id="comments">
        {pad.comments.length ? (
          <ul className="space-y-3">
            {pad.comments.map((cm) => (
              <li key={cm.id} className={box}>
                <p className="text-xs text-slate-400">
                  {cm.by}
                  {cm.role === 'owner' ? ' (whose idea this is)' : cm.role === 'host' ? ' (host)' : ''} · {when(cm.at)}
                </p>
                {cm.hidden ? <p className="mt-1 text-sm italic text-slate-500">Hidden: {cm.hidden}</p> : <p className="mt-1 whitespace-pre-wrap">{cm.body}</p>}
                {(owner || host) && !cm.hidden ? (
                  <button type="button" className="mt-2 text-xs underline" disabled={busy === `h:${cm.id}`} onClick={() => void act(`h:${cm.id}`, 'hide', { comment: cm.id }, 'Hidden.')}>
                    hide
                  </button>
                ) : null}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-slate-500">No comments yet.</p>
        )}
        {me.canComment ? (
          <div className="space-y-2">
            <textarea className={input} rows={3} aria-label="Your comment" placeholder="Ideas, concerns, offers to help. Shown with your name." value={drafts.comment ?? ''} onChange={(e) => setDraft('comment', e.target.value)} />
            <button type="button" className={btnMain} disabled={busy === 'comment' || !(drafts.comment || '').trim()} onClick={() => void act('comment', 'comment', { body: drafts.comment }, 'Comment posted.', ['comment'])}>
              Post comment
            </button>
          </div>
        ) : !user ? (
          <p className="text-sm">
            <button type="button" className="underline" disabled={loginBusy} onClick={() => void login()}>
              Sign in
            </button>{' '}
            to comment.
          </p>
        ) : null}
      </Section>

      {owner && live ? (
        <Section title="When it is ready">
          <div className={box}>
            {pad.status === 'ready' ? (
              <>
                <p>You said it is ready{pad.readyAt ? ` on ${when(pad.readyAt)}` : ''}. The hosts have been told.</p>
                <button type="button" className={`${btnQuiet} mt-3`} disabled={busy === 'reopen'} onClick={() => void act('reopen', 'reopen', {}, 'Back to developing.')}>
                  I want to keep working on it
                </button>
              </>
            ) : (
              <>
                {c.next ? <p>{c.next}</p> : null}
                <fieldset className="mt-3 space-y-1 text-sm">
                  <legend className="font-semibold">How should the proposal credit you?</legend>
                  <label className="flex items-center gap-2">
                    <input type="radio" name="credit" checked={credit === 'name'} onChange={() => setCredit('name')} /> With my name
                  </label>
                  <label className="flex items-center gap-2">
                    <input type="radio" name="credit" checked={credit === 'link'} onChange={() => setCredit('link')} /> With a link to my words only
                  </label>
                </fieldset>
                <button type="button" className={`${btnMain} mt-3`} disabled={busy === 'ready'} onClick={() => void act('ready', 'ready', { credit }, 'Marked ready. The hosts have been told.')}>
                  It is ready to propose
                </button>
              </>
            )}
          </div>
        </Section>
      ) : null}

      {host && live ? (
        <Section title="For hosts">
          <div className={box}>
            <h3 className="font-semibold text-white">Suggest a wording</h3>
            <p className="mt-1 text-sm text-slate-400">Only from {c.person}&apos;s own words. Nothing changes until {c.person} uses it.</p>
            <select className={`${input} mt-2 max-w-xs`} aria-label="Which part" value={drafts['suggest:field'] ?? c.fields[0]?.id} onChange={(e) => setDraft('suggest:field', e.target.value)}>
              {c.fields.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.label}
                </option>
              ))}
            </select>
            <textarea className={`${input} mt-2`} rows={3} aria-label="Suggested wording" value={drafts['suggest:text'] ?? ''} onChange={(e) => setDraft('suggest:text', e.target.value)} />
            <input className={`${input} mt-2`} placeholder="Which of their words it comes from" aria-label="Explanation" value={drafts['suggest:why'] ?? ''} onChange={(e) => setDraft('suggest:why', e.target.value)} />
            <button
              type="button"
              className={`${btnMain} mt-2`}
              disabled={busy === 'suggest' || !(drafts['suggest:text'] || '').trim()}
              onClick={() =>
                void act('suggest', 'suggest', { fields: { [drafts['suggest:field'] ?? c.fields[0]?.id]: drafts['suggest:text'] }, explanation: drafts['suggest:why'] || null }, 'Suggestion offered.', ['suggest:text', 'suggest:why'])
              }
            >
              Offer it
            </button>
          </div>
          {pad.status === 'ready' ? (
            <div className={box}>
              <h3 className="font-semibold text-white">Record where it was proposed</h3>
              <input className={`${input} mt-2`} placeholder="Link to the ballot or proposal" aria-label="Link" value={drafts['proposed:href'] ?? ''} onChange={(e) => setDraft('proposed:href', e.target.value)} />
              <input className={`${input} mt-2`} placeholder="A note (optional)" aria-label="Note" value={drafts['proposed:note'] ?? ''} onChange={(e) => setDraft('proposed:note', e.target.value)} />
              <button type="button" className={`${btnMain} mt-2`} disabled={busy === 'proposed' || !(drafts['proposed:href'] || '').trim()} onClick={() => void act('proposed', 'proposed', { href: drafts['proposed:href'], note: drafts['proposed:note'] || null }, 'Recorded.', ['proposed:href', 'proposed:note'])}>
                Record it
              </button>
            </div>
          ) : null}
        </Section>
      ) : null}

      {pad.history.length > 1 ? (
        <section className="border-t border-slate-800 pt-6">
          <button type="button" className="text-sm underline" onClick={() => setShowHistory((v) => !v)}>
            {showHistory ? 'Hide' : 'Show'} every version ({pad.history.length})
          </button>
          {showHistory ? (
            <ol className="mt-3 space-y-2 text-sm">
              {pad.history.map((h, i) => {
                const prev = i ? pad.history[i - 1].fields : {};
                const changed = i ? changedFields(c.fields, prev, h.fields) : [];
                return (
                  <li key={h.version}>
                    Version {h.version} · {when(h.at)} · {h.byRole === 'seed' ? 'drawn from the session' : h.byName || 'the person'}
                    {changed.length ? ` · changed: ${changed.map(fieldLabel).join(', ')}` : ''}
                    {h.note ? ` · ${h.note}` : ''}
                  </li>
                );
              })}
            </ol>
          ) : null}
        </section>
      ) : null}
    </main>
  );
}
