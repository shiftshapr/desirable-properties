'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Role, RoleKey } from '@/lib/find-your-role';

/**
 * The six role rings, redrawn after COPE Scotland's infographic. The rings alone carry the labels (Daveed, 20 Dec
 * 2026: no side notes, leader lines or dotted halo). Click or tap a ring, or rest the pointer on it, and its card opens right there,
 * with next steps on this site; on a phone the card opens as a bottom sheet, and a list under the rings gives a
 * bigger target than a thin ring. The open role is kept in the address (#curious) so a link can open it.
 */

const CORE = 70; // centre disc radius
const BAND = 46; // ring pitch
const GAP = 4;
const C = 0; // rings are drawn around the origin

/** Outer radius of ring i (0 = centre disc). */
const outer = (i: number) => CORE + BAND * i;
/** Mid radius of ring i's band (i >= 1). */
const mid = (i: number) => (outer(i - 1) + GAP + outer(i)) / 2;

/** How long the pointer must rest on a ring before its card opens (Daveed, 20 Dec: dwell, not mouseover). */
const DWELL_MS = 700;
/** Moving more than this many pixels restarts the dwell. */
const DWELL_SLOP = 6;

/** Where the card opens, as fractions of the figure (0..1). Null = centred (keyboard, deep link). */
type Anchor = { x: number; y: number } | null;

export default function RoleRings({ roles }: { roles: Role[] }) {
  const [open, setOpen] = useState<RoleKey | null>(null);
  const [anchor, setAnchor] = useState<Anchor>(null);
  const [hover, setHover] = useState<RoleKey | null>(null);
  const figRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const lastTrigger = useRef<HTMLElement | SVGElement | null>(null);
  const dwell = useRef<{ timer: number | null; key: RoleKey | null; x: number; y: number }>({ timer: null, key: null, x: 0, y: 0 });

  const R = outer(roles.length - 1);
  const pad = 6;
  const view = `${-R - pad} ${-R - pad} ${2 * (R + pad)} ${2 * (R + pad)}`;

  const select = useCallback((key: RoleKey | null, at: Anchor = null, trigger?: HTMLElement | SVGElement | null) => {
    if (trigger) lastTrigger.current = trigger;
    setOpen(key);
    setAnchor(at);
    const url = key ? `#${key}` : window.location.pathname + window.location.search;
    window.history.replaceState(null, '', url);
  }, []);

  // Open the role named in the address on first load and when the hash changes.
  useEffect(() => {
    const fromHash = () => {
      const key = window.location.hash.replace('#', '');
      if (roles.some((r) => r.key === key)) {
        setOpen(key as RoleKey);
        setAnchor(null);
      }
    };
    fromHash();
    window.addEventListener('hashchange', fromHash);
    return () => window.removeEventListener('hashchange', fromHash);
  }, [roles]);

  // Escape closes; focus moves into the card when it opens and back when it closes.
  useEffect(() => {
    if (!open) return;
    cardRef.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        select(null);
        lastTrigger.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, select]);

  const stopDwell = () => {
    if (dwell.current.timer) window.clearTimeout(dwell.current.timer);
    dwell.current.timer = null;
    dwell.current.key = null;
  };
  useEffect(() => stopDwell, []);

  /** Pointer resting on a ring: open its card where it rests. Only a real mouse; touch uses taps. */
  const onRingPointerMove = (key: RoleKey, e: React.PointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    const d = dwell.current;
    const still = d.key === key && Math.hypot(e.clientX - d.x, e.clientY - d.y) <= DWELL_SLOP;
    if (still && d.timer) return;
    stopDwell();
    if (open === key) return;
    d.key = key;
    d.x = e.clientX;
    d.y = e.clientY;
    const at = clickAt(e);
    const target = e.currentTarget as SVGElement;
    d.timer = window.setTimeout(() => {
      d.timer = null;
      select(key, at, target);
    }, DWELL_MS);
  };

  const clickAt = (e: React.MouseEvent): Anchor => {
    const box = figRef.current?.getBoundingClientRect();
    if (!box || !box.width) return null;
    return { x: (e.clientX - box.left) / box.width, y: (e.clientY - box.top) / box.height };
  };

  const active = open ?? hover;
  const openIndex = roles.findIndex((r) => r.key === open);
  const openRole = openIndex >= 0 ? roles[openIndex] : null;

  return (
    <div className="relative">
      <p className="mb-4 text-center text-sm text-slate-400">
        <span className="hidden md:inline">Rest on or click</span>
        <span className="md:hidden">Tap</span> the ring that fits you today to see your next steps.
      </p>
      <div ref={figRef} className="relative mx-auto aspect-square w-full max-w-[620px]">
        <svg
          viewBox={view}
          className="absolute inset-0 h-full w-full"
          role="group"
          aria-label="Six concentric rings. From the centre out: Stewardship, Co-creator, Beneficiary, Promoter, Curious, Uncertain."
        >
          <defs>
            {roles.map((r, i) =>
              i === 0 ? null : (
                <g key={r.key}>
                  <path id={`ring-top-${r.key}`} d={`M ${C - mid(i)} ${C} A ${mid(i)} ${mid(i)} 0 0 1 ${C + mid(i)} ${C}`} />
                  <path id={`ring-bottom-${r.key}`} d={`M ${C - mid(i)} ${C} A ${mid(i)} ${mid(i)} 0 0 0 ${C + mid(i)} ${C}`} />
                </g>
              ),
            )}
          </defs>

          {/* Rings, outermost first so inner ones sit on top. */}
          {roles
            .map((r, i) => ({ r, i }))
            .reverse()
            .map(({ r, i }) => {
              const dim = active && active !== r.key ? 0.32 : 1;
              const common = {
                role: 'button',
                tabIndex: 0,
                'aria-label': `${r.label}: ${r.says} Show next steps.`,
                'aria-haspopup': 'dialog' as const,
                'aria-expanded': open === r.key,
                onClick: (e: React.MouseEvent<SVGGElement>) => {
                  stopDwell();
                  if (open === r.key) select(null);
                  else select(r.key, clickAt(e), e.currentTarget);
                },
                onPointerMove: (e: React.PointerEvent<SVGGElement>) => onRingPointerMove(r.key, e),
                onKeyDown: (e: React.KeyboardEvent<SVGGElement>) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    select(open === r.key ? null : r.key, null, e.currentTarget);
                  }
                },
                onMouseEnter: () => setHover(r.key),
                onMouseLeave: () => {
                  setHover(null);
                  if (dwell.current.key === r.key) stopDwell();
                },
                opacity: dim,
                className: 'cursor-pointer outline-none transition-opacity',
              };
              if (i === 0) {
                return (
                  <g key={r.key} {...common}>
                    <circle cx={C} cy={C} r={CORE} fill={r.color} />
                    <text x={C} y={C + 6} textAnchor="middle" fontSize="16" fontWeight="800" fill={r.ink} style={{ pointerEvents: 'none' }}>
                      {r.label.toUpperCase()}
                    </text>
                  </g>
                );
              }
              return (
                <g key={r.key} {...common}>
                  <circle cx={C} cy={C} r={mid(i)} fill="none" stroke={r.color} strokeWidth={BAND - GAP} style={{ pointerEvents: 'stroke' }} />
                  {(['top', 'bottom'] as const).map((part) => (
                    <text key={part} fontSize="17" fontWeight="800" fill={r.ink} dominantBaseline="central" style={{ pointerEvents: 'none' }}>
                      <textPath href={`#ring-${part}-${r.key}`} startOffset="50%" textAnchor="middle">
                        {r.label.toUpperCase()}
                      </textPath>
                    </text>
                  ))}
                </g>
              );
            })}
        </svg>

        {openRole ? (
          <RoleCard
            role={openRole}
            anchor={anchor}
            cardRef={cardRef}
            inner={roles[openIndex - 1]}
            outerRole={roles[openIndex + 1]}
            onPick={(k) => select(k, anchor)}
            onClose={() => {
              select(null);
              lastTrigger.current?.focus();
            }}
          />
        ) : null}
      </div>

      {/* Phone: a bigger target than a thin ring. */}
      <ul className="mt-6 grid gap-2 sm:grid-cols-2 md:hidden">
        {roles.map((r) => (
          <li key={r.key}>
            <button
              type="button"
              aria-haspopup="dialog"
              aria-expanded={open === r.key}
              onClick={(e) => select(r.key, null, e.currentTarget)}
              className="flex w-full items-start gap-3 rounded-xl border border-slate-800 bg-slate-900/60 p-3 text-left hover:border-slate-600"
            >
              <span className="mt-1 inline-block h-4 w-4 shrink-0 rounded-full" style={{ background: r.color }} aria-hidden />
              <span>
                <span className="block font-extrabold uppercase tracking-wide text-white">{r.label}</span>
                <span className="block text-sm text-slate-300">{r.says}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function RoleCard({
  role,
  anchor,
  cardRef,
  inner,
  outerRole,
  onPick,
  onClose,
}: {
  role: Role;
  anchor: Anchor;
  cardRef: React.RefObject<HTMLDivElement | null>;
  inner?: Role;
  outerRole?: Role;
  onPick: (k: RoleKey) => void;
  onClose: () => void;
}) {
  // Desktop: open beside the click, toward the roomier side, and stay near the figure's height.
  const place: React.CSSProperties = anchor
    ? {
        ['--card-left' as string]: anchor.x < 0.5 ? `calc(${anchor.x * 100}% + 14px)` : 'auto',
        ['--card-right' as string]: anchor.x < 0.5 ? 'auto' : `calc(${(1 - anchor.x) * 100}% + 14px)`,
        ['--card-top' as string]: `${Math.min(Math.max(anchor.y * 100 - 20, -4), 14)}%`,
        ['--card-shift' as string]: '0px',
      }
    : {
        ['--card-left' as string]: '50%',
        ['--card-right' as string]: 'auto',
        ['--card-top' as string]: '4%',
        ['--card-shift' as string]: '-50%',
      };
  return (
    <>
      <button type="button" aria-label="Close" tabIndex={-1} onClick={onClose} className="fixed inset-0 z-40 bg-black/50 md:hidden" />
      <div
        id="role-card"
        ref={cardRef}
        role="dialog"
        aria-modal="false"
        aria-labelledby="role-card-title"
        tabIndex={-1}
        style={place}
        className="fixed inset-x-0 bottom-0 z-50 max-h-[82vh] overflow-y-auto rounded-t-2xl border border-slate-600 bg-slate-950/95 p-5 shadow-2xl shadow-black/60 outline-none backdrop-blur md:absolute md:inset-auto md:left-[var(--card-left)] md:right-[var(--card-right)] md:top-[var(--card-top)] md:max-h-[92%] md:w-[380px] md:p-4 md:translate-x-[var(--card-shift)] md:rounded-2xl"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="inline-block h-5 w-5 shrink-0 rounded-full" style={{ background: role.color }} aria-hidden />
            <h3 id="role-card-title" className="text-xl font-extrabold uppercase tracking-wide text-white">
              {role.label}
            </h3>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg px-2 py-1 text-slate-400 hover:bg-slate-800 hover:text-white" aria-label="Close">
            ✕
          </button>
        </div>
        <p className="mt-2 text-base italic text-slate-200">“{role.says}”</p>
        <p className="mt-2 text-sm text-slate-400">{role.here}</p>
        <p className="mt-3 text-xs font-semibold uppercase tracking-[0.18em] text-cyan-400">Your next steps here</p>
        <ul className="mt-2 space-y-1.5">
          {role.steps.map((s) => (
            <li key={s.title}>
              {s.external ? (
                <a href={s.href} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 rounded-xl border border-slate-800 bg-slate-900/70 px-3 py-2 hover:border-cyan-700">
                  <StepBody step={s} />
                </a>
              ) : (
                <Link href={s.href} className="flex items-center gap-3 rounded-xl border border-slate-800 bg-slate-900/70 px-3 py-2 hover:border-cyan-700">
                  <StepBody step={s} />
                </Link>
              )}
            </li>
          ))}
        </ul>
        {inner || outerRole ? (
          <p className="mt-3 flex flex-wrap items-center gap-2 text-sm text-slate-400">
            <span>Not quite you?</span>
            {[inner, outerRole].filter((r): r is Role => Boolean(r)).map((r) => (
              <button
                key={r.key}
                type="button"
                onClick={() => onPick(r.key)}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-700 px-3 py-1 text-slate-200 hover:border-slate-500"
              >
                <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: r.color }} aria-hidden />
                {r.label}
              </button>
            ))}
          </p>
        ) : null}
      </div>
    </>
  );
}

function StepBody({ step }: { step: Role['steps'][number] }) {
  return (
    <>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-white">{step.title}</span>
        <span className="block text-xs leading-snug text-slate-400">{step.text}</span>
      </span>
      <span className="shrink-0 text-sm font-semibold text-cyan-300" aria-hidden>
        {step.external ? '↗' : '→'}
      </span>
    </>
  );
}
