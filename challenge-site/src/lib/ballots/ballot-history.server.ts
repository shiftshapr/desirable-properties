import 'server-only';
import { cache } from 'react';
import { SESSION_RECORDS } from '@/data/sessions/records';
import { resolvedSessions } from '@/data/sessions/registry';
import snapshot16 from '@/data/sessions/2026-11-16-results.json';
import snapshot23 from '@/data/sessions/2026-11-23-results.json';
import snapshot30 from '@/data/sessions/2026-11-30-results.json';
import snapshot07 from '@/data/sessions/2026-12-07-results.json';
import snapshot14 from '@/data/sessions/2026-12-14-results.json';
import snapshot21 from '@/data/sessions/2026-12-21-results.json';
import { handleBallotGet, type BallotResults, type BallotStatus, type HeldBackQuestion } from '@/lib/ballots/ballot-core';
import { activeBallotDeps } from '@/lib/ballots/ballot-store.server';
import { historyEntry, sortHistory, type HistoryEntry } from '@/lib/ballots/ballot-history-core';
import { primeSessionState } from '@/lib/sessions/session-state-store.server';

/** Every session ballot with its public results (live, or the checked-in snapshot): /ballots, /rules, session pages. */

/** Published results checked into the repo, shown only when the live vote store cannot be read. */
type Snapshot = { source: { publishedAt?: string }; results: unknown };
const SNAPSHOTS: Record<string, Snapshot> = {
  [(snapshot16 as Snapshot & { results: { slug: string } }).results.slug]: snapshot16 as Snapshot,
  [(snapshot23 as Snapshot & { results: { slug: string } }).results.slug]: snapshot23 as Snapshot,
  [(snapshot30 as Snapshot & { results: { slug: string } }).results.slug]: snapshot30 as Snapshot,
  [(snapshot07 as Snapshot & { results: { slug: string } }).results.slug]: snapshot07 as Snapshot,
  [(snapshot14 as Snapshot & { results: { slug: string } }).results.slug]: snapshot14 as Snapshot,
  [(snapshot21 as Snapshot & { results: { slug: string } }).results.slug]: snapshot21 as Snapshot,
};

type BallotJson = {
  ok: boolean;
  ballot?: {
    status: BallotStatus;
    closesAt: string;
    publishedAt: string | null;
    unavailable?: boolean;
    heldBack?: HeldBackQuestion[];
  };
  results?: BallotResults | null;
};

async function loadHistory(): Promise<HistoryEntry[]> {
  await primeSessionState();
  // The ballot route's own handler with no viewer: the public view, counts only once published.
  const deps = { ...activeBallotDeps(), readSession: async () => null, allowHit: () => true };
  const sessions = resolvedSessions().filter((s) => s.ballot);
  const entries = await Promise.all(
    sessions.map(async (s) => {
      const def = s.ballot!;
      const body = (await handleBallotGet(def.slug, deps)
        .then((r) => r.json())
        .catch(() => ({ ok: false }))) as BallotJson;
      const b = body.ok ? body.ballot : undefined;
      const snap = SNAPSHOTS[def.slug];
      return historyEntry({
        slug: def.slug,
        title: def.title,
        meetingTitle: s.occurrence.meetingTitle,
        date: s.occurrence.date,
        pagePath: def.pagePath,
        status: b?.status ?? 'closed',
        opensAt: def.opensAt,
        closesAt: b?.closesAt ?? def.closesAt,
        publishedAt: b?.publishedAt ?? null,
        unavailable: !b || Boolean(b.unavailable),
        results: body.results ?? null,
        snapshot: snap ? { results: snap.results as BallotResults, publishedAt: snap.source.publishedAt ?? null } : null,
        heldBack: b?.heldBack ?? [],
        decided: SESSION_RECORDS[s.occurrence.slug]?.record.decided ?? [],
      });
    }),
  );
  return sortHistory(entries);
}


/** Once per request. */
export const loadBallotHistory = cache(loadHistory);
