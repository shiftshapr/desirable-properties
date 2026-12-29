'use client';

import Link from 'next/link';
import { useState } from 'react';
import { LocalTime } from '@/components/time/LocalTime';
import { LIMITS, voiceHref, type IdeaGroup, type IdeasView, type PublicIdea } from '@/lib/session-ideas/core';

const GROUPS: { id: IdeaGroup; name: string; about: string; tone: string }[] = [
  { id: 'make', name: 'Claude makes a first version', about: 'Up to three a week, started as soon as the ideas are sorted. Each opens on its own pad, linked here.', tone: 'border-cyan-700/70 text-cyan-200' },
  { id: 'next', name: 'Next in line', about: 'Claude could start these. This week’s three places are taken.', tone: 'border-sky-700/70 text-sky-200' },
  { id: 'guide', name: 'Needs an answer or a vote first', about: 'Claude could help with these once somebody answers the question, or the ballot decides.', tone: 'border-amber-700/70 text-amber-200' },
  { id: 'people', name: 'For people to do', about: 'These need people, not software. Claude can prepare the background.', tone: 'border-emerald-700/70 text-emerald-200' },
  { id: 'under', name: 'Already under way', about: 'Raised in this session, and already moving.', tone: 'border-violet-700/70 text-violet-200' },
];

const btn = 'inline-flex items-center rounded-lg border px-3 py-1.5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50';
const plain = `${btn} border-slate-600 text-slate-100 hover:bg-slate-800`;
const field = 'w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100';
const small = 'text-sm text-cyan-300 underline hover:text-cyan-200 disabled:opacity-50';

/** Ends a phrase with a full stop, unless it already ends a sentence. */
const closed = (s: string) => (/[.?!”]$/.test(s) ? s : `${s}.`);

type Form = { idea: string; kind: 'note' | 'hold' | 'hide' | 'pad' | 'outcome'; id?: string };

export default function SessionIdeasList({ initial, turns, signInHref }: { initial: IdeasView; turns: number[]; signInHref: string }) {
  const [view, setView] = useState(initial);
  const [only, setOnly] = useState<IdeaGroup | null>(null);
  const [name, setName] = useState(initial.viewer.suggestedName ?? '');
  const [form, setForm] = useState<Form | null>(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ idea: string; error: boolean; text: string } | null>(null);
  const { open, viewer } = view;
  const nameOk = name.trim().length >= 2;

  async function send(idea: string, payload: Record<string, string>, after: string) {
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch(`/api/sessions/${encodeURIComponent(view.session)}/ideas`, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idea, ...payload }),
      });
      const json = (await res.json()) as IdeasView | { ok: false; error?: string };
      if (!json.ok) {
        setMessage({ idea, error: true, text: json.error || 'That did not work. Reload the page and try again.' });
        return;
      }
      setView(json);
      setForm(null);
      setText('');
      setMessage({ idea, error: false, text: after });
    } catch {
      setMessage({ idea, error: true, text: 'Could not reach the site. Try again.' });
    } finally {
      setBusy(false);
    }
  }

  const toggle = (next: Form, start = '') => {
    const same = form?.idea === next.idea && form.kind === next.kind && form.id === next.id;
    setForm(same ? null : next);
    setText(start);
    setMessage(null);
  };

  const nameField = (idea: string) => (
    <div>
      <label className="block text-sm text-slate-300" htmlFor={`idea-name-${idea}`}>Your name, as it will be shown</label>
      <input id={`idea-name-${idea}`} className={field} maxLength={80} value={name} onChange={(e) => setName(e.target.value)} required />
    </div>
  );

  function editor(x: PublicIdea) {
    if (!form || form.idea !== x.id) return null;
    const about = {
      note: { label: x.question ? 'Your answer' : 'What would you change, add or correct?', save: 'Post', max: LIMITS.note, min: LIMITS.noteMin },
      hold: { label: 'Why hold this idea? Shown publicly with your name.', save: 'Hold it', max: LIMITS.reason, min: LIMITS.reasonMin },
      hide: { label: 'Why hide this note? Shown publicly with your name.', save: 'Hide it', max: LIMITS.reason, min: LIMITS.reasonMin },
      pad: { label: 'The open pad’s address (empty to take it off)', save: 'Save', max: 300, min: 0 },
      outcome: { label: 'What came back, and where it goes next (empty to take it off)', save: 'Save', max: LIMITS.text, min: 0 },
    }[form.kind];
    const payload: Record<string, string> =
      form.kind === 'note' ? { action: 'note', name, body: text }
      : form.kind === 'pad' ? { action: 'pad', href: text }
      : form.kind === 'outcome' ? { action: 'outcome', text }
      : { action: form.kind, reason: text, ...(form.id ? { id: form.id } : {}) };
    return (
      <form
        className="mt-3 space-y-3 rounded-xl border border-slate-700 bg-slate-950/40 px-4 py-4"
        onSubmit={(e) => {
          e.preventDefault();
          void send(x.id, payload, form.kind === 'note' ? 'Posted.' : 'Saved.');
        }}
      >
        <div>
          <label className="block text-sm text-slate-300" htmlFor={`idea-text-${x.id}`}>{about.label}</label>
          <textarea id={`idea-text-${x.id}`} className={field} rows={form.kind === 'pad' ? 1 : 3} maxLength={about.max} value={text} onChange={(e) => setText(e.target.value)} />
        </div>
        {form.kind === 'note' ? nameField(x.id) : null}
        <div className="flex flex-wrap gap-2">
          <button type="submit" className={`${btn} border-cyan-300 bg-cyan-300 text-slate-950 hover:bg-cyan-200`} disabled={busy || text.trim().length < about.min || (form.kind === 'note' && !nameOk)}>
            {about.save}
          </button>
          <button type="button" className={plain} onClick={() => setForm(null)}>Cancel</button>
        </div>
      </form>
    );
  }

  function card(x: PublicIdea) {
    const helping = x.helpers.some((h) => h.mine);
    const status = x.outcome ? 'What came back is below' : x.padHref ? 'Ready to try' : x.page ? 'On its own page' : x.version === 'coming' ? 'Claude is making a first version' : x.version === 'closed' ? 'Its pad is closed' : null;
    return (
      <li key={x.id} id={`idea-${x.id}`} className="scroll-mt-24 rounded-xl border border-slate-700/80 bg-slate-900/40 px-4 py-4">
        {status ? <p className="text-xs font-semibold uppercase tracking-wide text-cyan-300">{status}</p> : null}
        <h4 className="text-lg font-semibold text-white">{x.title}</h4>
        <p className="mt-1 text-sm text-slate-400">
          {x.voices.map((v, i) => (
            <span key={`${v.name}-${v.t}-${i}`}>
              {i ? ' · ' : ''}
              {v.name},{' '}
              <a href={voiceHref(v, turns)} className="font-mono text-[0.9em] tabular-nums text-cyan-300 hover:text-cyan-200">
                {v.session ? `${v.session.slice(-10)} ` : ''}{v.clock}
              </a>
            </span>
          ))}
        </p>
        {x.quote ? <blockquote className="mt-2 border-l-2 border-cyan-700 pl-3 text-slate-200">“{x.quote}”</blockquote> : null}
        {x.text ? <p className="mt-2">{x.group === 'make' ? <strong className="text-white">First version: </strong> : null}{x.text}</p> : null}
        {x.pad ? <p className="mt-1 text-sm text-slate-300">On its pad: {closed(x.pad)}</p> : null}
        {x.question ? <p className="mt-2"><strong className="text-amber-200">Question for everyone: </strong>{x.question}</p> : null}
        {x.waitsFor ? <p className="mt-2"><strong className="text-amber-200">Waits for: </strong>{closed(x.waitsFor)}</p> : null}
        {x.outcome ? <p className="mt-2"><strong className="text-white">What came back: </strong>{x.outcome}</p> : null}

        {x.helpers.length ? <p className="mt-2 text-sm text-emerald-200">Offered to help: {x.helpers.map((h) => h.name).join(', ')}</p> : null}
        {x.notes.length ? (
          <ul className="mt-3 space-y-2 border-t border-slate-800 pt-3">
            {x.notes.map((n) => (
              <li key={n.id} className="text-sm">
                {n.hidden ? (
                  <span className="text-slate-400">A note by {n.name} was hidden by {n.hidden.by}: {n.hidden.reason}</span>
                ) : (
                  <>
                    <strong className="text-white">{n.name}</strong> <span className="text-slate-400"><LocalTime iso={n.at} /></span>
                    <span className="mt-0.5 block whitespace-pre-line break-words text-slate-200">{n.body}</span>
                    {n.mine ? (
                      <button type="button" className={small} disabled={busy} onClick={() => void send(x.id, { action: 'remove', id: n.id }, 'Removed.')}>Remove my note</button>
                    ) : viewer.council || viewer.admin ? (
                      <button type="button" className={small} onClick={() => toggle({ idea: x.id, kind: 'hide', id: n.id })}>Hide (council)</button>
                    ) : null}
                  </>
                )}
              </li>
            ))}
          </ul>
        ) : null}

        <div className="mt-3 flex flex-wrap items-center gap-2">
          {x.page ? (
            <a href={x.page} className={`${btn} border-cyan-300 bg-cyan-300 text-slate-950 no-underline hover:bg-cyan-200`}>Open its page</a>
          ) : null}
          {x.padHref ? (
            <a href={x.padHref} className={`${btn} border-cyan-300 bg-cyan-300 text-slate-950 no-underline hover:bg-cyan-200`} rel="noopener noreferrer">Try it on its pad</a>
          ) : null}
          {open && viewer.signedIn ? (
            <>
              <button type="button" className={plain} aria-expanded={form?.idea === x.id && form.kind === 'note'} onClick={() => toggle({ idea: x.id, kind: 'note' })}>
                {x.question ? 'Answer' : 'Add or correct something'}
              </button>
              {helping ? (
                <button type="button" className={plain} disabled={busy} onClick={() => void send(x.id, { action: 'unhelp' }, 'Your offer is taken off.')}>Take back my offer to help</button>
              ) : nameOk ? (
                <button type="button" className={plain} disabled={busy} onClick={() => void send(x.id, { action: 'help', name }, `Thank you. Your name is shown here as ${name.trim()}.`)}>I can help</button>
              ) : null}
            </>
          ) : null}
        </div>

        {x.yours ? (
          <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-300">
            You are credited here.
            {x.yourNameOff ? (
              <button type="button" className={small} disabled={busy} onClick={() => void send(x.id, { action: 'restore' }, 'Your name is back.')}>Put my name back</button>
            ) : (
              <button type="button" className={small} disabled={busy} onClick={() => void send(x.id, { action: 'unname' }, 'Your name is off this idea.')}>Take my name off</button>
            )}
            <button type="button" className={small} disabled={busy} onClick={() => void send(x.id, { action: 'takeback' }, 'Your part is taken back. If you change your mind, say so in the session chat below.')}>Take my idea back</button>
          </p>
        ) : null}
        {viewer.council || viewer.admin ? (
          <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm">
            <button type="button" className={small} onClick={() => toggle({ idea: x.id, kind: 'hold' })}>Hold this idea</button>
            {x.admin && !x.padHref && !x.page && x.version !== 'closed' && (x.version !== 'coming' || x.admin.failed) ? (
              <button type="button" className={small} disabled={busy} onClick={() => void send(x.id, { action: 'start' }, 'Claude starts on it within a few minutes, and its pad opens by itself.')}>
                {x.admin.failed ? 'Try the first version again' : 'Have Claude make a first version'}
              </button>
            ) : null}
            {x.admin?.ownPad ? (
              x.version === 'closed' ? (
                <button type="button" className={small} disabled={busy} onClick={() => void send(x.id, { action: 'openpad' }, 'The pad is open again.')}>Open its pad again</button>
              ) : (
                <button type="button" className={small} disabled={busy} onClick={() => void send(x.id, { action: 'closepad' }, 'The pad is closed. What people wrote on it is kept.')}>Close its pad</button>
              )
            ) : viewer.admin ? (
              <button type="button" className={small} onClick={() => toggle({ idea: x.id, kind: 'pad' }, x.padHref ?? '')}>Pad address</button>
            ) : null}
            {viewer.admin ? <button type="button" className={small} onClick={() => toggle({ idea: x.id, kind: 'outcome' }, x.outcome ?? '')}>What came back</button> : null}
          </p>
        ) : null}
        {x.admin?.failed ? <p className="mt-2 text-sm text-amber-200">Claude’s last try at a first version did not work.</p> : null}
        {editor(x)}
        {message?.idea === x.id ? (
          <p role={message.error ? 'alert' : 'status'} className={`mt-2 text-sm ${message.error ? 'text-rose-300' : 'text-emerald-300'}`}>{message.text}</p>
        ) : null}
      </li>
    );
  }

  const present = GROUPS.map((g) => ({ ...g, ideas: view.ideas.filter((x) => x.group === g.id) })).filter((g) => g.ideas.length);
  return (
    <div className="mt-4">
      <div role="group" aria-label="Show one kind of idea" className="flex flex-wrap gap-2">
        {present.map((g) => (
          <button
            key={g.id}
            type="button"
            aria-pressed={only === g.id}
            onClick={() => setOnly(only === g.id ? null : g.id)}
            className={`${btn} ${g.tone} ${only === g.id ? 'bg-slate-800' : 'hover:bg-slate-900'}`}
          >
            <span className="mr-2 text-base text-white">{g.ideas.length}</span>{g.name}
          </button>
        ))}
        {only ? <button type="button" className={plain} onClick={() => setOnly(null)}>Show all</button> : null}
      </div>
      {message && !view.ideas.some((x) => x.id === message.idea) ? (
        <p role={message.error ? 'alert' : 'status'} className={`mt-3 text-sm ${message.error ? 'text-rose-300' : 'text-emerald-300'}`}>{message.text}</p>
      ) : null}
      {open && !viewer.signedIn ? (
        <p className="mt-3 text-sm text-slate-300">
          <Link href={signInHref} className="text-cyan-300 underline hover:text-cyan-200">Sign in</Link> to answer, correct something or offer to help.
        </p>
      ) : null}
      {present.filter((g) => !only || g.id === only).map((g) => (
        <div key={g.id} className="mt-6">
          <h3 className={`text-lg font-semibold ${g.tone.split(' ')[1]}`}>{g.name}</h3>
          <p className="mt-1 text-sm text-slate-400">{g.about}</p>
          <ul className="mt-3 space-y-3">{g.ideas.map(card)}</ul>
        </div>
      ))}
      {view.held.length ? (
        <ul className="mt-6 space-y-1 text-sm text-slate-400">
          {view.held.map((h) => (
            <li key={h.id}>
              On hold: {h.title}. {h.by}: {h.reason}{' '}
              {viewer.council || viewer.admin ? (
                <button type="button" className={small} disabled={busy} onClick={() => void send(h.id, { action: 'release' }, 'Back on the page.')}>Put it back</button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
      <p className="mt-5 text-sm text-slate-400">
        Is one of these yours and not what you meant? Say so under it. If your account carries the name shown, you can also take your name off
        or take the idea back; otherwise ask in the session chat below.
      </p>
    </div>
  );
}
