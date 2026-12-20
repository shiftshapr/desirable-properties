'use client';

import { useEffect, useRef, useState } from 'react';
import { MODE_LABEL, NOTE_LIMITS, type NoteMode, type NotesView, type PublicNote } from '@/lib/meeting-notes/core';
import { LocalTime } from '@/components/time/LocalTime';

type Props = {
  /** The target session's date (YYYY-MM-DD), or "next". Fetched on mount, so cached pages still show it live. */
  date: string;
  /** "the 21 December session" */
  sessionLabel: string;
  initial?: NotesView | null;
  /** The record of a past session: no "closed" notice above the list, just the notes and their replies. */
  record?: boolean;
};

type Sent = { id: string; token: string };
const STORE_KEY = 'dp-meeting-note-tokens';
const REPLY_KEY = 'dp-meeting-note-reply-tokens';
const btn = 'inline-flex items-center rounded-lg px-3 py-1.5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50';
const field = 'w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100';

function readSent(key = STORE_KEY): Sent[] {
  try {
    const v = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(v) ? v.filter((x) => x && typeof x.id === 'string' && typeof x.token === 'string').slice(-50) : [];
  } catch {
    return [];
  }
}

/**
 * Send a note to the next meeting (Daveed, 14 Dec 2026): name or anonymous, the note, and read aloud or post in
 * chat. The list below is what the host reads from before and during the meeting; the host can tick a note off and
 * hide spam with a public reason. The sender's browser keeps a private token so they can take their note back.
 */
export default function MeetingNotes({ date, sessionLabel, initial, record = false }: Props) {
  const [view, setView] = useState<NotesView | null>(initial ?? null);
  const [name, setName] = useState('');
  const [body, setBody] = useState('');
  const [mode, setMode] = useState<NoteMode>('read');
  const [website, setWebsite] = useState('');
  const [sent, setSent] = useState<Sent[]>([]);
  const [sentReplies, setSentReplies] = useState<Sent[]>([]);
  const [replyFor, setReplyFor] = useState<string | null>(null);
  const [replyBody, setReplyBody] = useState('');
  const [replyName, setReplyName] = useState('');
  const [hideReplyFor, setHideReplyFor] = useState<string | null>(null);
  const replyShownAt = useRef<number>(0);
  const [hideFor, setHideFor] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const shownAt = useRef<number>(0);

  useEffect(() => {
    shownAt.current = Date.now();
    let live = true;
    const load = () =>
      fetch(`/api/sessions/notes/${encodeURIComponent(date)}`, { credentials: 'same-origin', cache: 'no-store' })
        .then((r) => r.json())
        .then((j: NotesView | { ok: false }) => {
          if (!live) return;
          setSent(readSent());
          setSentReplies(readSent(REPLY_KEY));
          if (j.ok) setView(j);
        })
        .catch(() => undefined);
    void load();
    // The host keeps this open during the meeting: new notes appear without a reload.
    const t = setInterval(load, 60_000);
    return () => {
      live = false;
      clearInterval(t);
    };
  }, [date]);

  if (!view) return <p className="mt-3 text-sm text-slate-400">Loading notes…</p>;
  const { open, viewer } = view;
  const apiDate = view.session.date;

  async function send(payload: Record<string, unknown>, after?: string) {
    setBusy(true);
    setError(null);
    setDone(null);
    try {
      const res = await fetch(`/api/sessions/notes/${encodeURIComponent(apiDate)}`, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as
        | (NotesView & { sent?: { id: string | null; removeToken: string | null }; sentReply?: { id: string | null; removeToken: string | null } })
        | { ok: false; error?: string };
      if (!json.ok) {
        setError(json.error || 'That did not work. Reload the page and try again.');
        return false;
      }
      setView(json);
      if (json.sent?.id && json.sent.removeToken) {
        const next = [...readSent(), { id: json.sent.id, token: json.sent.removeToken }];
        localStorage.setItem(STORE_KEY, JSON.stringify(next.slice(-50)));
        setSent(next);
      }
      if (json.sentReply?.id && json.sentReply.removeToken) {
        const next = [...readSent(REPLY_KEY), { id: json.sentReply.id, token: json.sentReply.removeToken }];
        localStorage.setItem(REPLY_KEY, JSON.stringify(next.slice(-50)));
        setSentReplies(next);
      }
      if (after) setDone(after);
      return true;
    } catch {
      setError('Could not reach the site. Try again.');
      return false;
    } finally {
      setBusy(false);
    }
  }

  const mine = (id: string) => sent.find((s) => s.id === id);
  const myReply = (id: string) => sentReplies.find((s) => s.id === id);

  function replies(n: PublicNote) {
    const list = n.replies ?? [];
    return (
      <div className="mt-3 border-l-2 border-violet-800/60 pl-3">
        {list.length ? (
          <ol className="space-y-2" aria-label={`Replies to the note from ${n.name ?? 'Anonymous'}`}>
            {list.map((r) => {
              const own = myReply(r.id);
              if (r.hidden) {
                return (
                  <li key={r.id} className="text-xs text-slate-400">
                    A reply was hidden by {r.hidden.by} on <LocalTime iso={r.hidden.at} />: {r.hidden.reason}
                  </li>
                );
              }
              return (
                <li key={r.id} className="text-sm">
                  <p className="text-slate-400">
                    <span className="text-slate-200">{r.name ?? 'Anonymous'}</span> replied (<LocalTime iso={r.createdAt} />)
                  </p>
                  <p className="mt-0.5 whitespace-pre-line text-slate-100">{r.body}</p>
                  <div className="mt-1 flex flex-wrap gap-3 text-xs">
                    {own ? (
                      <button type="button" className="text-cyan-300 underline disabled:opacity-50" disabled={busy} onClick={() => void send({ action: 'unreply', id: r.id, token: own.token }, 'Your reply was taken back.')}>
                        Take back my reply
                      </button>
                    ) : null}
                    {viewer.host ? (
                      <button type="button" className="text-amber-300 underline" onClick={() => setHideReplyFor(hideReplyFor === r.id ? null : r.id)}>
                        Hide reply (spam)
                      </button>
                    ) : null}
                  </div>
                  {hideReplyFor === r.id ? (
                    <form
                      className="mt-2 space-y-2"
                      onSubmit={async (e) => {
                        e.preventDefault();
                        if (await send({ action: 'hide-reply', id: r.id, reason }, 'Hidden. The reason is shown in its place.')) {
                          setHideReplyFor(null);
                          setReason('');
                        }
                      }}
                    >
                      <label className="block text-sm text-slate-300" htmlFor={`reply-hide-${r.id}`}>
                        Why hide it? Only for spam or abuse. Shown publicly with your name.
                      </label>
                      <textarea id={`reply-hide-${r.id}`} className={field} rows={2} maxLength={NOTE_LIMITS.reasonMax} value={reason} onChange={(e) => setReason(e.target.value)} required />
                      <button type="submit" className={`${btn} bg-amber-500 text-slate-950`} disabled={busy || reason.trim().length < NOTE_LIMITS.reasonMin}>
                        Hide this reply
                      </button>
                    </form>
                  ) : null}
                </li>
              );
            })}
          </ol>
        ) : null}
        {replyFor === n.id ? (
          <form
            className="mt-2 space-y-2"
            onSubmit={async (e) => {
              e.preventDefault();
              const ok = await send(
                { action: 'reply', id: n.id, name: replyName, body: replyBody, website, elapsedMs: Date.now() - replyShownAt.current },
                'Your reply is posted under the note.',
              );
              if (ok) {
                setReplyBody('');
                setReplyFor(null);
              }
            }}
          >
            <label className="block text-sm text-slate-300" htmlFor={`reply-body-${n.id}`}>
              Your reply
            </label>
            <textarea id={`reply-body-${n.id}`} className={field} rows={3} maxLength={NOTE_LIMITS.replyMax} value={replyBody} onChange={(e) => setReplyBody(e.target.value)} required />
            <label className="block text-sm text-slate-300" htmlFor={`reply-name-${n.id}`}>
              Your name (leave it empty to stay anonymous)
            </label>
            <input
              id={`reply-name-${n.id}`}
              className={field}
              maxLength={NOTE_LIMITS.nameMax}
              value={replyName}
              placeholder={viewer.suggestedName ? `For example ${viewer.suggestedName}` : 'Anonymous'}
              onChange={(e) => setReplyName(e.target.value)}
            />
            <div className="flex flex-wrap items-center gap-3">
              <button type="submit" className={`${btn} bg-violet-400 text-slate-950 hover:bg-violet-300`} disabled={busy || replyBody.trim().length < NOTE_LIMITS.replyMin}>
                Post my reply
              </button>
              <button type="button" className="text-sm text-slate-300 underline" onClick={() => setReplyFor(null)}>
                Cancel
              </button>
            </div>
          </form>
        ) : (
          <button
            type="button"
            className="mt-2 text-sm text-cyan-300 underline"
            onClick={() => {
              replyShownAt.current = Date.now();
              setReplyFor(n.id);
              setReplyBody('');
            }}
          >
            {list.length ? 'Reply' : 'Reply to this note'}
          </button>
        )}
      </div>
    );
  }

  const waiting = view.notes.filter((n) => n.status === 'waiting');
  const finished = view.notes.filter((n) => n.status === 'done');
  const hidden = view.notes.filter((n) => n.status === 'hidden');

  function item(n: PublicNote) {
    const own = mine(n.id);
    return (
      <li key={n.id} className={`rounded-xl border px-4 py-3 ${n.status === 'done' ? 'border-slate-800 bg-slate-900/20 text-slate-400' : 'border-violet-800/60 bg-slate-900/40'}`}>
        <p className="text-sm text-slate-400">
          <span className="mr-2 rounded border border-violet-600/70 px-1.5 text-xs text-violet-200">{MODE_LABEL[n.mode]}</span>
          From <span className="text-slate-200">{n.name ?? 'Anonymous'}</span> (<LocalTime iso={n.createdAt} />)
          {n.done ? <> · {n.mode === 'read' ? 'Read' : 'Posted'} by {n.done.by}</> : null}
        </p>
        <p className="mt-2 whitespace-pre-line text-slate-100">{n.body}</p>
        <div className="mt-2 flex flex-wrap items-center gap-3 text-sm">
          {viewer.host ? (
            <>
              <button
                type="button"
                className="text-emerald-300 underline disabled:opacity-50"
                disabled={busy}
                onClick={() => void send({ action: n.status === 'done' ? 'undone' : 'done', id: n.id })}
              >
                {n.status === 'done' ? 'Untick' : n.mode === 'read' ? 'Mark as read' : 'Mark as posted'}
              </button>
              <button type="button" className="text-amber-300 underline" onClick={() => setHideFor(hideFor === n.id ? null : n.id)}>
                Hide (spam)
              </button>
            </>
          ) : null}
          {own && open ? (
            <button type="button" className="text-cyan-300 underline disabled:opacity-50" disabled={busy} onClick={() => void send({ action: 'remove', id: n.id, token: own.token }, 'Your note was taken back.')}>
              Take back my note
            </button>
          ) : null}
        </div>
        {hideFor === n.id ? (
          <form
            className="mt-2 space-y-2"
            onSubmit={async (e) => {
              e.preventDefault();
              if (await send({ action: 'hide', id: n.id, reason }, 'Hidden. The reason is shown in its place.')) {
                setHideFor(null);
                setReason('');
              }
            }}
          >
            <label className="block text-sm text-slate-300" htmlFor={`note-hide-${n.id}`}>
              Why hide it? Only for spam or abuse. Shown publicly with your name.
            </label>
            <textarea id={`note-hide-${n.id}`} className={field} rows={2} maxLength={NOTE_LIMITS.reasonMax} value={reason} onChange={(e) => setReason(e.target.value)} required />
            <button type="submit" className={`${btn} bg-amber-500 text-slate-950`} disabled={busy || reason.trim().length < NOTE_LIMITS.reasonMin}>
              Hide this note
            </button>
          </form>
        ) : null}
        {replies(n)}
      </li>
    );
  }

  return (
    <div>
      {open ? (
        <form
          className="mt-4 space-y-3 rounded-xl border border-slate-700 bg-slate-900/40 px-4 py-4"
          onSubmit={async (e) => {
            e.preventDefault();
            const ok = await send(
              { action: 'add', name, body, mode, website, elapsedMs: Date.now() - shownAt.current },
              mode === 'read' ? `Sent. The host will read it aloud at ${sessionLabel}.` : `Sent. The host will post it in the chat at ${sessionLabel}.`,
            );
            if (ok) setBody('');
          }}
        >
          <div>
            <label className="block text-sm text-slate-300" htmlFor="note-body">
              Your note (a question, a thought, a hello: about a minute read aloud at most)
            </label>
            <textarea id="note-body" className={field} rows={4} maxLength={NOTE_LIMITS.bodyMax} value={body} onChange={(e) => setBody(e.target.value)} required />
          </div>
          <fieldset>
            <legend className="text-sm text-slate-300">What should the host do with it?</legend>
            <div className="mt-1 flex flex-wrap gap-x-6 gap-y-1">
              {(['read', 'chat'] as const).map((m) => (
                <label key={m} className="flex items-center gap-2 text-slate-100">
                  <input type="radio" name="note-mode" value={m} checked={mode === m} onChange={() => setMode(m)} />
                  {MODE_LABEL[m]}
                </label>
              ))}
            </div>
          </fieldset>
          <div>
            <label className="block text-sm text-slate-300" htmlFor="note-name">
              Your name, as it should be read out. Leave it empty to stay anonymous.
            </label>
            <input
              id="note-name"
              className={field}
              maxLength={NOTE_LIMITS.nameMax}
              value={name}
              placeholder={viewer.suggestedName ? `For example ${viewer.suggestedName}` : 'Anonymous'}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          {/* Honeypot: hidden from people and screen readers; bots fill it in. */}
          <div aria-hidden="true" style={{ position: 'absolute', left: '-10000px', width: 1, height: 1, overflow: 'hidden' }}>
            <label htmlFor="note-website">Website</label>
            <input id="note-website" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
          </div>
          <p className="text-xs text-slate-400">
            Your note shows in the list below at once, with your name or as anonymous. You can take it back from this browser until the meeting ends.
          </p>
          <button type="submit" className={`${btn} bg-violet-400 text-slate-950 hover:bg-violet-300`} disabled={busy || body.trim().length < NOTE_LIMITS.bodyMin}>
            Send my note to {sessionLabel}
          </button>
        </form>
      ) : record ? null : (
        <p className="mt-3 text-sm text-slate-400">This meeting has ended; notes for it are closed. You can still reply to them.</p>
      )}

      {done ? <p className="mt-2 text-sm text-emerald-300">{done}</p> : null}
      {error ? <p className="mt-2 text-sm text-rose-300">{error}</p> : null}

      {/* Honeypot for the reply forms when the note form is not shown (after the meeting). */}
      {open ? null : (
        <div aria-hidden="true" style={{ position: 'absolute', left: '-10000px', width: 1, height: 1, overflow: 'hidden' }}>
          <label htmlFor="note-website-replies">Website</label>
          <input id="note-website-replies" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
        </div>
      )}

      <h3 className="mt-6 text-lg font-semibold text-white">
        {record ? 'Notes sent to this meeting' : 'Notes so far'}
        {waiting.length ? ` (${waiting.length} waiting${viewer.host ? ' to be read or posted' : ''})` : ''}
      </h3>
      {waiting.length ? <ol className="mt-3 space-y-3">{waiting.map(item)}</ol> : <p className="mt-2 text-sm text-slate-400">None yet.</p>}
      {finished.length ? (
        <>
          <h4 className="mt-5 text-sm font-semibold uppercase tracking-wide text-slate-400">Read or posted</h4>
          <ol className="mt-2 space-y-3">{finished.map(item)}</ol>
        </>
      ) : null}
      {hidden.length ? (
        <ul className="mt-3 space-y-1 text-xs text-slate-400">
          {hidden.map((n) => (
            <li key={n.id}>
              A note was hidden by {n.hidden?.by} on <LocalTime iso={n.hidden?.at ?? n.createdAt} />: {n.hidden?.reason}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
