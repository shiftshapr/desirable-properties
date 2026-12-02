import type { Metadata } from 'next';
import Link from 'next/link';
import { Inline } from '@/components/sessions/DraftText';
import { SESSION_RECORDS } from '@/data/sessions/records';
import { resolvedSessions } from '@/data/sessions/registry';
import snapshot16 from '@/data/sessions/2026-11-16-results.json';
import snapshot23 from '@/data/sessions/2026-11-23-results.json';
import { handleBallotGet, outcomeText, quorumText, type BallotResults, type BallotStatus, type HeldBackQuestion } from '@/lib/ballots/ballot-core';
import { activeBallotDeps } from '@/lib/ballots/ballot-store.server';
import {
  historyEntry,
  historyTotals,
  optionPercent,
  outcomeTone,
  sortHistory,
  type HistoryEntry,
  type OutcomeTone,
} from '@/lib/ballots/ballot-history-core';
import type { MetaGovTurn } from '@/lib/meta-governance-2026-11-16-event';
import { pacificLong } from '@/lib/sessions/session-phases';
import { primeSessionState } from '@/lib/sessions/session-state-store.server';
import { SITE_NAME } from '@/lib/site-metadata';

/**
 * /ballots: every session ballot to date, with vote totals, outcomes, the council's screening judgements (questions
 * held back, with the objections) and the decisions taken in the room. See ballot-history-core.ts.
 */
export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: `Ballots and results | ${SITE_NAME}`,
  description: 'Every Desirable Properties session ballot to date: vote totals, outcomes, questions held back by the council, and decisions taken in the meeting.',
};

/** Published results checked into the repo, shown only when the live vote store cannot be read. */
type Snapshot = { source: { publishedAt?: string }; results: unknown };
const SNAPSHOTS: Record<string, Snapshot> = {
  [(snapshot16 as Snapshot & { results: { slug: string } }).results.slug]: snapshot16 as Snapshot,
  [(snapshot23 as Snapshot & { results: { slug: string } }).results.slug]: snapshot23 as Snapshot,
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

const TONE: Record<OutcomeTone, { pill: string; bar: string }> = {
  passed: { pill: 'border-emerald-600/80 text-emerald-200', bar: 'bg-emerald-400/70' },
  not_passed: { pill: 'border-rose-600/80 text-rose-200', bar: 'bg-rose-400/70' },
  open: { pill: 'border-amber-600/80 text-amber-200', bar: 'bg-amber-400/70' },
  neutral: { pill: 'border-slate-600 text-slate-300', bar: 'bg-slate-500' },
};

function statusLine(e: HistoryEntry): { label: string; text: string; tone: string } {
  switch (e.status) {
    case 'published':
      return {
        label: 'Results published',
        text: e.publishedAt ? `Published ${pacificLong(e.publishedAt)}.` : 'Results published.',
        tone: 'border-emerald-700 bg-emerald-950/40 text-emerald-200',
      };
    case 'open':
      return { label: 'Voting open', text: `Voting closes ${pacificLong(e.closesAt)}. Totals appear here once results are published.`, tone: 'border-cyan-600 bg-cyan-950/40 text-cyan-200' };
    case 'not_open':
      return { label: 'Not open yet', text: `Voting opens ${pacificLong(e.opensAt)}.`, tone: 'border-slate-600 bg-slate-900 text-slate-300' };
    default:
      return {
        label: 'Voting closed',
        text: e.unavailable
          ? 'Results could not be read right now. Try again shortly.'
          : `Voting closed ${pacificLong(e.closesAt)}. Results are not published yet.`,
        tone: 'border-amber-700 bg-amber-950/40 text-amber-200',
      };
  }
}

function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="rounded-xl border border-slate-700 p-4">
      <dt className="text-sm text-slate-400">{label}</dt>
      <dd className="mt-1 text-3xl font-bold text-white tabular-nums">{value}</dd>
    </div>
  );
}

function BallotSection({ e }: { e: HistoryEntry }) {
  const status = statusLine(e);
  const turns = ((SESSION_RECORDS[e.slug]?.transcript as unknown as { turns?: MetaGovTurn[] })?.turns ?? []) as MetaGovTurn[];
  const quorum = e.results ? quorumText(e.results) : null;
  return (
    <section id={e.slug} className="scroll-mt-24 rounded-2xl border border-slate-800 bg-slate-900/40 p-5 sm:p-6">
      <p className="text-sm text-slate-400">{new Date(`${e.date}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })}</p>
      <h2 className="mt-1 text-2xl font-semibold text-white">
        <Link href={e.pagePath} className="underline decoration-cyan-700 underline-offset-4 hover:decoration-cyan-400">{e.meetingTitle}</Link>
      </h2>
      <p className="mt-1 text-sm text-slate-400">{e.title}</p>
      <div className={`mt-4 rounded-lg border px-4 py-3 text-sm ${status.tone}`}>
        <span className="font-semibold">{status.label}.</span> {status.text}
        {e.results ? <> {e.results.voters} {e.results.voters === 1 ? 'person' : 'people'} voted.</> : null}
        {e.source === 'snapshot' ? <> Shown from the published record, as the live vote store could not be read.</> : null}
      </div>
      {quorum ? <p className={`mt-2 text-sm ${e.results?.quorum?.met ? 'text-slate-300' : 'text-amber-200'}`}>{quorum}</p> : null}

      {e.results ? (
        <ol className="mt-5 space-y-5">
          {e.results.questions.map((q) => {
            const tone = TONE[outcomeTone(q)];
            const leading = Math.max(...q.options.filter((o) => o.key !== 'abstain').map((o) => o.votes), 0);
            return (
              <li key={q.key}>
                <p className="text-base text-slate-100">
                  <span className="text-slate-400">{q.n}. </span>
                  {q.question}
                </p>
                <p className={`mt-1.5 inline-block rounded border px-2 py-0.5 text-xs ${tone.pill}`}>{outcomeText(q)}</p>
                <table className="mt-2 w-full max-w-2xl text-sm">
                  <caption className="sr-only">Votes on question {q.n}</caption>
                  <tbody>
                    {q.options.map((o) => {
                      const pct = optionPercent(o.votes, q.ballots);
                      const lead = o.key !== 'abstain' && o.votes > 0 && o.votes === leading;
                      return (
                        <tr key={o.key} className="align-middle">
                          <th scope="row" className={`w-1/2 py-1 pr-3 text-left font-normal ${lead ? 'text-white' : 'text-slate-300'}`}>{o.label}</th>
                          <td className="w-1/3 py-1 pr-3">
                            <div className="h-2 rounded bg-slate-800" aria-hidden="true">
                              <div className={`h-2 rounded ${o.key === 'abstain' ? 'bg-slate-500' : lead ? tone.bar : 'bg-slate-400/60'}`} style={{ width: `${pct}%` }} />
                            </div>
                          </td>
                          <td className="whitespace-nowrap py-1 text-right tabular-nums text-slate-300">
                            {o.votes} <span className="text-slate-500">({pct}%)</span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </li>
            );
          })}
        </ol>
      ) : null}

      {e.heldBack.length ? (
        <div className="mt-6">
          <h3 className="border-b border-slate-700 pb-1.5 text-lg font-semibold text-white">Held back by the council</h3>
          <p className="mt-2 text-sm text-slate-400">These questions had a standing objection when council screening closed, so they did not go to the vote.</p>
          <ul className="mt-3 space-y-3">
            {e.heldBack.map((h) => (
              <li key={h.key} className="text-base">
                <p className="text-slate-100"><span className="text-slate-400">{h.n}. </span>{h.question}</p>
                {h.objections.length ? (
                  <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-slate-300">
                    {h.objections.map((o) => (
                      <li key={`${o.name}-${o.createdAt}`}><span className="text-slate-200">{o.name}:</span> {o.reason}</li>
                    ))}
                  </ul>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {e.decided.length ? (
        <details className="mt-6 group">
          <summary className="cursor-pointer text-lg font-semibold text-white">Decided in the meeting ({e.decided.length})</summary>
          <p className="mt-2 text-sm text-slate-400">Agreed in the room, not by ballot. Participants can correct this record on the session page.</p>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-base leading-relaxed text-slate-200">
            {e.decided.map((item) => (
              <li key={item.slice(0, 40)}><Inline text={item} turns={turns} base={e.pagePath} /></li>
            ))}
          </ul>
        </details>
      ) : null}

      <p className="mt-5 text-sm">
        <Link href={`${e.pagePath}#vote`} className="text-cyan-300 underline hover:text-cyan-200">Full ballot and context on the session page →</Link>
      </p>
    </section>
  );
}

export default async function BallotsPage() {
  const entries = await loadHistory();
  const t = historyTotals(entries);
  return (
    <main className="mx-auto max-w-4xl px-4 py-12 text-slate-300 sm:px-6">
      <p className="text-sm font-medium uppercase tracking-widest text-cyan-400">Community decisions</p>
      <h1 className="mt-3 text-4xl font-bold text-white sm:text-5xl">Ballots and results</h1>
      <p className="mt-5 max-w-3xl text-lg">
        Every ballot from the weekly sessions, newest first: how many people voted, the count for every option, what passed,
        the questions the council held back, and what the meeting decided in the room. Totals appear once a ballot&apos;s
        results are published; nobody&apos;s individual choices are ever shown.
      </p>
      <dl className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Stat label="Ballots" value={t.ballots} />
        <Stat label="Votes cast (all ballots)" value={t.ballotsCast} />
        <Stat label="Questions decided" value={t.questionsDecided} />
        <Stat label="Passed or chosen" value={t.passed} />
      </dl>
      <p className="mt-3 text-sm text-slate-400">
        {t.notPassed} not passed · {t.unresolved} tied, kept open or carried on · {t.heldBack} held back by the council · {t.decidedInRoom} decided in the room.
      </p>
      {entries.length > 1 ? (
        <nav aria-label="Ballots" className="mt-6 flex flex-wrap gap-2">
          {entries.map((e) => (
            <a key={e.slug} href={`#${e.slug}`} className="rounded-lg border border-slate-700 px-3 py-1.5 text-sm text-cyan-200 hover:bg-slate-800">
              {new Date(`${e.date}T12:00:00Z`).toLocaleDateString('en-US', { day: 'numeric', month: 'short', timeZone: 'UTC' })}
            </a>
          ))}
        </nav>
      ) : null}
      <div className="mt-8 space-y-8">
        {entries.length ? entries.map((e) => <BallotSection key={e.slug} e={e} />) : <p>No ballots yet.</p>}
      </div>
    </main>
  );
}
