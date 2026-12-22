import Link from 'next/link';
import { ROLES, ROLE_SOURCE } from '@/lib/find-your-role';

/**
 * Start here band (Daveed, 21 Dec 2026): a small copy of the /find-your-role rings. Each ring links straight to
 * that role's card (/find-your-role#<role>). Same geometry as RoleRings, without labels on the rings.
 */
const CORE = 70;
const BAND = 46;
const GAP = 4;
const outer = (i: number) => CORE + BAND * i;
const mid = (i: number) => (outer(i - 1) + GAP + outer(i)) / 2;

export default function RoleRingsTeaser() {
  const R = outer(ROLES.length - 1) + 6;
  return (
    <section id="find-your-role" aria-labelledby="find-your-role-heading" className="scroll-mt-20 border-b border-slate-800 bg-[#141a13]">
      <div className="mx-auto grid max-w-6xl items-center gap-8 px-4 py-12 sm:px-6 md:grid-cols-[240px_minmax(0,1fr)] lg:grid-cols-[280px_minmax(0,1fr)]">
        <svg viewBox={`${-R} ${-R} ${2 * R} ${2 * R}`} className="mx-auto w-48 md:w-full" role="group" aria-label="Six rings, one per role">
          {ROLES.map((r, i) => ({ r, i }))
            .reverse()
            .map(({ r, i }) => (
              <a key={r.key} href={`/find-your-role#${r.key}`} aria-label={`${r.label}: ${r.says}`} className="transition-opacity hover:opacity-80 focus-visible:opacity-80">
                <title>{r.label}</title>
                {i === 0 ? (
                  <circle cx={0} cy={0} r={CORE} fill={r.color} />
                ) : (
                  <circle cx={0} cy={0} r={mid(i)} fill="none" stroke={r.color} strokeWidth={BAND - GAP} />
                )}
              </a>
            ))}
        </svg>
        <div>
          <p className="text-sm font-medium uppercase tracking-[0.2em] text-[#8cc47f]">Find your way in</p>
          <h2 id="find-your-role-heading" className="mt-2 text-3xl font-bold text-white">Not sure where you fit?</h2>
          <p className="mt-3 max-w-2xl text-lg leading-relaxed text-slate-300">
            Pick the role that reflects where you are right now, and see your next steps. Roles change, and every one of
            them is needed.
          </p>
          <ul className="mt-4 flex flex-wrap gap-2">
            {ROLES.map((r) => (
              <li key={r.key}>
                <Link
                  href={`/find-your-role#${r.key}`}
                  className="inline-flex items-center gap-2 rounded-full border border-slate-700 px-3 py-1.5 text-sm text-slate-100 hover:border-slate-500"
                >
                  <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: r.color }} aria-hidden />
                  {r.label}
                </Link>
              </li>
            ))}
          </ul>
          <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2">
            <Link href="/find-your-role" className="inline-flex rounded-lg bg-[#8cc47f] px-4 py-2 font-semibold text-[#141a13] hover:bg-[#a3d497]">
              Find your role →
            </Link>
            <span className="text-xs text-slate-500">
              After{' '}
              <a href={ROLE_SOURCE.pdf} target="_blank" rel="noopener noreferrer" className="underline hover:text-slate-300">
                {ROLE_SOURCE.producer}’s role rings
              </a>
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
