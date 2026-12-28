/**
 * Claude's first version of an idea, and the pad it opens on (Daveed, 28 Dec 2026: "I want the pads ... to be opened
 * automatically as well", "I want the top three that are actionable to kickoff once they are identified", and "a way
 * that I can kick off others").
 *
 * box2's job (ops/session-ideas/first_versions.py) asks what waits, has Claude write each one with no tools, and posts it
 * here. The site then opens the pad on Gov Hub (services/pad_session_ideas.py there, the one way in for this). A version
 * can include a small clickable page; it runs at /events/<session>/ideas/<idea> in a sandbox with no network.
 *
 * What the model wrote comes from what many people said, so it is checked here, cleaned again on Gov Hub, and never
 * trusted with a link, a name or a request.
 */
import { OPEN_DAYS, standing, type IdeaRows, type SessionIdea } from '@/lib/session-ideas/core';

/** Failed tries before an idea is left until a site admin starts it again. */
export const MAX_TRIES = 3;
export const VERSION_LIMITS = { title: 120, description: 600, line: 300, guesses: 6, questions: 4, sections: 8, bytes: 120_000, prototype: 60_000 };
/** Section types Gov Hub takes from a first version. */
export const SECTION_TYPES = ['text', 'lesson', 'check', 'glossary', 'one_pager', 'summary', 'next_steps'] as const;

export type FirstVersion = {
  title: string;
  description?: string;
  guesses: string[];
  questions: string[];
  sections: { type: string; title: string; content: Record<string, unknown> }[];
  /** A small page people can click through: HTML with its own style and script, nothing loaded from anywhere. */
  prototype?: string;
};

const oneLine = (v: unknown) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : '');

/** Things a self-contained sketch has no use for. The sandbox and its content policy are what keep it in; this says no early. */
const REFUSED: [RegExp, string][] = [
  [/https?:|["'(=]\s*\/\/[a-z]/i, 'an address outside the page'],
  [/<\s*(iframe|object|embed|base|link|meta|form|frame)\b/i, 'an iframe, form, meta, link or similar element'],
  [/\b(window|document|self|top|parent)\s*\.\s*(location|open|cookie)\b|\blocation\s*(=|\.\s*(href|assign|replace))/i, 'moving to another page'],
  [/\b(fetch|importScripts|eval|Function)\s*\(|XMLHttpRequest|WebSocket|EventSource|sendBeacon|postMessage|localStorage|sessionStorage|indexedDB/, 'network, storage or eval'],
  [/<input[^>]+type\s*=\s*["']?(password|email|tel|file)/i, 'a field for passwords, contact details or files'],
];

export function readVersion(body: unknown): { ok: true; version: FirstVersion } | { ok: false; problems: string[] } {
  const b = (body ?? {}) as Record<string, unknown>;
  const problems: string[] = [];
  if (JSON.stringify(b).length > VERSION_LIMITS.bytes) return { ok: false, problems: ['too long'] };
  const title = oneLine(b.title);
  if (!title || title.length > VERSION_LIMITS.title) problems.push(`title: 1 to ${VERSION_LIMITS.title} characters`);
  const lines = (key: string, most: number) =>
    (Array.isArray(b[key]) ? (b[key] as unknown[]) : []).map(oneLine).filter(Boolean).slice(0, most).map((x) => x.slice(0, VERSION_LIMITS.line));
  const sections: FirstVersion['sections'] = [];
  for (const raw of (Array.isArray(b.sections) ? b.sections : []).slice(0, VERSION_LIMITS.sections)) {
    const s = (raw ?? {}) as Record<string, unknown>;
    if (!(SECTION_TYPES as readonly string[]).includes(String(s.type)) || !s.content || typeof s.content !== 'object') {
      problems.push(`sections: "${oneLine(s.type) || '?'}" is not a section this takes, or it has no content`);
      continue;
    }
    sections.push({ type: String(s.type), title: oneLine(s.title).slice(0, VERSION_LIMITS.title), content: s.content as Record<string, unknown> });
  }
  const prototype = typeof b.prototype === 'string' ? b.prototype.trim() : '';
  if (prototype.length > VERSION_LIMITS.prototype) problems.push(`prototype: at most ${VERSION_LIMITS.prototype} characters`);
  if (prototype) for (const [re, what] of REFUSED) if (re.test(prototype)) problems.push(`prototype: no ${what}`);
  if (!sections.length && !prototype) problems.push('nothing to show: a section or a prototype is needed');
  if (problems.length) return { ok: false, problems };
  const description = oneLine(b.description).slice(0, VERSION_LIMITS.description);
  return {
    ok: true,
    version: {
      title, sections, guesses: lines('guesses', VERSION_LIMITS.guesses), questions: lines('questions', VERSION_LIMITS.questions),
      ...(description ? { description } : {}), ...(prototype ? { prototype } : {}),
    },
  };
}

/** The sketch as a document for a sandboxed frame. Its policy comes first, so nothing in it can load or send anything. */
export function prototypeDocument(html: string): string {
  const policy = "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:; form-action 'none'; base-uri 'none'";
  return `<!doctype html><html lang="en"><head><meta http-equiv="Content-Security-Policy" content="${policy}"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head><body>${html}</body></html>`;
}

/* ---------------- what waits ---------------- */

/** Ideas to make a first version of: the week's picks and what an admin started, while the idea stands. */
export function waiting(rows: IdeaRows, made: ReadonlySet<string>): SessionIdea[] {
  return rows.ideas.filter((idea) => {
    const st = rows.status[idea.id] ?? {};
    if (idea.group !== 'make' && !st.started) return false;
    return !idea.page && !made.has(idea.id) && !st.padHref && !st.held && (st.tries ?? 0) < MAX_TRIES && standing(idea, rows.choices).stays;
  });
}

/** Picks start by themselves only while the week is fresh; what an admin starts has no such limit. */
export function fresh(session: string, now: Date): boolean {
  const day = Date.parse(`${session.slice(-10)}T20:00:00Z`);
  return Number.isFinite(day) && now.getTime() - day < OPEN_DAYS * 86_400_000;
}

export const padSlug = (session: string, ideaId: string) => `idea-${session.slice(-10)}-${ideaId}`.slice(0, 74).replace(/-+$/, '');

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export function sessionLabel(session: string): string {
  const [, m, d] = session.slice(-10).split('-').map(Number);
  return `the ${MONTHS[m - 1] ?? ''} ${d} listening session`;
}

/** What Gov Hub is asked to open. No names or quotes: they stay on the session page, where people can take them off. */
export function padRequest(origin: string, session: string, idea: SessionIdea, v: FirstVersion) {
  const page = `${origin}/events/${session}`;
  return {
    slug: padSlug(session, idea.id), title: v.title, description: v.description ?? '', sessionLabel: sessionLabel(session),
    ideaUrl: `${page}#idea-${idea.id}`, ...(v.prototype ? { tryUrl: `${page}/ideas/${idea.id}` } : {}),
    guesses: v.guesses, questions: v.questions, sections: v.sections,
  };
}
