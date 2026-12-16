'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties } from 'react';
import {
  KIND_LABEL,
  KIND_SHORT,
  WINDOW_KINDS,
  daySegment,
  itemsTouching,
  labelOnSegment,
  localDay,
  monthWeeks,
  pointItemsOn,
  shiftMonth,
  type CalendarItem,
  type CalendarKind,
} from '@/lib/calendar/calendar-core';
import { shareIntents, sharesOnDay, type Share } from '@/lib/calendar/shares-core';
import type { SearchHit } from '@/lib/calendar/transcript-search-core';
import { chipLabel, STATUS_LABEL, type DayView } from '@/lib/segments/segments-core';
import s from './calendar.module.css';

/** Colour of each kind: windows verification yellow, screening orange, vote green (owner, 15 Dec 2026). */
const COLOR: Record<CalendarKind, [string, string]> = {
  session: ['var(--sky)', 'var(--sky-soft)'],
  club: ['var(--soil)', 'var(--soil-soft)'],
  review: ['var(--yellow)', 'var(--band)'],
  screen: ['var(--orange)', 'var(--band)'],
  vote: ['var(--green)', 'var(--band)'],
  deadline: ['var(--ink)', 'var(--band)'],
};

const DOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const ID_RE = /^[A-Za-z0-9-]+$/;

const fmtDay = (d: Date) => d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
const fmtTime = (iso: string) => new Date(iso).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
const fmtWhen = (it: CalendarItem) => {
  const a = new Date(it.start);
  const b = new Date(it.end);
  if (it.kind === 'deadline') return fmtDay(a);
  if (WINDOW_KINDS.includes(it.kind)) return `${fmtDay(a)}, ${fmtTime(it.start)} to ${fmtDay(b)}, ${fmtTime(it.end)}`;
  return `${fmtDay(a)}, ${fmtTime(it.start)} to ${fmtTime(it.end)}`;
};
const clock = (t: number) => {
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const x = String(t % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}`;
};
const monthTitle = (month: string) => {
  const [y, m] = month.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
};

function Highlight({ text, q }: { text: string; q: string }) {
  const term = q.replace(/"/g, '').trim().split(/\s+/)[0];
  if (!term || term.length < 2) return <>{text}</>;
  const i = text.toLowerCase().indexOf(term.toLowerCase());
  if (i < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, i)}
      <mark>{text.slice(i, i + term.length)}</mark>
      {text.slice(i + term.length)}
    </>
  );
}

/** Share one link: the device's own share sheet where there is one, else copy plus "post your own" links. */
function ShareButton({ share }: { share: Share }) {
  const [openMenu, setOpenMenu] = useState(false);
  const [copied, setCopied] = useState(false);
  const onShare = async () => {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: share.title, url: share.url });
        return;
      } catch (e) {
        if (e instanceof DOMException && e.name === 'AbortError') return;
      }
    }
    setOpenMenu((v) => !v);
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(share.url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {}
  };
  return (
    <>
      <button type="button" className={s.shareBtn} onClick={onShare} aria-expanded={openMenu} aria-label={`Share “${share.title}”`}>
        Share
      </button>
      {openMenu ? (
        <div className={s.shareMenu}>
          <button type="button" onClick={copy}>
            {copied ? 'Copied' : 'Copy link'}
          </button>
          {shareIntents(share.title, share.url).map((x) => (
            <a key={x.key} href={x.href} target="_blank" rel="noopener noreferrer">
              {x.label}
            </a>
          ))}
        </div>
      ) : null}
    </>
  );
}

type Search = { q: string; speaker: string; hits: SearchHit[]; total: number; truncated: boolean } | null;

const noop = () => () => {};

export default function CalendarClient({
  items,
  month,
  nowIso,
  initialQ = '',
  initialSpeaker = '',
}: {
  items: CalendarItem[];
  month: string;
  nowIso: string;
  initialQ?: string;
  initialSpeaker?: string;
}) {
  // Dates are laid out in the reader's own time zone, so the grid renders in the browser only.
  const mounted = useSyncExternalStore(noop, () => true, () => false);
  const [open, setOpen] = useState<{ item?: CalendarItem; day?: Date } | null>(null);
  const [speakers, setSpeakers] = useState<{ name: string; turns: number }[]>([]);
  const [q, setQ] = useState(initialQ);
  const [speaker, setSpeaker] = useState(initialSpeaker);
  const [search, setSearch] = useState<Search>(null);
  const [busy, setBusy] = useState(false);
  const [shares, setShares] = useState<Share[]>([]);
  const dlg = useRef<HTMLDialogElement>(null);
  const byId = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);
  const weeks = useMemo(() => monthWeeks(month), [month]);
  // Who leads each session (Gov Hub segment sign-ups, /lead), keyed by the reader's local day of the session start.
  const [leads, setLeads] = useState<Record<string, DayView>>({});
  useEffect(() => {
    const first = weeks[0]?.[0];
    const last = weeks.at(-1)?.at(-1);
    if (!first || !last) return;
    const from = localDay(new Date(first.getTime() - 86400000));
    const to = localDay(new Date(last.getTime() + 86400000));
    fetch(`/api/sessions/segments?from=${from}&to=${to}`, { cache: 'no-store' })
      .then((r) => r.json())
      .then((j: { days?: DayView[] }) => setLeads(Object.fromEntries((j.days ?? []).map((d) => [localDay(new Date(d.starts_at)), d]))))
      .catch(() => {});
  }, [weeks]);
  const now = useMemo(() => new Date(nowIso), [nowIso]);

  const runSearch = useCallback(async (qq: string, sp: string) => {
    if (!qq.trim() && !sp) {
      setSearch(null);
      return;
    }
    setBusy(true);
    try {
      const r = await fetch(`/api/calendar/search?q=${encodeURIComponent(qq)}&speaker=${encodeURIComponent(sp)}`);
      const j = await r.json();
      setSearch({ q: qq, speaker: sp, hits: j.hits ?? [], total: j.total ?? 0, truncated: Boolean(j.truncated) });
    } catch {
      setSearch({ q: qq, speaker: sp, hits: [], total: 0, truncated: false });
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    fetch('/api/calendar/search')
      .then((r) => r.json())
      .then((j) => setSpeakers(j.speakers ?? []))
      .catch(() => {});
    fetch('/api/calendar/shares')
      .then((r) => r.json())
      .then((j) => setShares(Array.isArray(j.shares) ? j.shares : []))
      .catch(() => {});
    if (initialQ || initialSpeaker) void Promise.resolve().then(() => runSearch(initialQ, initialSpeaker));
    const h = window.location.hash.slice(1);
    const fromHash = h && ID_RE.test(h) ? byId.get(h) : undefined;
    const raf = fromHash ? requestAnimationFrame(() => setOpen({ item: fromHash })) : 0;
    return () => cancelAnimationFrame(raf);
  }, [byId, runSearch, initialQ, initialSpeaker]);

  useEffect(() => {
    const d = dlg.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  const openItem = (it: CalendarItem) => {
    setOpen({ item: it });
    try {
      history.replaceState(null, '', `${window.location.pathname}${window.location.search}#${it.id}`);
    } catch {}
  };
  const closeDialog = () => {
    setOpen(null);
    try {
      history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
    } catch {}
  };
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    if (speaker) params.set('speaker', speaker);
    try {
      history.replaceState(null, '', `${window.location.pathname}${params.toString() ? `?${params}` : ''}`);
    } catch {}
    void runSearch(q.trim(), speaker);
  };
  const clearSearch = () => {
    setQ('');
    setSpeaker('');
    setSearch(null);
    try {
      history.replaceState(null, '', window.location.pathname);
    } catch {}
  };

  // "Now": the session under way or next, the windows open now, and the next book club.
  const t = now.getTime();
  const sessions = items.filter((i) => i.kind === 'session');
  const current = [...sessions].reverse().find((i) => new Date(i.start).getTime() <= t);
  const next = sessions.find((i) => new Date(i.start).getTime() > t);
  const openWindows = items.filter((i) => WINDOW_KINDS.includes(i.kind) && new Date(i.start).getTime() <= t && t < new Date(i.end).getTime());
  const nextWindow = items.find((i) => WINDOW_KINDS.includes(i.kind) && new Date(i.start).getTime() > t);

  const groups = useMemo(() => {
    if (!search) return [];
    const m = new Map<string, SearchHit[]>();
    for (const h of search.hits) m.set(h.slug, [...(m.get(h.slug) ?? []), h]);
    return [...m.entries()];
  }, [search]);

  const it = open?.item;
  const dayItems = open?.day ? itemsTouching(items, open.day) : [];
  const dayShares = open?.day ? sharesOnDay(shares, open.day) : [];
  const stepDay = useCallback((by: number) => {
    setOpen((o) => (o?.day ? { day: new Date(o.day.getFullYear(), o.day.getMonth(), o.day.getDate() + by) } : o));
  }, []);
  useEffect(() => {
    if (!open?.day) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') stepDay(-1);
      if (e.key === 'ArrowRight') stepDay(1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open?.day, stepDay]);
  const todayKey = mounted ? localDay(new Date()) : '';
  const [mm] = month.split('-').slice(1).map(Number);

  return (
    <div className={s.root}>
      <div className={s.now}>
        <div className={s.wrap}>
          {current ? (
            <span>
              <b>Latest session:</b> {current.title} ({new Date(current.start).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })})
            </span>
          ) : null}
          {openWindows.map((w) => (
            <button key={w.id} type="button" className={s.pill} style={{ background: COLOR[w.kind][0], border: 0, cursor: 'pointer' }} onClick={() => openItem(w)}>
              {KIND_SHORT[w.kind]} open until {mounted ? `${new Date(w.end).toLocaleDateString(undefined, { weekday: 'short' })} ${fmtTime(w.end)}` : '…'}
            </button>
          ))}
          {!openWindows.length && nextWindow && mounted ? (
            <span>
              Next: <b>{KIND_SHORT[nextWindow.kind]}</b> opens {new Date(nextWindow.start).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })}
            </span>
          ) : null}
          {next ? (
            <span>
              Next session: <b>{next.title}</b>, {new Date(next.start).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })}
            </span>
          ) : null}
        </div>
      </div>

      <main className={s.wrap}>
        <div className={s.top}>
          <div>
            <h1 className={s.title}>{mounted ? monthTitle(month) : month}</h1>
            <nav className={s.nav} aria-label="Months">
              <Link className={s.navBtn} href={`/calendar/${shiftMonth(month, -1)}`} aria-label="Previous month">
                ‹ Previous
              </Link>
              <Link className={s.navBtn} href="/calendar">
                This month
              </Link>
              <Link className={s.navBtn} href={`/calendar/${shiftMonth(month, 1)}`} aria-label="Next month">
                Next ›
              </Link>
            </nav>
          </div>
          <form className={s.search} role="search" onSubmit={submit}>
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search every transcript, e.g. bridge" aria-label="Search transcripts" maxLength={120} />
            <select value={speaker} onChange={(e) => setSpeaker(e.target.value)} aria-label="Speaker">
              <option value="">Any speaker</option>
              {speakers.map((x) => (
                <option key={x.name} value={x.name}>
                  {x.name} ({x.turns})
                </option>
              ))}
            </select>
            <button type="submit">{busy ? 'Searching…' : 'Search'}</button>
          </form>
        </div>

        {search ? (
          <section className={s.results} aria-live="polite">
            <button type="button" className={s.back} onClick={clearSearch}>
              ‹ Back to the month
            </button>
            <h2>
              {search.total} moment{search.total === 1 ? '' : 's'}
              {search.q ? ` for “${search.q}”` : ''}
            </h2>
            <p className={s.meta}>
              {search.speaker ? `Said by ${search.speaker} · ` : ''}
              {groups.length} session{groups.length === 1 ? '' : 's'}
              {search.truncated ? ` · first ${search.hits.length} shown` : ''} · published transcripts only
            </p>
            {groups.map(([slug, hits]) => (
              <div key={slug} className={s.sess}>
                <h3>
                  {hits[0].title} · {new Date(`${hits[0].date}T12:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}
                </h3>
                {hits.map((h) => (
                  <a key={`${slug}-${h.t}`} className={s.hit} href={`${h.href}#t-${h.t}`}>
                    <span className={s.ts}>{clock(h.t)}</span>
                    <span>
                      <span className={s.who}>{h.speaker}</span>
                      <p>
                        <Highlight text={h.snippet} q={search.q} />
                      </p>
                    </span>
                  </a>
                ))}
              </div>
            ))}
            {!search.total ? <p className={s.meta}>Nothing found. Try one word, or another speaker.</p> : null}
          </section>
        ) : (
          <section>
            <ul className={s.legend}>
              {(['session', 'club', 'review', 'screen', 'vote', 'deadline'] as CalendarKind[]).map((k) => (
                <li key={k} style={{ '--c': COLOR[k][0] } as CSSProperties}>
                  {KIND_LABEL[k]}
                </li>
              ))}
            </ul>
            {mounted ? (
              <div className={s.grid}>
                {DOW.map((d) => (
                  <div key={d} className={s.dow}>
                    {d}
                  </div>
                ))}
                {weeks.flatMap((week) =>
                  week.map((day, i) => {
                    const key = localDay(day);
                    const segs = items
                      .filter((x) => WINDOW_KINDS.includes(x.kind))
                      .flatMap((x) => {
                        const seg = daySegment(x, day);
                        return seg ? [{ x, seg }] : [];
                      });
                    const points = pointItemsOn(items, day);
                    return (
                      <div
                        key={key}
                        className={`${s.day} ${day.getMonth() + 1 !== mm ? s.out : ''} ${key === todayKey ? s.today : ''}`}
                        onClick={(e) => {
                          // Anywhere on the day that isn't one of its items opens the day.
                          if (!(e.target as HTMLElement).closest(`.${s.seg}, .${s.chip}`)) setOpen({ day });
                        }}
                      >
                        <div className={s.numRow}>
                          <button type="button" className={s.num} aria-label={`${fmtDay(day)}: everything on this day`}>
                            {day.getDate()}
                          </button>
                          {leads[key] && leads[key].phase !== 'past' ? (
                            <span className={s.leadChip} data-chip={leads[key].summary.chip} title="Who leads this session: open the day">
                              {chipLabel(leads[key].summary)}
                            </span>
                          ) : null}
                        </div>
                        <div className={s.lane}>
                          {segs.map(({ x, seg }) => (
                            <button
                              key={x.id}
                              type="button"
                              title={x.title}
                              className={`${s.seg} ${seg.isStart ? s.segS : ''} ${seg.isEnd ? s.segE : ''}`}
                              style={{ '--c': COLOR[x.kind][0], left: `${seg.left * 100}%`, width: `${seg.width * 100}%` } as CSSProperties}
                              onClick={() => openItem(x)}
                            >
                              {labelOnSegment(seg, x, day, i === 0) ? KIND_SHORT[x.kind] : ''}
                            </button>
                          ))}
                        </div>
                        {points.map((x) => (
                          <button
                            key={x.id}
                            type="button"
                            title={x.title}
                            className={`${s.chip} ${x.status === 'Planned' ? s.planned : ''}`}
                            style={{ '--c': COLOR[x.kind][0], '--soft': COLOR[x.kind][1] } as CSSProperties}
                            onClick={() => openItem(x)}
                          >
                            {x.kind !== 'deadline' ? <time dateTime={x.start}>{fmtTime(x.start)}</time> : null}
                            {x.title}
                          </button>
                        ))}
                      </div>
                    );
                  }),
                )}
              </div>
            ) : (
              <p className={s.loading}>Loading the month…</p>
            )}
            <p className={s.note}>
              Times are in your own time zone. Verification, screening and the vote share one line and sit where their hours fall. Click any item for a
              summary and its sources, or a day number for everything on that day.
            </p>
          </section>
        )}
      </main>

      <dialog ref={dlg} className={s.dialog} onClose={closeDialog} onClick={(e) => e.target === e.currentTarget && closeDialog()} aria-labelledby="cal-dlg-title">
        {it ? (
          <>
            <div className={s.mh} style={{ '--c': COLOR[it.kind][0] } as CSSProperties}>
              <div className={s.mk}>
                {it.status === 'Planned' ? 'Planned session' : KIND_LABEL[it.kind]}
                {it.subtitle && it.status !== 'Planned' ? ` · ${it.subtitle}` : ''}
              </div>
              <h2 id="cal-dlg-title">{it.title}</h2>
              <div className={s.when}>{fmtWhen(it)}</div>
            </div>
            <div className={s.mb}>
              <span className={s.status}>{it.status}</span>
              <p>{it.summary}</p>
            </div>
            <div className={s.links}>
              {it.links.map((l) =>
                l.href ? (
                  <a key={l.label} className={s.link} href={l.href} {...(/^https?:/.test(l.href) ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
                    {l.label}
                  </a>
                ) : (
                  <span key={l.label} className={`${s.link} ${s.soon}`}>
                    {l.label}
                  </span>
                ),
              )}
            </div>
          </>
        ) : open?.day ? (
          <>
            <div className={s.mh} style={{ '--c': 'var(--leaf)' } as CSSProperties}>
              <div className={s.dayNav}>
                <button type="button" onClick={() => stepDay(-1)} aria-label="Previous day">
                  ‹
                </button>
                <div>
                  <div className={s.mk}>Day</div>
                  <h2 id="cal-dlg-title">{fmtDay(open.day)}</h2>
                </div>
                <button type="button" onClick={() => stepDay(1)} aria-label="Next day">
                  ›
                </button>
              </div>
            </div>
            <div className={s.dayList}>
              <h3>On the calendar</h3>
              {dayItems.length ? (
                dayItems.map((x) => (
                  <button key={x.id} type="button" className={s.dayItem} style={{ '--c': COLOR[x.kind][0] } as CSSProperties} onClick={() => openItem(x)}>
                    <span className={s.dayKind}>{x.status === 'Planned' ? 'Planned session' : KIND_LABEL[x.kind]}</span>
                    <span className={s.dayTitle}>{x.title}</span>
                    <span className={s.dayWhen}>{x.kind === 'deadline' ? '' : WINDOW_KINDS.includes(x.kind) ? `until ${fmtDay(new Date(x.end))}, ${fmtTime(x.end)}` : fmtTime(x.start)}</span>
                  </button>
                ))
              ) : (
                <p className={s.meta}>Nothing on the calendar this day.</p>
              )}
              {open.day && leads[localDay(open.day)] ? <DayPlan day={leads[localDay(open.day)]} /> : null}
              <h3>Shared this day</h3>
              {dayShares.length ? (
                <>
                  <p className={s.meta}>Help them travel: read, like, repost or share.</p>
                  {dayShares.map((x) => (
                    <div key={x.id} className={s.shareRow}>
                      <a className={s.shareLink} href={x.url} target="_blank" rel="noopener noreferrer">
                        <span className={s.dayKind}>
                          {x.source} · {fmtTime(x.at)}
                        </span>
                        <span className={s.dayTitle}>{x.title}</span>
                        <span className={s.shareAction}>{x.action} →</span>
                      </a>
                      <ShareButton share={x} />
                    </div>
                  ))}
                </>
              ) : (
                <p className={s.meta}>No Substack or social posts this day.</p>
              )}
            </div>
          </>
        ) : null}
        <div className={s.mf}>
          <button type="button" onClick={closeDialog}>
            Close
          </button>
        </div>
      </dialog>
    </div>
  );
}

/** The session's stacked plan in the day view: each part in order, who leads it or runs it, and its status. */
function DayPlan({ day }: { day: DayView }) {
  const host = day.segments.find((x) => x.span === 'meeting');
  const parts = day.segments.filter((x) => x.span !== 'meeting');
  return (
    <>
      <h3>Who leads this session</h3>
      <p className={s.meta} style={{ margin: 0 }}>
        Host: {host?.co_leads[0]?.name ?? (host ? `none yet (${STATUS_LABEL[host.status].toLowerCase()})` : 'none')}
      </p>
      <ol className={s.plan}>
        {parts.map((x) => (
          <li key={x.key} className={s.planRow}>
            <span className={s.dayWhen}>{fmtTime(x.starts_at)}</span>
            <span>
              <span className={s.dayTitle}>{x.label}</span>
              {x.detail ? <span className={s.dayWhen}> · {x.detail}</span> : null}
              <span className={s.planWho}>{x.run_by ? `Run by ${x.run_by}` : x.co_leads.length ? x.co_leads.map((c) => c.name).join(', ') : 'Needs a co-lead'}</span>
            </span>
            {x.run_by ? <span /> : <span className={s.leadChip} data-chip={x.status === 'filled' ? 'all_led' : x.status}>{STATUS_LABEL[x.status]}</span>}
          </li>
        ))}
      </ol>
      {day.phase === 'open' ? (
        <Link className={s.link} href={`/lead?date=${day.date}#lead-a-segment`}>
          Sign up to lead or co-lead
        </Link>
      ) : null}
    </>
  );
}
