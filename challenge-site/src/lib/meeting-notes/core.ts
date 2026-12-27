/**
 * Notes to the next meeting (Daveed, 14 Dec 2026): anyone, signed in or not and above all people who cannot make
 * it, can send a short note to the next DP session, to be read aloud or posted in the meeting chat. They give a
 * name or stay anonymous. Notes show at once in a list on the session pages and at /send-a-note, which the host
 * reads before and during the meeting, and the Monday deck job puts them on a "Notes from the community" slide.
 *
 * No approval step: light spam filtering only (a hidden honeypot field, a minimum time on the form, at most two
 * links, no markup, no repeats, per-address limits). A note's author can take it back with the private token their
 * browser keeps. The host (an interim council member or a site admin) can tick a note as read / posted, and hide spam
 * with a reason that stays public. Nothing is deleted.
 *
 * Notes are accepted until the target session ENDS, so someone can still send one during the meeting.
 *
 * Replies (Daveed, 20 Dec 2026): the notes also sit on that session's own page, and anyone can reply under a note,
 * named or anonymous, with the same spam filter. Replies stay open after the meeting, so a note can be answered by
 * people who were there. The replier can take a reply back with their browser's token; the host can hide one.
 *
 * Reply emails (Daveed, 20 Dec 2026: "If I reply, can Hilda get the reply via email?"): a sender can leave an email
 * address, optional and never shown, to be emailed each reply to their note, with a link that stops them. A
 * signed-in sender who leaves none gets them at their account email. The DP email opt-out list is respected.
 *
 * Which page shows them (Daveed, 27 Dec 2026: "the session page should only show notes sent during the week, not last
 * week"): a session is the week that starts with its meeting, and notes written in that week are for the NEXT meeting.
 * So once its meeting has ended, a session page shows the notes for the meeting that follows, and links to the page
 * of the week before for the notes its own meeting received (sessionPageNotes).
 *
 * Pure (no runtime imports), so scripts/meeting-notes.test.mjs drives the handlers with fake deps.
 */

export type NoteTarget = { date: string; title: string; startsAt: string; endsAt: string; href: string };

export type NoteMode = 'read' | 'chat';

export type NoteRow = {
  id: string;
  session_date: string;
  name: string | null;
  body: string;
  mode: NoteMode;
  user_id: string | null;
  created_at: string;
  removed_at: string | null;
  hidden_at: string | null;
  hidden_by_name: string | null;
  hidden_reason: string | null;
  done_at: string | null;
  done_by_name: string | null;
};

export const NOTE_LIMITS = {
  bodyMin: 5,
  bodyMax: 1500,
  emailMax: 200,
  /** Reply emails to one note's sender per day, so a burst of replies (or spam) can't flood them. */
  replyEmailsPerNotePerDay: 10,
  replyMin: 2,
  replyMax: 1000,
  repliesPerNote: 100,
  nameMax: 80,
  reasonMin: 5,
  reasonMax: 500,
  maxLinks: 2,
  /** A person filling the form takes longer than this; bots post at once. */
  minFormMs: 3000,
  perAddressPer10Min: 3,
  perAddressPerDay: 10,
  perSession: 300,
  readsPerMinute: 60,
  hostWritesPerMinute: 60,
};

export type ReplyRow = {
  id: string;
  note_id: string;
  name: string | null;
  body: string;
  user_id: string | null;
  created_at: string;
  removed_at: string | null;
  hidden_at: string | null;
  hidden_by_name: string | null;
  hidden_reason: string | null;
};

export const MODE_LABEL: Record<NoteMode, string> = { read: 'Read aloud', chat: 'Post in chat' };

const clean = (v: unknown, max: number) =>
  typeof v === 'string' ? v.replace(/\r\n?/g, '\n').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, max + 1) : '';

/** Optional name: empty means anonymous. When given it must look like a name, not an email, handle or link. */
export function parseNoteName(raw: unknown): { ok: true; name: string | null } | { ok: false; error: string } {
  const name = clean(raw, NOTE_LIMITS.nameMax).replace(/\s+/g, ' ');
  if (!name) return { ok: true, name: null };
  const bad = 'Give a name as you want it read out (not an email address, handle or link), or leave it empty to stay anonymous.';
  if (name.length < 2 || name.length > NOTE_LIMITS.nameMax) return { ok: false, error: bad };
  if (/[@<>]|https?:|www\.|^\W|\d{3,}/i.test(name) || !/\p{L}/u.test(name)) return { ok: false, error: bad };
  return { ok: true, name };
}

const LINK_RE = /\bhttps?:\/\/|\bwww\./gi;

/**
 * Light spam filtering. Returns a reason code for the log, or null when the note looks like a person's.
 * The caller answers a bot (honeypot, too fast) with a normal-looking success so it learns nothing.
 */
export function spamReason(body: string, extra: { honeypot?: unknown; elapsedMs?: unknown }): 'honeypot' | 'too_fast' | 'links' | 'markup' | 'no_words' | null {
  if (typeof extra.honeypot === 'string' && extra.honeypot.trim()) return 'honeypot';
  const elapsed = Number(extra.elapsedMs);
  if (!Number.isFinite(elapsed) || elapsed < NOTE_LIMITS.minFormMs) return 'too_fast';
  if ((body.match(LINK_RE) || []).length > NOTE_LIMITS.maxLinks) return 'links';
  if (/<\s*a\s|<\/?\s*(script|iframe|img)\b|\[url[=\]]/i.test(body)) return 'markup';
  if ((body.match(/\p{L}/gu) || []).length < 3) return 'no_words';
  return null;
}

/** Optional email for reply notices: empty means none. */
export function parseNotifyEmail(raw: unknown): { ok: true; email: string | null } | { ok: false; error: string } {
  const e = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  if (!e) return { ok: true, email: null };
  if (e.length > NOTE_LIMITS.emailMax || !/^[^\s@<>",;]+@[^\s@<>",;]+\.[a-z]{2,}$/i.test(e)) {
    return { ok: false, error: 'That email address does not look right. Leave it empty if you do not want reply emails.' };
  }
  return { ok: true, email: e };
}

export function parseNote(body: Record<string, unknown>):
  | { ok: true; name: string | null; text: string; mode: NoteMode; email: string | null }
  | { ok: false; error: string } {
  const text = clean(body.body, NOTE_LIMITS.bodyMax);
  if (text.length < NOTE_LIMITS.bodyMin) return { ok: false, error: 'Write your note first.' };
  if (text.length > NOTE_LIMITS.bodyMax) return { ok: false, error: `Keep the note under ${NOTE_LIMITS.bodyMax} characters (about a minute read aloud).` };
  const mode = body.mode === 'chat' ? 'chat' : body.mode === 'read' ? 'read' : null;
  if (!mode) return { ok: false, error: 'Choose "read aloud" or "post in chat".' };
  const name = parseNoteName(body.name);
  if (!name.ok) return name;
  const email = parseNotifyEmail(body.email);
  if (!email.ok) return email;
  return { ok: true, name: name.name, text, mode, email: email.email };
}

export function parseReply(body: Record<string, unknown>):
  | { ok: true; name: string | null; text: string }
  | { ok: false; error: string } {
  const text = clean(body.body, NOTE_LIMITS.replyMax);
  if (text.length < NOTE_LIMITS.replyMin) return { ok: false, error: 'Write your reply first.' };
  if (text.length > NOTE_LIMITS.replyMax) return { ok: false, error: `Keep the reply under ${NOTE_LIMITS.replyMax} characters.` };
  const name = parseNoteName(body.name);
  if (!name.ok) return name;
  return { ok: true, name: name.name, text };
}

export function parseReason(raw: unknown): { ok: true; reason: string } | { ok: false; error: string } {
  const reason = clean(raw, NOTE_LIMITS.reasonMax).replace(/\s+/g, ' ');
  if (reason.length < NOTE_LIMITS.reasonMin) return { ok: false, error: `Give a reason of at least ${NOTE_LIMITS.reasonMin} characters.` };
  if (reason.length > NOTE_LIMITS.reasonMax) return { ok: false, error: `Keep the reason under ${NOTE_LIMITS.reasonMax} characters.` };
  return { ok: true, reason };
}

/** The earliest session that has not ended yet: notes go to it, during the meeting too. */
export function nextNoteTarget(targets: readonly NoteTarget[], now: Date): NoteTarget | null {
  const t = now.getTime();
  return [...targets].filter((s) => Date.parse(s.endsAt) > t).sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt))[0] ?? null;
}

export const acceptsNotes = (s: NoteTarget, now: Date) => now.getTime() < Date.parse(s.endsAt);

const byDate = (a: NoteTarget, b: NoteTarget) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
const hasSessionPage = (s: NoteTarget | null | undefined): s is NoteTarget => Boolean(s?.href.startsWith('/events/'));

/** The session before `date`, when it has a page: notes to `date`'s meeting are sent in that session's week. */
function weekBefore(targets: readonly NoteTarget[], date: string): NoteTarget | null {
  const prev = targets.filter((s) => s.date < date).sort(byDate).at(-1);
  return hasSessionPage(prev) ? prev : null;
}

export type SessionPageNotes = {
  /** The meeting whose notes this page lists: the notes sent during its week. */
  show: NoteTarget | null;
  /** This page's own meeting, once it has ended: its notes were sent the week before. */
  own: NoteTarget | null;
  /** The session page that lists them. Null when that week has no page: list them on this page, so none is lost. */
  ownOn: NoteTarget | null;
};

/**
 * What the page of the session that met on `date` shows. Until the meeting ends: the notes for it. From its end on:
 * the notes for the next meeting, which are the ones people send during this session's week. That stays true for good,
 * so an older page keeps the notes of its own week and never picks up a later one's.
 */
export function sessionPageNotes(targets: readonly NoteTarget[], date: string, now: Date): SessionPageNotes {
  const own = targets.find((s) => s.date === date) ?? null;
  if (own && acceptsNotes(own, now)) return { show: own, own: null, ownOn: null };
  const next = targets.filter((s) => s.date > date).sort(byDate)[0] ?? null;
  return { show: next, own, ownOn: own ? weekBefore(targets, date) : null };
}

/** The page where the notes to one meeting can be read and answered (the link in reply emails). */
export function notesPageHref(targets: readonly NoteTarget[], session: NoteTarget): string {
  return `${(weekBefore(targets, session.date) ?? session).href}#notes`;
}

/** Squash case, spacing and punctuation, so a resent copy of the same note counts as a repeat. */
export const noteFingerprint = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

export type PublicReply = {
  id: string;
  name: string | null;
  body: string;
  createdAt: string;
  status: 'standing' | 'hidden';
  hidden: { by: string; reason: string; at: string } | null;
};

export type PublicNote = {
  id: string;
  name: string | null;
  body: string;
  mode: NoteMode;
  createdAt: string;
  status: 'waiting' | 'done' | 'hidden';
  done: { by: string; at: string } | null;
  hidden: { by: string; reason: string; at: string } | null;
  replies: PublicReply[];
};

export type NotesView = {
  ok: true;
  session: NoteTarget;
  open: boolean;
  live: boolean;
  viewer: { host: boolean; signedIn: boolean; suggestedName: string | null };
  notes: PublicNote[];
};

/** Removed notes (by their author) leave the list; hidden ones keep a line with the reason. */
export function toPublicReplies(rows: readonly ReplyRow[]): PublicReply[] {
  return [...rows]
    .filter((r) => !r.removed_at)
    .sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at))
    .map((r) => ({
      id: r.id,
      name: r.hidden_at ? null : r.name,
      body: r.hidden_at ? '' : r.body,
      createdAt: r.created_at,
      status: r.hidden_at ? 'hidden' : 'standing',
      hidden: r.hidden_at ? { by: r.hidden_by_name || 'Host', reason: r.hidden_reason || '', at: r.hidden_at } : null,
    }));
}

export function toPublicNotes(rows: readonly NoteRow[], replies: readonly ReplyRow[] = []): PublicNote[] {
  return [...rows]
    .filter((r) => !r.removed_at)
    .sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at))
    .map((r) => {
      const hidden = r.hidden_at;
      return {
        id: r.id,
        name: hidden ? null : r.name,
        body: hidden ? '' : r.body,
        mode: r.mode,
        createdAt: r.created_at,
        status: hidden ? 'hidden' : r.done_at ? 'done' : 'waiting',
        done: r.done_at && !hidden ? { by: r.done_by_name || 'Host', at: r.done_at } : null,
        hidden: hidden ? { by: r.hidden_by_name || 'Host', reason: r.hidden_reason || '', at: hidden } : null,
        // A hidden note keeps no thread: its replies would quote what was hidden.
        replies: hidden ? [] : toPublicReplies(replies.filter((x) => x.note_id === r.id)),
      } satisfies PublicNote;
    });
}

/* ---------------- handlers ---------------- */

export type NoteViewer = { userId: string; displayName: string | null; email: string | null };
export type NoteHost = { userId: string; name: string };

export type NoteWriteResult =
  | { ok: true; id?: string; removeToken?: string }
  | { ok: false; code: 'closed' | 'not_found' | 'already' | 'duplicate' | 'full' | 'bad_token' | 'note_gone' };

export type NoteDeps = {
  readSession: () => Promise<NoteViewer | null>;
  targets: () => readonly NoteTarget[];
  /** The host: an interim council member or a site admin, else null. */
  hostFor: (v: NoteViewer) => NoteHost | null;
  rows: (date: string) => Promise<NoteRow[]>;
  /** Every reply to the notes of one session. */
  replyRows: (date: string) => Promise<ReplyRow[]>;
  /** A reply to a standing note of this session (any time, also after the meeting). */
  addReply: (s: NoteTarget, noteId: string, reply: { name: string | null; text: string; userId: string | null; addressKey: string; fingerprint: string }) => Promise<NoteWriteResult>;
  removeReply: (s: NoteTarget, id: string, token: string) => Promise<NoteWriteResult>;
  hideReply: (s: NoteTarget, h: NoteHost, id: string, reason: string) => Promise<NoteWriteResult>;
  /** Writes re-check the target's end on the database clock. */
  add: (s: NoteTarget, note: { name: string | null; text: string; mode: NoteMode; userId: string | null; addressKey: string; fingerprint: string; notifyEmail: string | null }) => Promise<NoteWriteResult>;
  /** Email a new reply to the note's sender, if they left an address. Never throws; failures are only logged. */
  notifyReply?: (s: NoteTarget, noteId: string, reply: { name: string | null; text: string }) => Promise<void>;
  remove: (s: NoteTarget, id: string, token: string) => Promise<NoteWriteResult>;
  markDone: (s: NoteTarget, h: NoteHost, id: string, on: boolean) => Promise<NoteWriteResult>;
  hide: (s: NoteTarget, h: NoteHost, id: string, reason: string) => Promise<NoteWriteResult>;
  allowHit: (key: string, max: number, windowMs: number) => boolean;
  /** A stable, private key for the sender's address (a hash, never the address itself). */
  addressKey: (request: Request) => string;
  log?: (msg: string) => void;
  now?: () => Date;
};

const NO_STORE = { 'Cache-Control': 'no-store, private' };
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...NO_STORE } });

/** "next" is the session people can send a note to now. */
export function findNoteTarget(deps: Pick<NoteDeps, 'targets' | 'now'>, date: string): NoteTarget | null {
  const now = deps.now ? deps.now() : new Date();
  if (date === 'next') return nextNoteTarget(deps.targets(), now);
  return deps.targets().find((s) => s.date === date) ?? null;
}

const suggested = (v: NoteViewer | null) => {
  const r = parseNoteName(v?.displayName ?? '');
  return r.ok ? r.name : null;
};

export async function notesView(session: NoteTarget, deps: NoteDeps, viewer: NoteViewer | null): Promise<NotesView> {
  const now = deps.now ? deps.now() : new Date();
  return {
    ok: true,
    session,
    open: acceptsNotes(session, now),
    live: now.getTime() >= Date.parse(session.startsAt) && acceptsNotes(session, now),
    viewer: { host: Boolean(viewer && deps.hostFor(viewer)), signedIn: Boolean(viewer?.userId), suggestedName: suggested(viewer) },
    // A failed reply read must not empty the notes feed (the Monday deck reads it): show the notes without replies.
    notes: toPublicNotes(await deps.rows(session.date), await deps.replyRows(session.date).catch(() => [])),
  };
}

export async function handleNotesGet(request: Request, date: string, deps: NoteDeps): Promise<Response> {
  const session = findNoteTarget(deps, date);
  if (!session) return json({ ok: false, error: date === 'next' ? 'No upcoming session yet.' : 'No session on that date.' }, 404);
  if (!deps.allowHit(`meeting-notes-read:${deps.addressKey(request)}`, NOTE_LIMITS.readsPerMinute, 60_000)) {
    return json({ ok: false, error: 'Too many requests. Wait a minute and try again.' }, 429);
  }
  const viewer = await deps.readSession().catch(() => null);
  return json(await notesView(session, deps, viewer));
}

const ERRORS: Record<Exclude<NoteWriteResult, { ok: true }>['code'], [number, string]> = {
  closed: [409, 'This meeting has ended. Send your note to the next one.'],
  not_found: [404, 'Note not found.'],
  already: [409, 'That was already done.'],
  duplicate: [409, 'This note is already on the list.'],
  full: [409, 'This meeting has as many notes as the host can read. Post in the session chat instead.'],
  bad_token: [403, 'Only the browser that sent this can take it back.'],
  note_gone: [409, 'That note was taken back or hidden, so it cannot take replies.'],
};

/**
 * POST { action: "add", name?, body, mode: "read"|"chat", website (honeypot, empty), elapsedMs }
 *    | { action: "remove", id, token } (the sender) | { action: "done"|"undone", id } | { action: "hide", id, reason } (host)
 *    | { action: "reply", id (the note), name?, body, website, elapsedMs } | { action: "remove-reply", id, token }
 *    | { action: "hide-reply", id, reason } (host).
 * Adding or taking back a note closes when the meeting ends; replies, ticking off and hiding stay open.
 */
export async function handleNotesPost(request: Request, date: string, deps: NoteDeps): Promise<Response> {
  const session = findNoteTarget(deps, date);
  if (!session) return json({ ok: false, error: 'No session on that date.' }, 404);
  const ctype = (request.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
  if (ctype !== 'application/json') return json({ ok: false, error: 'Send JSON.' }, 415);
  const now = deps.now ? deps.now() : new Date();
  const body = ((await request.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  if ((body.action === 'add' || body.action === 'remove') && !acceptsNotes(session, now)) {
    return json({ ok: false, code: 'closed', error: ERRORS.closed[1] }, 409);
  }
  const viewer = await deps.readSession().catch(() => null);
  const addr = deps.addressKey(request);
  const id = typeof body.id === 'string' ? body.id.slice(0, 64) : '';
  let result: NoteWriteResult;

  if (body.action === 'add') {
    const p = parseNote(body);
    if (!p.ok) return json({ ok: false, code: 'invalid', error: p.error }, 400);
    const spam = spamReason(p.text, { honeypot: body.website, elapsedMs: body.elapsedMs });
    if (spam === 'honeypot' || spam === 'too_fast') {
      deps.log?.(`meeting-notes: dropped (${spam}) for ${session.date}`);
      // Looks like success to a bot; nothing is stored.
      return json({ ...(await notesView(session, deps, viewer)), sent: { id: null, removeToken: null } });
    }
    if (spam) return json({ ok: false, code: 'spam', error: spam === 'links' ? `At most ${NOTE_LIMITS.maxLinks} links in a note.` : 'That does not look like a note. Write it in plain words.' }, 400);
    if (!deps.allowHit(`meeting-notes-add10:${addr}`, NOTE_LIMITS.perAddressPer10Min, 600_000) || !deps.allowHit(`meeting-notes-addday:${addr}`, NOTE_LIMITS.perAddressPerDay, 86_400_000)) {
      return json({ ok: false, error: 'You have sent several notes just now. Wait a little and try again.' }, 429);
    }
    result = await deps.add(session, { name: p.name, text: p.text, mode: p.mode, userId: viewer?.userId || null, addressKey: addr, fingerprint: noteFingerprint(p.text), notifyEmail: p.email });
    if (result.ok) return json({ ...(await notesView(session, deps, viewer)), sent: { id: result.id ?? null, removeToken: result.removeToken ?? null } });
  } else if (body.action === 'remove') {
    const token = typeof body.token === 'string' ? body.token.slice(0, 128) : '';
    if (!id || !token) return json({ ok: false, error: 'Which note?' }, 400);
    if (!deps.allowHit(`meeting-notes-add10:${addr}`, NOTE_LIMITS.perAddressPer10Min * 3, 600_000)) {
      return json({ ok: false, error: 'Too many changes. Wait a minute and try again.' }, 429);
    }
    result = await deps.remove(session, id, token);
  } else if (body.action === 'reply') {
    const p = parseReply(body);
    if (!p.ok) return json({ ok: false, code: 'invalid', error: p.error }, 400);
    if (!id) return json({ ok: false, error: 'Which note?' }, 400);
    const spam = spamReason(p.text, { honeypot: body.website, elapsedMs: body.elapsedMs });
    if (spam === 'honeypot' || spam === 'too_fast') {
      deps.log?.(`meeting-notes: reply dropped (${spam}) for ${session.date}`);
      return json({ ...(await notesView(session, deps, viewer)), sent: { id: null, removeToken: null } });
    }
    if (spam) return json({ ok: false, code: 'spam', error: spam === 'links' ? `At most ${NOTE_LIMITS.maxLinks} links in a reply.` : 'That does not look like a reply. Write it in plain words.' }, 400);
    if (!deps.allowHit(`meeting-notes-reply10:${addr}`, NOTE_LIMITS.perAddressPer10Min * 2, 600_000) || !deps.allowHit(`meeting-notes-replyday:${addr}`, NOTE_LIMITS.perAddressPerDay * 3, 86_400_000)) {
      return json({ ok: false, error: 'You have sent several replies just now. Wait a little and try again.' }, 429);
    }
    result = await deps.addReply(session, id, { name: p.name, text: p.text, userId: viewer?.userId || null, addressKey: addr, fingerprint: noteFingerprint(p.text) });
    if (result.ok && deps.notifyReply) {
      await deps.notifyReply(session, id, { name: p.name, text: p.text }).catch((err) => deps.log?.(`meeting-notes: reply email failed: ${String(err)}`));
    }
    if (result.ok) return json({ ...(await notesView(session, deps, viewer)), sent: { id: result.id ?? null, removeToken: result.removeToken ?? null } });
  } else if (body.action === 'remove-reply') {
    const token = typeof body.token === 'string' ? body.token.slice(0, 128) : '';
    if (!id || !token) return json({ ok: false, error: 'Which reply?' }, 400);
    if (!deps.allowHit(`meeting-notes-reply10:${addr}`, NOTE_LIMITS.perAddressPer10Min * 6, 600_000)) {
      return json({ ok: false, error: 'Too many changes. Wait a minute and try again.' }, 429);
    }
    result = await deps.removeReply(session, id, token);
  } else if (body.action === 'done' || body.action === 'undone' || body.action === 'hide' || body.action === 'hide-reply') {
    const host = viewer ? deps.hostFor(viewer) : null;
    if (!host) return json({ ok: false, code: 'not_host', error: 'Only the host or an interim council member can do that.' }, 403);
    if (!deps.allowHit(`meeting-notes-host:${host.userId}`, NOTE_LIMITS.hostWritesPerMinute, 60_000)) {
      return json({ ok: false, error: 'Too many changes. Wait a minute and try again.' }, 429);
    }
    if (!id) return json({ ok: false, error: 'Which note?' }, 400);
    if (body.action === 'hide' || body.action === 'hide-reply') {
      const r = parseReason(body.reason);
      if (!r.ok) return json({ ok: false, code: 'invalid', error: r.error }, 400);
      result = body.action === 'hide' ? await deps.hide(session, host, id, r.reason) : await deps.hideReply(session, host, id, r.reason);
    } else {
      result = await deps.markDone(session, host, id, body.action === 'done');
    }
  } else {
    return json({ ok: false, error: 'Unknown action.' }, 400);
  }
  if (!result.ok) {
    const [st, error] = ERRORS[result.code];
    return json({ ok: false, code: result.code, error }, st);
  }
  return json(await notesView(session, deps, viewer));
}
