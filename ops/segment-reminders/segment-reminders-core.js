'use strict';
/**
 * Pure logic for the segment reminder job (Daveed, 15 Dec 2026: "go" to "a box2 job that emails co-leads their
 * Thursday and Sunday reminders and tells admins when someone steps back late"). No I/O here; see
 * segment-reminders.js for the runner and README.md for the rules.
 */

const STAGES = ['thursday', 'sunday'];
const SITE_DEFAULT = 'https://desirableproperties.org';
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const norm = (e) => String(e || '').trim().toLowerCase();
const ms = (iso) => Date.parse(iso);

/** Segments people lead (the host seat and the co-lead parts); Deepi's parts are left out. */
const ledSegments = (day) => (day.segments || []).filter((s) => !s.run_by);
const confirmed = (seg) => (seg.claims || []).filter((c) => c.state === 'confirmed');
const isHost = (seg) => seg.span === 'meeting';

/**
 * Which reminder is due now for a day: 'sunday' from Sunday 9 AM until 30 minutes before the start, 'thursday' from
 * Thursday 9 AM until Sunday 9 AM, else null. Someone confirmed after Sunday 9 AM gets only the Sunday one.
 */
function stageDue(day, now) {
  const t = now.getTime();
  const r = day.reminders || {};
  const stop = ms(day.starts_at) - 30 * 60_000;
  if (r.sunday && t >= ms(r.sunday) && t < stop) return 'sunday';
  if (r.thursday && r.sunday && t >= ms(r.thursday) && t < ms(r.sunday)) return 'thursday';
  return null;
}

/* ---------------- time words ---------------- */

function fmt(iso, tz, opts) {
  return new Intl.DateTimeFormat('en-US', { timeZone: tz, ...opts }).format(new Date(iso));
}
const dayWords = (iso, tz) => fmt(iso, tz, { weekday: 'long', day: 'numeric', month: 'long' }); // "Monday, December 21"
const timeWords = (iso, tz) => fmt(iso, tz, { hour: 'numeric', minute: '2-digit' }); // "10:00 AM"
const utcWords = (iso) => fmt(iso, 'UTC', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }); // "18:00"
const tzShort = (tz) => (tz === 'America/Los_Angeles' ? 'PT' : tz);
const when = (iso, tz) => `${timeWords(iso, tz)} ${tzShort(tz)} (${utcWords(iso)} UTC)`;
const firstName = (name) => String(name || '').trim().split(/\s+/)[0] || 'there';

/* ---------------- messages ---------------- */

const leadUrl = (site, date) => `${site}/lead?date=${date}#lead-a-segment`;

function names(list) {
  const n = list.map((c) => c.name);
  if (n.length <= 1) return n.join('');
  return `${n.slice(0, -1).join(', ')} and ${n[n.length - 1]}`;
}

/** The run of the session, one line per part (for the host, and in every Sunday reminder). */
function runLines(day, tz) {
  return (day.segments || []).filter((s) => !isHost(s)).map((s) => {
    const who = s.run_by ? `run by ${s.run_by}` : (confirmed(s).length ? names(confirmed(s)) : 'needs a co-lead');
    const detail = s.detail ? ` (${s.detail_label || 'Detail'}: ${s.detail})` : '';
    return `- ${timeWords(s.starts_at, tz)} ${s.label}${detail}, ${s.minutes} min: ${who}`;
  });
}

/** Segments nobody leads yet (no co-lead and not marked filled by an admin). */
function uncovered(day) {
  return ledSegments(day).filter((s) => !confirmed(s).length && s.base_status !== 'filled');
}

/**
 * One reminder. person = { email, name }, seg = the segment they lead on that day.
 * Returns { subject, body } in plain text (council-notice-core.render turns it into HTML).
 */
function compose({ stage, day, seg, person, title, tz, site = SITE_DEFAULT }) {
  const host = isHost(seg);
  const others = confirmed(seg).filter((c) => norm(c.email) !== norm(person.email));
  const dayW = dayWords(day.starts_at, tz);
  const url = leadUrl(site, day.date);
  const lines = [`Hi ${firstName(person.name)},`, ''];
  let subject;
  if (stage === 'thursday') {
    subject = host ? `You're hosting ${title} on ${dayW}` : `You're co-leading ${seg.label} on ${dayW}`;
    lines.push(host
      ? `Thank you for hosting ${title} on ${dayW}. The session starts at ${when(day.starts_at, tz)}.`
      : `Thank you for co-leading ${seg.label} at ${title} on ${dayW}. Your part starts at ${when(seg.starts_at, tz)} and runs ${seg.minutes} minutes.`);
  } else {
    subject = host ? `Tomorrow: you host ${title}` : `Tomorrow: you co-lead ${seg.label}`;
    lines.push(host
      ? `A reminder that you host ${title} tomorrow, ${dayW}, starting at ${when(day.starts_at, tz)}.`
      : `A reminder that you co-lead ${seg.label} tomorrow, ${dayW}. Your part starts at ${when(seg.starts_at, tz)} and runs ${seg.minutes} minutes.`);
  }
  lines.push('');
  if (!host) {
    lines.push(others.length ? `Your co-leads: ${names(others)}.` : 'You are the only co-lead so far.');
    if (seg.detail_label) lines.push(seg.detail ? `${seg.detail_label}: ${seg.detail}${seg.detail_source === 'schedule' ? " (this week's book club reading; you can name another on the page below)" : ''}.` : `${seg.detail_label}: not named yet. Please name it on the page below so the book club page shows it.`);
    lines.push('');
  }
  if (host) {
    const open = uncovered(day);
    lines.push('The run of the session:', ...runLines(day, tz), '');
    if (open.length) lines.push(`${open.map((s) => s.label).join(', ')} ${open.length === 1 ? 'has' : 'have'} no co-lead yet. You can place people in open seats from the page below.`, '');
  }
  if (stage === 'thursday') {
    lines.push('What to do:',
      host ? '- This week: check that every segment has a co-lead.' : '- This week: share a short outline with your co-leads and the host.',
      host ? '- By Sunday: make sure each segment has sent its slide content.' : '- By Sunday: reply to this email with your slide content, so it goes into the Monday deck.',
      host ? '- Monday: welcome people, keep the order and hand over between segments. Deepi opens, keeps time and closes.' : '- Monday: run your part. Agree with your co-leads who speaks when. Deepi keeps time.', '');
  } else {
    if (!host) lines.push('The run of the session:', ...runLines(day, tz), '');
    lines.push(host
      ? 'Deepi gives the welcome, keeps time and does the closing; you hand over between segments.'
      : "If you haven't sent your slide content yet, reply to this email today so it goes into the deck.", '');
  }
  lines.push(`Your prep kit (links, learning pads and the run of the session): ${url}`, '',
    `Can't make it after all? Step back on the same page and the host is told.`, '', 'Thank you,', 'Claude, for the Meta-Layer Initiative');
  return { subject, body: lines.join('\n') };
}

/**
 * Daveed's own summary (21 Dec 2026: the per-seat "[Your reminder]" read like a volunteer's mail, signed by himself,
 * asking him for slide content). One note per day and stage naming every part he leads, the chapter and the gaps.
 */
function composeOwner({ stage, day, segs, title, tz, site = SITE_DEFAULT }) {
  const dayW = dayWords(day.starts_at, tz);
  const labels = segs.map((s) => (isHost(s) ? 'host' : s.label));
  const subject = `${stage === 'sunday' ? 'Tomorrow' : dayW}: you lead ${labels.join(', ')}`;
  const lines = [`${title}, ${dayW}, starts at ${when(day.starts_at, tz)}. You are down for: ${labels.join(', ')}.`, ''];
  const bc = segs.find((s) => s.detail_label && s.detail);
  if (bc) lines.push(`${bc.detail_label}: ${bc.detail}${bc.detail_source === 'schedule' ? " (this week's book club reading)" : ''}.`, '');
  lines.push('The run of the session:', ...runLines(day, tz), '');
  const open = uncovered(day);
  if (open.length) lines.push(`Still no lead: ${open.map((s) => s.label).join(', ')}.`, '');
  lines.push(`Page (seats and admin settings): ${leadUrl(site, day.date)}`);
  return { subject, body: lines.join('\n') };
}

/** An empty chapter takes the scheduled book club reading (book-club.ts), as the site shows it. */
function fillScheduled(day, scheduled) {
  if (!scheduled) return day;
  for (const s of day.segments || []) {
    if (s.detail_label && !s.detail) { const d = scheduled(day.date, s.key); if (d) { s.detail = d; s.detail_source = 'schedule'; } }
  }
  return day;
}

const FOOTER = 'You get this because you signed up to lead part of this session. To stop these reminders, step back on the page above.';

/* ---------------- recipients ---------------- */

/**
 * Everyone to remind for a day and stage: confirmed people on every led segment. lists = the shared suppression
 * lists (council-notice lists() shape); sent = { key: record } of this day+stage; keyOf(email, segKey).
 * A reminder is about a seat the person took, so mail levels don't apply; do-not-email, bounces and opt-outs do.
 */
function recipients(day, lists, sent, { keyOf, owner = null }) {
  const todo = [], already = [], skipped = [], ownerItems = [];
  for (const seg of ledSegments(day)) {
    for (const c of confirmed(seg)) {
      const e = norm(c.email);
      const name = c.name || e;
      let why = null;
      if (!EMAIL_RE.test(e)) why = 'no valid address';
      else if (lists.unsub && lists.unsub.has(e)) why = 'Gov Hub unsubscribe';
      else if (lists.dpOpt && lists.dpOpt.has(e)) why = 'DP broadcast opt-out';
      else if (lists.emailOptout && lists.emailOptout.has(e)) why = 'DP email opt-out';
      else if (lists.bounced && lists.bounced.has(e)) why = 'bounced or dead address (suppress/bounced.json)';
      if (why) { skipped.push({ name, seg: seg.key, why }); continue; }
      const key = keyOf(e, seg.key);
      if (sent[key]) { already.push({ name, seg: seg.key }); continue; }
      const item = { email: e, name, seg, key };
      if (owner && e === norm(owner)) ownerItems.push(item); else todo.push(item);
    }
  }
  return { todo, already, skipped, ownerItems };
}

/* ---------------- changes between ticks (admin notices) ---------------- */

/** What the next tick compares against: per day and segment, who is confirmed and which requests wait. */
function snapshot(days) {
  const out = {};
  for (const d of days || []) {
    out[d.date] = {};
    for (const s of ledSegments(d)) {
      out[d.date][s.key] = {
        confirmed: confirmed(s).map((c) => ({ email: norm(c.email), name: c.name })),
        requested: (s.claims || []).filter((c) => c.state === 'requested').map((c) => ({ id: c.id, email: norm(c.email), name: c.name })),
      };
    }
  }
  return out;
}

/**
 * Admin notices from the change since the last tick:
 *  - late: someone left a confirmed seat after the day's step_back_until (before the session starts);
 *  - request: a new request to host or co-lead a gated segment (an admin approves).
 * A seat someone left early is free by design and needs no notice. Days not in prev are new, not changes.
 */
function changes(prev, days, now) {
  const out = [];
  const t = now.getTime();
  for (const d of days || []) {
    const before = prev && prev[d.date];
    if (!before) continue;
    if (t >= ms(d.starts_at)) continue;
    for (const s of ledSegments(d)) {
      const was = before[s.key] || { confirmed: [], requested: [] };
      const nowConf = new Set(confirmed(s).map((c) => norm(c.email)));
      const late = t >= ms(d.step_back_until);
      for (const p of was.confirmed) {
        if (nowConf.has(p.email) || !late) continue;
        out.push({ type: 'late', date: d.date, seg: s.key, label: s.label, name: p.name, remaining: confirmed(s).map((c) => c.name), uncovered: !nowConf.size && s.base_status !== 'filled', starts_at: d.starts_at });
      }
      const seen = new Set(was.requested.map((r) => r.id));
      for (const c of (s.claims || []).filter((x) => x.state === 'requested' && !seen.has(x.id))) {
        out.push({ type: 'request', date: d.date, seg: s.key, label: s.label, name: c.name, note: c.note || null, host: isHost(s), id: c.id });
      }
    }
  }
  return out;
}

function noticeText(ev, { site = SITE_DEFAULT, tz = 'America/Los_Angeles', title = 'the session' } = {}) {
  const dayW = dayWords(ev.starts_at || `${ev.date}T18:00:00Z`, tz);
  const url = leadUrl(site, ev.date);
  if (ev.type === 'late') {
    return {
      subject: `DP segments: ${ev.name} stepped back from ${ev.label} on ${dayW}${ev.uncovered ? ' (now uncovered)' : ''}`,
      text: [`${ev.name} is no longer leading ${ev.label} at ${title} on ${dayW}. This is after the step-back day, so you are told.`, '',
        ev.remaining.length ? `Still leading it: ${ev.remaining.join(', ')}.` : 'Nobody leads it now. You can place someone in the seat from the page.', '',
        `Page (admin settings at the bottom of each card): ${url}`].join('\n'),
    };
  }
  return {
    subject: `DP segments: ${ev.name} asks to ${ev.host ? 'host' : `co-lead ${ev.label}`} on ${dayW}`,
    text: [`${ev.name} asked to ${ev.host ? `host ${title}` : `co-lead ${ev.label}`} on ${dayW}. This seat is gated, so an admin approves or declines.`,
      ...(ev.note ? ['', `Their note: "${ev.note}"`] : []), '', `Approve or decline on the page: ${url}`].join('\n'),
  };
}

/** Once per day, at the Thursday reminder: segments still without a co-lead, for the admins. */
function uncoveredText(day, { site = SITE_DEFAULT, tz = 'America/Los_Angeles', title = 'the session' } = {}) {
  const open = uncovered(day);
  if (!open.length) return null;
  const dayW = dayWords(day.starts_at, tz);
  return {
    subject: `DP segments: ${open.length} part${open.length === 1 ? '' : 's'} of ${dayW} still need${open.length === 1 ? 's' : ''} a lead`,
    text: [`${title} on ${dayW} still has no lead for: ${open.map((s) => `${s.label} (${s.status})`).join(', ')}.`, '',
      'The run of the session:', ...runLines(day, tz), '', `Place people in open seats or mark a part filled on the page: ${leadUrl(site, day.date)}`].join('\n'),
  };
}

module.exports = { STAGES, SITE_DEFAULT, FOOTER, norm, stageDue, compose, composeOwner, fillScheduled, recipients, snapshot, changes, noticeText, uncoveredText, uncovered, runLines, leadUrl, dayWords };
