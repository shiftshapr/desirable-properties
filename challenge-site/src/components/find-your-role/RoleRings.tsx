'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Role, RoleKey } from '@/lib/find-your-role';

/**
 * The six role rings, redrawn after COPE Scotland's infographic, with its callouts turned into real overlays:
 * pick a role (callout or ring) and a card opens over the figure with next steps on this site.
 * Desktop: callouts sit around the rings on leader lines, and the card opens beside its callout.
 * Phone: the callouts become a list under the rings, and the card opens as a bottom sheet.
 * The open role is kept in the address (#curious) so a link can open it.
 */

const W = 1000;
const H = 700;
const CX = 500;
const CY = 350;
const CORE = 70; // centre disc radius
const BAND = 46; // ring pitch
const GAP = 4;

/** Outer radius of ring i (0 = centre disc). */
const outer = (i: number) => CORE + BAND * i;
/** Mid radius of ring i's band (i >= 1). */
const mid = (i: number) => (outer(i - 1) + GAP + outer(i)) / 2;

type Callout = { x: number; y: number; w: number; angle: number };

/** Callout boxes (viewBox units) and where each leader line lands, by angle in degrees (0 = east, clockwise). */
const CALLOUTS: Record<Role['side'], Callout> = {
  'top-left': { x: 0, y: 40, w: 205, angle: 225 },
  'top-right': { x: 795, y: 40, w: 205, angle: 310 },
  left: { x: 0, y: 290, w: 175, angle: 192 },
  right: { x: 825, y: 290, w: 175, angle: 345 },
  'bottom-left': { x: 0, y: 560, w: 205, angle: 145 },
  'bottom-right': { x: 795, y: 560, w: 205, angle: 40 },
};

function polar(r: number, deg: number) {
  const a = (deg * Math.PI) / 180;
  return { x: CX + r * Math.cos(a), y: CY + r * Math.sin(a) };
}

function leaderPoints(side: Role['side'], ringIndex: number) {
  const c = CALLOUTS[side];
  const leftSide = c.x < CX;
  const r = ringIndex === 0 ? CORE * 0.55 : mid(ringIndex);
  const end = polar(r, c.angle);
  // Start at the box edge that faces the rings, level with the role name, then run straight to the ring.
  const y0 = c.y + 24;
  const x0 = leftSide ? c.x + c.w : c.x;
  const elbowX = leftSide ? x0 + 22 : x0 - 22;
  return { start: { x: x0, y: y0 }, elbow: { x: elbowX, y: y0 }, end, leftSide };
}

const pct = (v: number, of: number) => `${(v / of) * 100}%`;

export default function RoleRings({ roles }: { roles: Role[] }) {
  const [open, setOpen] = useState<RoleKey | null>(null);
  const [hover, setHover] = useState<RoleKey | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const lastTrigger = useRef<HTMLElement | null>(null);

  const select = useCallback((key: RoleKey | null, trigger?: HTMLElement | null) => {
    if (trigger) lastTrigger.current = trigger;
    setOpen(key);
    const url = key ? `#${key}` : window.location.pathname + window.location.search;
    window.history.replaceState(null, '', url);
  }, []);

  // Open the role named in the address on first load and when the hash changes.
  useEffect(() => {
    const fromHash = () => {
      const key = window.location.hash.replace('#', '');
      if (roles.some((r) => r.key === key)) setOpen(key as RoleKey);
    };
    fromHash();
    window.addEventListener('hashchange', fromHash);
    return () => window.removeEventListener('hashchange', fromHash);
  }, [roles]);

  // Escape closes; focus moves into the card when it opens and back when it closes.
  useEffect(() => {
    if (!open) return;
    cardRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        select(null);
        lastTrigger.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, select]);

  const active = open ?? hover;
  const openIndex = roles.findIndex((r) => r.key === open);
  const openRole = openIndex >= 0 ? roles[openIndex] : null;

  return (
    <div className="relative">
      {/* On a phone the callout margins are cropped away so the rings fill the width. */}
      <div className="overflow-hidden md:overflow-visible">
      <div className="relative -ml-[25.8%] w-[151.6%] md:ml-0 md:w-full" style={{ aspectRatio: `${W} / ${H}` }}>
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="absolute inset-0 h-full w-full"
          role="img"
          aria-label="Six concentric rings. From the centre out: Stewardship, Co-creator, Beneficiary, Promoter, Curious, Uncertain."
        >
          <defs>
            {roles.map((r, i) =>
              i === 0 ? null : (
                <g key={r.key}>
                  <path id={`ring-top-${r.key}`} d={`M ${CX - mid(i)} ${CY} A ${mid(i)} ${mid(i)} 0 0 1 ${CX + mid(i)} ${CY}`} />
                  <path id={`ring-bottom-${r.key}`} d={`M ${CX - mid(i)} ${CY} A ${mid(i)} ${mid(i)} 0 0 0 ${CX + mid(i)} ${CY}`} />
                </g>
              ),
            )}
          </defs>

          {/* Dotted halo, as in the original. */}
          <circle cx={CX} cy={CY} r={outer(roles.length - 1) + 22} fill="none" stroke="#334030" strokeWidth="3" strokeDasharray="1 14" strokeLinecap="round" />

          {/* Rings, outermost first so inner ones sit on top. */}
          {[...roles].map((r, i) => ({ r, i })).reverse().map(({ r, i }) => {
            const dim = active && active !== r.key ? 0.32 : 1;
            const common = {
              onClick: (e: React.MouseEvent<SVGElement>) => select(open === r.key ? null : r.key, e.currentTarget as unknown as HTMLElement),
              onMouseEnter: () => setHover(r.key),
              onMouseLeave: () => setHover(null),
              style: { cursor: 'pointer', transition: 'opacity 150ms' },
              opacity: dim,
            };
            if (i === 0) {
              return (
                <g key={r.key} {...common}>
                  <circle cx={CX} cy={CY} r={CORE} fill={r.color} />
                  <text x={CX} y={CY + 6} textAnchor="middle" fontSize="16" fontWeight="800" fill={r.ink} style={{ pointerEvents: 'none' }}>
                    {r.label.toUpperCase()}
                  </text>
                </g>
              );
            }
            const width = BAND - GAP;
            return (
              <g key={r.key} {...common}>
                <circle cx={CX} cy={CY} r={mid(i)} fill="none" stroke={r.color} strokeWidth={width} style={{ pointerEvents: 'stroke' }} />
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

          {/* Leader lines from each callout to its ring (desktop only). */}
          <g className="hidden md:inline" aria-hidden>
            {roles.map((r, i) => {
              const p = leaderPoints(r.side, i);
              const on = active === r.key;
              return (
                <g key={r.key} opacity={active && !on ? 0.35 : 1} style={{ transition: 'opacity 150ms' }}>
                  <polyline
                    points={`${p.start.x},${p.start.y} ${p.elbow.x},${p.elbow.y} ${p.end.x},${p.end.y}`}
                    fill="none"
                    stroke={on ? '#e7ecdf' : '#a3ad9b'}
                    strokeWidth={on ? 3 : 2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <circle cx={p.end.x} cy={p.end.y} r="6" fill={on ? '#e7ecdf' : '#a3ad9b'} stroke="#141a13" strokeWidth="2" />
                </g>
              );
            })}
          </g>
        </svg>

        {/* Callouts: the original's notes, as buttons (desktop). */}
        {roles.map((r) => {
          const c = CALLOUTS[r.side];
          const on = active === r.key;
          return (
            <button
              key={r.key}
              type="button"
              aria-haspopup="dialog"
              aria-expanded={open === r.key}
              aria-controls="role-card"
              onClick={(e) => select(open === r.key ? null : r.key, e.currentTarget)}
              onMouseEnter={() => setHover(r.key)}
              onMouseLeave={() => setHover(null)}
              className={`absolute hidden rounded-xl border px-3 py-2 text-left transition md:block ${
                on ? 'border-slate-300 bg-slate-900 shadow-lg shadow-black/40' : 'border-transparent hover:border-slate-600 hover:bg-slate-900/70'
              } ${active && !on ? 'opacity-50' : ''}`}
              style={{ left: pct(c.x, W), top: pct(c.y, H), width: pct(c.w, W) }}
            >
              <span className="flex items-center gap-2">
                <span className="inline-block h-3.5 w-3.5 shrink-0 rounded-full" style={{ background: r.color }} aria-hidden />
                <span className="text-sm font-extrabold uppercase tracking-wide text-white lg:text-base">{r.label}</span>
              </span>
              <span className="mt-1 block text-xs leading-snug text-slate-300 lg:text-sm">{r.says}</span>
              <span className="mt-1 block text-xs font-semibold text-cyan-300">Next steps →</span>
            </button>
          );
        })}

        {/* The overlay card (desktop: over the figure, beside its callout). */}
        {openRole ? (
          <RoleCard
            role={openRole}
            cardRef={cardRef}
            inner={roles[openIndex - 1]}
            outerRole={roles[openIndex + 1]}
            onPick={(k) => select(k)}
            onClose={() => {
              select(null);
              lastTrigger.current?.focus();
            }}
          />
        ) : null}
      </div>
      </div>

      {/* Phone: the callouts as a list. */}
      <ul className="mt-6 grid gap-2 sm:grid-cols-2 md:hidden">
        {roles.map((r) => (
          <li key={r.key}>
            <button
              type="button"
              aria-haspopup="dialog"
              aria-expanded={open === r.key}
              aria-controls="role-card"
              onClick={(e) => select(r.key, e.currentTarget)}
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
  cardRef,
  inner,
  outerRole,
  onPick,
  onClose,
}: {
  role: Role;
  cardRef: React.RefObject<HTMLDivElement | null>;
  inner?: Role;
  outerRole?: Role;
  onPick: (k: RoleKey) => void;
  onClose: () => void;
}) {
  const c = CALLOUTS[role.side];
  const leftSide = c.x < CX;
  const bottom = role.side.startsWith('bottom');
  // Desktop placement: beside its callout, on the same side, growing toward the middle of the figure.
  const place: React.CSSProperties = {
    ['--card-left' as string]: leftSide ? '0%' : 'auto',
    ['--card-right' as string]: leftSide ? 'auto' : '0%',
    ['--card-top' as string]: bottom ? 'auto' : role.side === 'left' || role.side === 'right' ? '12%' : pct(c.y, H),
    ['--card-bottom' as string]: bottom ? '0%' : 'auto',
  };
  return (
    <>
      <button type="button" aria-label="Close" onClick={onClose} className="fixed inset-0 z-40 bg-black/50 md:hidden" />
      <div
        id="role-card"
        ref={cardRef}
        role="dialog"
        aria-modal="false"
        aria-labelledby="role-card-title"
        tabIndex={-1}
        style={place}
        className="fixed inset-x-0 bottom-0 z-50 max-h-[82vh] overflow-y-auto rounded-t-2xl border border-slate-600 bg-slate-950/95 p-5 shadow-2xl shadow-black/60 outline-none backdrop-blur md:absolute md:inset-auto md:bottom-[var(--card-bottom)] md:left-[var(--card-left)] md:right-[var(--card-right)] md:top-[var(--card-top)] md:max-h-none md:w-[min(460px,50%)] md:rounded-2xl"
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
        <p className="mt-2 text-lg italic text-slate-200">“{role.says}”</p>
        <p className="mt-2 text-sm text-slate-400">{role.here}</p>
        <p className="mt-4 text-xs font-semibold uppercase tracking-[0.18em] text-cyan-400">Your next steps here</p>
        <ul className="mt-2 space-y-2">
          {role.steps.map((s) => (
            <li key={s.title}>
              {s.external ? (
                <a href={s.href} target="_blank" rel="noopener noreferrer" className="block rounded-xl border border-slate-800 bg-slate-900/70 p-3 hover:border-cyan-700">
                  <StepBody step={s} />
                </a>
              ) : (
                <Link href={s.href} className="block rounded-xl border border-slate-800 bg-slate-900/70 p-3 hover:border-cyan-700">
                  <StepBody step={s} />
                </Link>
              )}
            </li>
          ))}
        </ul>
        {inner || outerRole ? (
          <p className="mt-4 flex flex-wrap items-center gap-2 text-sm text-slate-400">
            <span>Not quite you?</span>
            {[inner, outerRole].filter(Boolean).map((r) => (
              <button
                key={r!.key}
                type="button"
                onClick={() => onPick(r!.key)}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-700 px-3 py-1 text-slate-200 hover:border-slate-500"
              >
                <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: r!.color }} aria-hidden />
                {r!.label}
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
      <span className="block font-semibold text-white">{step.title}</span>
      <span className="mt-0.5 block text-sm text-slate-400">{step.text}</span>
      <span className="mt-1 block text-sm font-semibold text-cyan-300">
        {step.cta} {step.external ? '↗' : '→'}
      </span>
    </>
  );
}
