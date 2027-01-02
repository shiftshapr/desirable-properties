import Link from 'next/link';
import { NORTH_STAR_HREF } from '@/lib/north-star';

/** End of /about: the Desirable Properties method for any group or field. The whole story is on /north-star. */
export default function NorthStarServicesPanel() {
  return (
    <section aria-labelledby="north-star-services-heading" className="border-b border-slate-800 bg-gradient-to-r from-slate-950 via-slate-900 to-cyan-950/40">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-cyan-300">For any group, in any field</p>
        <h2 id="north-star-services-heading" className="mt-2 text-3xl font-bold text-white">
          Find your group&apos;s collective north star
        </h2>
        <p className="mt-4 max-w-3xl text-lg leading-relaxed text-slate-200">
          Desirable Properties is how our community wrote down what a better web must do: open calls for input, proposals
          anyone can make, co-editors who decide in the open, and a steering committee that signs off. The same workflows
          can help another community, organization or field agree on what to build toward.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            href={NORTH_STAR_HREF}
            className="inline-flex rounded-lg border-2 border-cyan-300 bg-cyan-500 px-5 py-3 text-sm font-semibold text-slate-950 hover:bg-cyan-400"
          >
            See how your group could use it →
          </Link>
          <Link href="/process" className="inline-flex rounded-lg bg-slate-800 px-5 py-3 text-sm font-medium text-white hover:bg-slate-700">
            How Version 1.0 was made →
          </Link>
        </div>
      </div>
    </section>
  );
}
