import { fetchReadinessBoard } from '@/lib/v1-readiness.server';
import { openProposalCountsByDp } from '@/lib/open-proposals.server';
import { coEditorCountFromDetail } from '@/lib/workgroup-roster-nudge';

export const SEATS_PER_DP = 2;

export type CoEditorStatus = {
  seatsFilled: number;
  seatsTotal: number;
  /** DPs with at least one open co-editor seat, in DP order. */
  needsCoEditor: Array<{ dp: string; seats: number }>;
  openProposals: number | null;
  openByDp: Map<string, number>;
};

const FRESH_MS = 2 * 60_000;
let last: { at: number; value: CoEditorStatus | null } | null = null;
let refreshing: Promise<CoEditorStatus | null> | null = null;

function refresh(): Promise<CoEditorStatus | null> {
  refreshing ??= readCoEditorStatus()
    .then((value) => {
      // Keep the last good answer when Gov Hub is down, rather than blanking the numbers.
      if (value || !last?.value) last = { at: Date.now(), value };
      return value ?? last?.value ?? null;
    })
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

/**
 * Live co-editor seats and open proposals, cached in memory. Gov Hub readiness plus one read per DP can take seconds,
 * so after the first read a page gets the last answer at once and a stale one is refreshed in the background.
 */
export async function coEditorStatus(): Promise<CoEditorStatus | null> {
  if (last && Date.now() - last.at < FRESH_MS) return last.value;
  if (last?.value) {
    void refresh().catch(() => null);
    return last.value;
  }
  return refresh();
}

/** Live co-editor seats (Gov Hub readiness) and open proposals (Gov Hub pending + unfiled book posts). */
async function readCoEditorStatus(): Promise<CoEditorStatus | null> {
  const board = await fetchReadinessBoard();
  if (!board.dps.length) return null;
  const rows = board.dps.map((dp) => ({
    dp: dp.dp,
    seats: Math.min(SEATS_PER_DP, coEditorCountFromDetail(dp.checks.co_editors?.detail) ?? 0),
  }));
  const open = await openProposalCountsByDp(board.dps).catch(() => new Map<string, number>());
  return {
    seatsFilled: rows.reduce((sum, r) => sum + r.seats, 0),
    seatsTotal: rows.length * SEATS_PER_DP,
    needsCoEditor: rows
      .filter((r) => r.seats < SEATS_PER_DP)
      .sort((a, b) => Number(a.dp.slice(2)) - Number(b.dp.slice(2))),
    openProposals: open.size ? [...open.values()].reduce((a, b) => a + b, 0) : null,
    openByDp: open,
  };
}
