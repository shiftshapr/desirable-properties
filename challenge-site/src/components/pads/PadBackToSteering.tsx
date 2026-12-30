'use client';

import Link from 'next/link';
import { useEffect, useSyncExternalStore } from 'react';
import { LEFT_KEY, RETURN_KEY, TAB_KEY, parsePlace, placeFor } from '@/lib/steering-place';

const never = () => () => {};

/** On a pad opened from the steering list: back to the same spot in it. Nothing for anyone who came another way. */
export default function PadBackToSteering({ padId, className = '' }: { padId: string; className?: string }) {
  const raw = useSyncExternalStore(
    never,
    () => {
      try {
        return placeFor(padId, localStorage.getItem(LEFT_KEY), sessionStorage.getItem(TAB_KEY), Date.now());
      } catch {
        return null;
      }
    },
    () => null,
  );
  // Kept for the tab, so the way back survives moving on to a revised version's pad.
  useEffect(() => {
    if (raw) sessionStorage.setItem(TAB_KEY, raw);
  }, [raw]);
  const place = parsePlace(raw);
  if (!raw || !place) return null;
  return (
    <p className={className}>
      <Link
        href={place.path}
        onClick={() => sessionStorage.setItem(RETURN_KEY, raw)}
        className="inline-flex items-center rounded-lg border border-violet-700/70 bg-violet-950/30 px-3 py-1.5 text-sm font-medium text-violet-100 hover:border-violet-400"
      >
        ← Back to steering
      </Link>
    </p>
  );
}
