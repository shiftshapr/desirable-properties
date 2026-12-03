'use client';

import { Fragment, useSyncExternalStore } from 'react';
import { formatLocal, formatLocalRange, localizeSegments, prefersHour12, type LocalStyle } from '@/lib/local-time';
import { pacificAndUtc } from '@/lib/sessions/session-phases';

/**
 * Times in the reader's own time zone, with the zone named (owner, 3 Dec 2026). The server render and hydration show
 * the Pacific + UTC text; the browser then swaps in local time. The Pacific + UTC text stays as the tooltip.
 */

const noopSubscribe = () => () => {};
const browserReady = () => true;
const serverReady = () => false;

function useInBrowser(): boolean {
  return useSyncExternalStore(noopSubscribe, browserReady, serverReady);
}

/** One instant. `fallback` is the server text (default "Thu, Dec 3, 8:40 PM PT (04:40 UTC)"). */
export function LocalTime({
  iso,
  style = 'short',
  weekday = true,
  fallback,
  className,
}: {
  iso: string;
  style?: LocalStyle;
  weekday?: boolean;
  fallback?: string;
  className?: string;
}) {
  const inBrowser = useInBrowser();
  const server = fallback ?? pacificAndUtc(iso);
  if (Number.isNaN(new Date(iso).getTime())) return <span className={className}>{server}</span>;
  return (
    <time dateTime={iso} title={inBrowser ? server : undefined} className={className}>
      {inBrowser ? formatLocal(iso, { style, weekday, hour12: prefersHour12() }) : server}
    </time>
  );
}

/** A meeting's start to end, one zone name ("Monday 30 November, 10:00 AM–11:30 AM PST"). */
export function LocalRange({ from, to, fallback, style = 'long' }: { from: string; to: string; fallback: string; style?: 'long' | 'short' }) {
  const inBrowser = useInBrowser();
  return (
    <time dateTime={from} title={inBrowser ? fallback : undefined}>
      {inBrowser ? formatLocalRange(from, to, { style, hour12: prefersHour12() }) : fallback}
    </time>
  );
}

/**
 * A sentence that may name Pacific times ("…until Thursday 3 December, 8:40 PM PT (Friday 04:40 UTC)."): each one is
 * shown in the reader's zone once in the browser. Text with no recognisable time renders unchanged.
 */
export function LocalText({ text }: { text: string | null | undefined }) {
  const inBrowser = useInBrowser();
  if (!text) return null;
  if (!inBrowser) return <>{text}</>;
  const hour12 = prefersHour12();
  return (
    <>
      {localizeSegments(text).map((s, i) =>
        typeof s === 'string' ? (
          <Fragment key={i}>{s}</Fragment>
        ) : (
          <time key={i} dateTime={s.iso} title={s.original}>
            {formatLocal(s.iso, { style: s.long ? 'long' : 'short', weekday: s.weekday, hour12 })}
          </time>
        ),
      )}
    </>
  );
}

export default LocalTime;
