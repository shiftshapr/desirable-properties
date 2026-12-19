import Link from 'next/link';
import { LocalTime } from '@/components/time/LocalTime';
import { THIS_WEEK_TONE_CLASSES, timeLeft, type ThisWeekStatus } from '@/lib/this-week';

/** The weekly loop as five steps, the current one marked (home card and /this-week). */
export function ThisWeekSteps({ status }: { status: ThisWeekStatus }) {
  const tone = THIS_WEEK_TONE_CLASSES[status.tone];
  return (
    <ol className="flex flex-wrap gap-2" aria-label="This week's steps">
      {status.steps.map((step) => (
        <li
          key={step.key}
          aria-current={step.state === 'current' ? 'step' : undefined}
          className={`rounded-lg px-3 py-1.5 text-sm ${
            step.state === 'current'
              ? `${tone.button} font-semibold`
              : step.state === 'done'
                ? 'bg-slate-800 text-slate-300'
                : 'border border-slate-700 text-slate-400'
          }`}
        >
          {step.label}
          {step.state === 'done' ? ' ✓' : step.state === 'current' ? ' · now' : ''}
        </li>
      ))}
    </ol>
  );
}

/** Phase-aware "This week" card (src/lib/this-week.ts): what is happening and the one thing to do now. */
export default function ThisWeekCard({ status, now = new Date() }: { status: ThisWeekStatus; now?: Date }) {
  const tone = THIS_WEEK_TONE_CLASSES[status.tone];
  const untilLabel =
    status.until && status.tone === 'vote'
      ? 'Voting closes'
      : status.until && status.tone === 'meeting'
        ? 'Starts'
        : status.until && status.tone === 'screen'
          ? 'Vote opens'
          : null;
  return (
    <div className={`rounded-2xl border p-5 sm:p-7 md:flex md:items-center md:justify-between md:gap-10 ${tone.card}`}>
      <div className="min-w-0 flex-1">
        <p className={`text-xs font-semibold uppercase tracking-[0.18em] ${tone.eyebrow}`}>{status.eyebrow}</p>
        <h2 className="mt-2 text-2xl font-semibold text-white sm:text-3xl">{status.headline}</h2>
        <p className="mt-2 max-w-2xl text-base leading-relaxed text-slate-200">{status.detail}</p>
        <div className="mt-4">
          <ThisWeekSteps status={status} />
        </div>
      </div>
      <div className="mt-5 flex shrink-0 flex-col items-start gap-3 md:mt-0">
        {status.until && untilLabel ? (
          <p className="text-sm text-slate-200">
            {untilLabel} <LocalTime iso={status.until} style="long" fallback="" />
            <span className="block text-2xl font-semibold text-white">in {timeLeft(status.until, now)}</span>
          </p>
        ) : null}
        <Link
          href={status.ctaHref}
          className={`inline-flex rounded-lg px-5 py-3 text-sm font-semibold no-underline ${tone.button}`}
        >
          {status.ctaLabel} →
        </Link>
        <Link href="/text-alerts" className="text-sm text-slate-300 hover:text-white">
          Remind me before next Monday
        </Link>
      </div>
    </div>
  );
}
