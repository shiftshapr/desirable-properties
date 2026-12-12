/**
 * DP mailing-list preferences (Daveed, 12 Dec 2026): one choice plus two toggles, kept per email address.
 *
 *   level  'off'        no session or ballot mail
 *          'key'        key moments only: verification opens, voting opens
 *          'reminders'  key moments + the "weigh in" reminders and the last call before voting closes (default)
 *   coeditor   co-editor and proposal-pad notices (Gov Hub approvals, digests, pad emails)
 *   bookClub   the weekly book club reading (its own mail and the reading block inside session mail)
 *
 * Leaving the active DP list or pausing for a month stops every category. A pause ends by itself and is recorded
 * as a pause, not as leaving, so intent stays readable. Rules that live in the senders still apply on top of this:
 * no reminders after someone has voted, and hard bounces stay blocked (box2 suppress/).
 *
 * Pure and import-free on purpose: the site loads it, and box2 mail jobs load it from the repo with
 * node --experimental-strip-types, so every sender decides the same way.
 */

export const MAIL_LEVELS = ['off', 'key', 'reminders'] as const;
export type MailLevel = (typeof MAIL_LEVELS)[number];

export const DEFAULT_LEVEL: MailLevel = 'reminders';
export const PAUSE_DAYS = 30;

/** Why someone left or turned mail down. Optional, one tap. */
export const MAIL_REASONS = ['too_much_mail', 'not_my_focus', 'just_pausing'] as const;
export type MailReason = (typeof MAIL_REASONS)[number];

export const REASON_LABELS: Record<MailReason, string> = {
  too_much_mail: 'Too much mail',
  not_my_focus: 'Not my focus right now',
  just_pausing: 'Just pausing',
};

export const LEVEL_LABELS: Record<MailLevel, { title: string; detail: string }> = {
  off: { title: 'Off', detail: 'No session or voting emails.' },
  key: { title: 'Key moments', detail: 'When verification opens and when voting opens.' },
  reminders: {
    title: 'Key moments + reminders',
    detail: 'Also a few reminders while voting is open (never after you vote) and a last call before it closes.',
  },
};

/**
 * Every kind of DP mail a sender may ask about.
 * - verification_open, voting_open: key moments
 * - voting_reminder: the Fri/Sat/Sun reminders and the thank-you to voters
 * - voting_last_call: close minus 3 hours
 * - book_club: the weekly reading (standalone, or the block inside session mail)
 * - coeditor: co-editor and pad notices
 * - announcement: other list mail (results, broadcasts); goes to anyone not off, left or paused
 */
export const MAIL_CATEGORIES = [
  'verification_open',
  'voting_open',
  'voting_reminder',
  'voting_last_call',
  'book_club',
  'coeditor',
  'announcement',
] as const;
export type MailCategory = (typeof MAIL_CATEGORIES)[number];

export type MailPreference = {
  email: string;
  level: MailLevel;
  coeditor: boolean;
  bookClub: boolean;
  /** ISO time; while in the future nothing is sent. */
  pausedUntil: string | null;
  /** ISO time the person left the active DP list; null while on it. */
  leftAt: string | null;
  reason: MailReason | null;
  updatedAt: string | null;
};

export type MailPrefEvent = {
  at: string;
  action: 'set' | 'leave' | 'pause' | 'resume' | 'rejoin';
  from?: Partial<MailPreference>;
  to?: Partial<MailPreference>;
  reason?: MailReason | null;
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeMailEmail(email: unknown): string | null {
  const e = String(email ?? '').trim().toLowerCase();
  return EMAIL_RE.test(e) ? e : null;
}

export function defaultPreference(email: string): MailPreference {
  return {
    email: normalizeMailEmail(email) || String(email || ''),
    level: DEFAULT_LEVEL,
    coeditor: true,
    bookClub: true,
    pausedUntil: null,
    leftAt: null,
    reason: null,
    updatedAt: null,
  };
}

export function isMailLevel(v: unknown): v is MailLevel {
  return typeof v === 'string' && (MAIL_LEVELS as readonly string[]).includes(v);
}

export function isMailReason(v: unknown): v is MailReason {
  return typeof v === 'string' && (MAIL_REASONS as readonly string[]).includes(v);
}

function ms(iso: string | null | undefined): number | null {
  if (!iso) return null;
  const t = Date.parse(iso);
  return Number.isFinite(t) ? t : null;
}

export function isPaused(pref: MailPreference | null | undefined, now: Date = new Date()): boolean {
  const until = ms(pref?.pausedUntil);
  return until !== null && until > now.getTime();
}

/** Whether this person wants this kind of mail now. No row means the defaults (everything on). */
export function allowsMail(
  pref: MailPreference | null | undefined,
  category: MailCategory,
  now: Date = new Date(),
): boolean {
  if (!pref) return true;
  if (pref.leftAt) return false;
  if (isPaused(pref, now)) return false;
  switch (category) {
    case 'coeditor':
      return pref.coeditor;
    case 'book_club':
      return pref.bookClub;
    case 'verification_open':
    case 'voting_open':
      return pref.level !== 'off';
    case 'voting_reminder':
    case 'voting_last_call':
      return pref.level === 'reminders';
    case 'announcement':
      return pref.level !== 'off';
    default:
      return false;
  }
}

/** Which category a box2 ballot-mail stage belongs to. */
export function categoryForBallotStage(stage: string): MailCategory {
  switch (stage) {
    case 'open':
      return 'voting_open';
    case 'final':
      return 'voting_last_call';
    default:
      // friday, saturday, sunday, thanks
      return 'voting_reminder';
  }
}

export type MailPrefChange =
  | { action: 'set'; level?: unknown; coeditor?: unknown; bookClub?: unknown; reason?: unknown }
  | { action: 'leave'; reason?: unknown }
  | { action: 'pause'; reason?: unknown }
  | { action: 'resume' }
  | { action: 'rejoin' };

/**
 * Apply one change from the preferences page. Returns the new preference and the event to append to its history,
 * or an error. A reason is only kept when someone leaves, pauses or lowers their level.
 */
export function applyMailPrefChange(
  current: MailPreference,
  change: MailPrefChange,
  now: Date = new Date(),
): { ok: true; pref: MailPreference; event: MailPrefEvent } | { ok: false; error: string } {
  const at = now.toISOString();
  const reason = 'reason' in change && isMailReason(change.reason) ? change.reason : null;
  const before = { ...current };
  const next: MailPreference = { ...current, updatedAt: at };
  switch (change.action) {
    case 'set': {
      if (change.level !== undefined) {
        if (!isMailLevel(change.level)) return { ok: false, error: 'invalid_level' };
        next.level = change.level;
      }
      if (change.coeditor !== undefined) next.coeditor = Boolean(change.coeditor);
      if (change.bookClub !== undefined) next.bookClub = Boolean(change.bookClub);
      const lowered = MAIL_LEVELS.indexOf(next.level) < MAIL_LEVELS.indexOf(before.level);
      next.reason = lowered ? reason ?? before.reason : before.reason;
      // Choosing a level while left or paused means they want mail again.
      next.leftAt = null;
      next.pausedUntil = null;
      break;
    }
    case 'leave':
      next.leftAt = at;
      next.pausedUntil = null;
      next.reason = reason;
      break;
    case 'pause':
      next.pausedUntil = new Date(now.getTime() + PAUSE_DAYS * 86_400_000).toISOString();
      next.leftAt = null;
      next.reason = reason ?? 'just_pausing';
      break;
    case 'resume':
      next.pausedUntil = null;
      break;
    case 'rejoin':
      next.leftAt = null;
      next.pausedUntil = null;
      if (next.level === 'off') next.level = DEFAULT_LEVEL;
      break;
    default:
      return { ok: false, error: 'invalid_action' };
  }
  const diff = (p: MailPreference) => ({
    level: p.level,
    coeditor: p.coeditor,
    bookClub: p.bookClub,
    pausedUntil: p.pausedUntil,
    leftAt: p.leftAt,
  });
  return {
    ok: true,
    pref: next,
    event: { at, action: change.action, from: diff(before), to: diff(next), reason: next.reason ?? null },
  };
}

/** One short status line for the page and reports, e.g. "Paused until 11 Jan". */
export function describePreference(pref: MailPreference, now: Date = new Date()): string {
  if (pref.leftAt) return 'You have left the active DP list.';
  if (isPaused(pref, now)) {
    const d = new Date(String(pref.pausedUntil));
    return `Paused until ${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })}.`;
  }
  return `${LEVEL_LABELS[pref.level].title}.`;
}

export const MAIL_PREFS_PATH = '/mail-preferences';

/** The two footer links every DP email carries. `token` is the recipient's unsubscribe token. */
export function mailPrefLinks(base: string, token: string): { manage: string; leave: string; oneClick: string } {
  const b = String(base || 'https://desirableproperties.org').replace(/\/$/, '');
  const t = encodeURIComponent(token);
  return {
    manage: `${b}${MAIL_PREFS_PATH}?t=${t}`,
    leave: `${b}${MAIL_PREFS_PATH}?t=${t}&leave=1`,
    oneClick: `${b}/api/mail-preferences/leave?t=${t}`,
  };
}

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/** Footer HTML for DP emails: "Manage preferences · Leave the active DP list". */
export function mailPrefFooterHtml(base: string, token: string): string {
  const l = mailPrefLinks(base, token);
  return (
    '<p style="font-size:12px;color:#888;margin-top:28px;border-top:1px solid #eee;padding-top:10px;">' +
    `You get this because you take part in Desirable Properties sessions. ` +
    `<a href="${esc(l.manage)}" style="color:#666;">Manage preferences</a> · ` +
    `<a href="${esc(l.leave)}" style="color:#666;">Leave the active DP list</a></p>`
  );
}

export function mailPrefFooterText(base: string, token: string): string {
  const l = mailPrefLinks(base, token);
  return `\n\n--\nManage preferences: ${l.manage}\nLeave the active DP list: ${l.leave}\n`;
}

/** RFC 8058 headers so mail apps show their own one-click unsubscribe (it leaves the list). */
export function listUnsubscribeHeaders(base: string, token: string): Record<string, string> {
  const l = mailPrefLinks(base, token);
  return { 'List-Unsubscribe': `<${l.oneClick}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' };
}
