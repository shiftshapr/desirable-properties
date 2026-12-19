import Link from 'next/link';
import type { Hub } from '@/lib/hubs';

/** Top of a hub page: back link, heading, the hub's one-sentence blurb. */
export default function HubHeader({ hub, children }: { hub: Hub; children?: React.ReactNode }) {
  return (
    <header>
      <p className="text-sm">
        <Link href="/" className="text-cyan-300 hover:text-cyan-200">
          ← Home
        </Link>
      </p>
      <h1 className="mt-4 text-4xl font-bold text-white sm:text-5xl">{hub.label}</h1>
      <p className="mt-4 max-w-3xl text-lg leading-relaxed text-slate-300">{hub.blurb}</p>
      {children}
    </header>
  );
}
