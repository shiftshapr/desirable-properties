/**
 * Expected vs actual for one run (a "cycle") of a declarative workflow such as src/data/workflows/dp-weekly-cycle.json.
 *
 * The definition says, for each step, who runs it, when it is due (an anchor of the cycle plus an offset) and how we
 * know it happened: a fact the site reads itself (`site`) and/or run events a job posts (`report`). This module is
 * pure: give it the definition, the cycle's anchors, the site facts, the reported events and `now`, and it returns one
 * row per step with a status. Nothing here knows about DP in particular, so another group's workflow can reuse it.
 *
 * Statuses, loudest first:
 *  - failed:     a job reported a failure and nothing has succeeded since.
 *  - missed:     past due and no evidence it happened.
 *  - blind:      past due, and the step has no way to report yet (nobody can see whether it ran).
 *  - manual:     done, but by a person instead of the job (not automated yet).
 *  - late:       done, but after its due time.
 *  - done:       done on time.
 *  - due:        not done, due within the next 24 hours.
 *  - waiting:    not done, due later; or its anchor is not known yet.
 */

export type Runner = 'box1' | 'box2' | 'laptop' | 'person' | 'site';

export type DueSpec = {
  anchor: string;
  /** Minutes after the anchor (negative: before). Applied after nextWeekday/atTime. */
  plusMinutes?: number;
  /** The first such weekday (0 = Sunday) at `atTime` in the workflow's time zone, at or after the anchor. */
  nextWeekday?: number;
  atTime?: string;
};

export type WorkflowStep = {
  id: string;
  phase: string;
  label: string;
  runner: Runner;
  job: string;
  due: DueSpec;
  evidence: { site?: string; report?: boolean };
};

export type WorkflowDefinition = {
  id: string;
  title: string;
  timeZone: string;
  anchors: Record<string, string>;
  phases: Array<{ id: string; label: string }>;
  steps: WorkflowStep[];
};

/** manual: the step's result exists but a person produced it, not the job (it still needs fixing). */
export type WorkflowEventStatus = 'ok' | 'manual' | 'fail' | 'skip' | 'start';

export type WorkflowEvent = {
  workflow: string;
  cycle: string;
  step: string;
  status: WorkflowEventStatus;
  /** When it happened (the job's own time). */
  at: string;
  detail: string | null;
  source: string;
};

/** A site fact: true with the time it became true (when known), false, or null when the site could not read it. */
export type SiteFact = { done: boolean; at?: string | null; detail?: string | null } | null;

export type StepStatus = 'failed' | 'missed' | 'blind' | 'manual' | 'late' | 'done' | 'due' | 'waiting';

export type StepRow = {
  id: string;
  phase: string;
  label: string;
  runner: Runner;
  job: string;
  dueAt: string | null;
  status: StepStatus;
  doneAt: string | null;
  /** What we know, in one line. */
  detail: string | null;
  /** Where the evidence came from. */
  evidence: Array<'site' | 'report'>;
  events: WorkflowEvent[];
};

const MIN = 60_000;
const DAY = 24 * 60 * MIN;

function zoned(ms: number, timeZone: string) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', weekday: 'short',
  }).formatToParts(new Date(ms));
  const v = (t: string) => parts.find((x) => x.type === t)?.value ?? '';
  const n = (t: string) => Number(v(t));
  const wd = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(v('weekday'));
  return { y: n('year'), mo: n('month'), d: n('day'), h: n('hour'), mi: n('minute'), wd };
}

/** The instant of a wall-clock time on a calendar day in a time zone (handles daylight saving). */
export function atZoned(y: number, mo: number, d: number, h: number, mi: number, timeZone: string): number {
  let guess = Date.UTC(y, mo - 1, d, h, mi);
  for (let i = 0; i < 3; i++) {
    const z = zoned(guess, timeZone);
    const diff = Date.UTC(z.y, z.mo - 1, z.d, z.h, z.mi) - Date.UTC(y, mo - 1, d, h, mi);
    if (!diff) break;
    guess -= diff;
  }
  return guess;
}

/** The due time of a step, or null while its anchor is unknown. */
export function dueTime(spec: DueSpec, anchors: Record<string, string | null | undefined>, timeZone: string): string | null {
  const a = anchors[spec.anchor];
  if (!a) return null;
  let ms = Date.parse(a);
  if (Number.isNaN(ms)) return null;
  if (spec.nextWeekday != null) {
    const [hh, mm] = (spec.atTime ?? '00:00').split(':').map(Number);
    const z = zoned(ms, timeZone);
    for (let i = 0; i <= 7; i++) {
      const day = new Date(Date.UTC(z.y, z.mo - 1, z.d + i));
      const at = atZoned(day.getUTCFullYear(), day.getUTCMonth() + 1, day.getUTCDate(), hh, mm, timeZone);
      if (at >= ms && zoned(at, timeZone).wd === spec.nextWeekday) {
        ms = at;
        break;
      }
    }
  }
  return new Date(ms + (spec.plusMinutes ?? 0) * MIN).toISOString();
}

/** Evaluates every step of one cycle. */
export function evaluateCycle(input: {
  definition: WorkflowDefinition;
  cycle: string;
  anchors: Record<string, string | null | undefined>;
  facts: Record<string, SiteFact>;
  events: readonly WorkflowEvent[];
  /** Steps that a reporter watches (from its latest coverage event), so silence from them means "did not run". */
  covered?: ReadonlySet<string>;
  now: Date;
}): StepRow[] {
  const { definition, cycle, anchors, facts, now } = input;
  const nowMs = now.getTime();
  const mine = input.events
    .filter((e) => e.workflow === definition.id && e.cycle === cycle)
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at));

  return definition.steps.map((step) => {
    const dueAt = dueTime(step.due, anchors, definition.timeZone);
    const events = mine.filter((e) => e.step === step.id);
    const fact = step.evidence.site ? facts[step.evidence.site] ?? null : null;
    const lastOk = [...events].reverse().find((e) => e.status === 'ok' || e.status === 'skip' || e.status === 'manual');
    const lastFail = [...events].reverse().find((e) => e.status === 'fail');
    const evidence: Array<'site' | 'report'> = [];

    let doneAt: string | null = null;
    let detail: string | null = null;
    if (fact?.done) {
      evidence.push('site');
      doneAt = fact.at ?? null;
      detail = fact.detail ?? null;
    }
    if (lastOk) {
      evidence.push('report');
      if (!doneAt || Date.parse(lastOk.at) < Date.parse(doneAt)) doneAt = lastOk.at;
      detail = detail ?? lastOk.detail;
    }
    const done = evidence.length > 0;
    const failedSince = lastFail && (!lastOk || Date.parse(lastFail.at) > Date.parse(lastOk.at)) && !fact?.done;

    let status: StepStatus;
    if (failedSince) {
      status = 'failed';
      detail = lastFail!.detail;
    } else if (done) {
      status = lastOk?.status === 'manual' ? 'manual' : dueAt && doneAt && Date.parse(doneAt) > Date.parse(dueAt) ? 'late' : 'done';
    } else if (!dueAt) {
      status = 'waiting';
      detail = detail ?? `Waits for: ${definition.anchors[step.due.anchor] ?? step.due.anchor}`;
    } else if (Date.parse(dueAt) <= nowMs) {
      const visible = Boolean(step.evidence.site && fact !== null) || Boolean(step.evidence.report && input.covered?.has(step.id));
      status = visible ? 'missed' : 'blind';
      if (!visible) {
        detail = step.evidence.site && fact === null
          ? 'The site could not read this, and no job reports it.'
          : 'Nothing reports this step yet: it may have run, but nobody can see it.';
      }
    } else {
      status = Date.parse(dueAt) - nowMs <= DAY ? 'due' : 'waiting';
    }
    return { id: step.id, phase: step.phase, label: step.label, runner: step.runner, job: step.job, dueAt, status, doneAt, detail, evidence, events };
  });
}

/** One-line summary for the cycle's header. */
export function cycleSummary(rows: readonly StepRow[]) {
  const count = (s: StepStatus) => rows.filter((r) => r.status === s).length;
  const next = rows
    .filter((r) => (r.status === 'due' || r.status === 'waiting') && r.dueAt)
    .sort((a, b) => Date.parse(a.dueAt!) - Date.parse(b.dueAt!))[0];
  return {
    failed: count('failed'),
    missed: count('missed'),
    blind: count('blind'),
    manual: count('manual'),
    late: count('late'),
    done: count('done'),
    open: count('due') + count('waiting'),
    next: next ? { id: next.id, label: next.label, dueAt: next.dueAt } : null,
  };
}

/**
 * A reporter posts one event with this step id and `detail` = the step ids it watches, comma-separated. Without it,
 * a past-due step with no events shows as "blind" rather than "missed": we cannot tell silence from not running.
 */
/**
 * Cycle dates for the date picker: the known session dates, plus every week after the last one up to `today`
 * (Pacific, YYYY-MM-DD) + `aheadDays`, so a new week shows up on its own even before its session is in the
 * site's registry (Daveed, 21 Dec 2026: 12-21 was missing from the 12-14 page).
 */
export function cycleDateList(known: readonly string[], today: string, aheadDays = 7): string[] {
  const dates = new Set(known);
  const sorted = [...dates].sort();
  const last = sorted[sorted.length - 1];
  if (last) {
    const limit = Date.parse(`${today}T12:00:00Z`) + aheadDays * 86_400_000;
    for (let t = Date.parse(`${last}T12:00:00Z`) + 7 * 86_400_000; t <= limit; t += 7 * 86_400_000) {
      dates.add(new Date(t).toISOString().slice(0, 10));
    }
  }
  return [...dates].sort();
}

export const COVERAGE_STEP = '_coverage';

/** The steps covered by the latest coverage event of each source, for one cycle. */
export function coveredSteps(events: readonly WorkflowEvent[]): Set<string> {
  const latest = new Map<string, WorkflowEvent>();
  for (const e of events) {
    if (e.step !== COVERAGE_STEP) continue;
    const prev = latest.get(e.source);
    if (!prev || Date.parse(e.at) > Date.parse(prev.at)) latest.set(e.source, e);
  }
  return new Set([...latest.values()].flatMap((e) => (e.detail ?? '').split(',').map((x) => x.trim()).filter(Boolean)));
}

/** Checks a run event posted by a job. */
export function checkWorkflowEvent(body: unknown, definition: WorkflowDefinition): { event?: Omit<WorkflowEvent, 'source'>; problems: string[] } {
  const b = (body ?? {}) as Record<string, unknown>;
  const problems: string[] = [];
  const str = (k: string) => (typeof b[k] === 'string' ? (b[k] as string).trim() : '');
  const workflow = str('workflow') || definition.id;
  if (workflow !== definition.id) problems.push(`Unknown workflow ${workflow}.`);
  const cycle = str('cycle');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(cycle)) problems.push('cycle must be the meeting date, yyyy-mm-dd.');
  const step = str('step');
  if (step !== COVERAGE_STEP && !definition.steps.some((s) => s.id === step)) problems.push(`Unknown step ${step || '(none)'}.`);
  const status = str('status') as WorkflowEventStatus;
  if (!['ok', 'manual', 'fail', 'skip', 'start'].includes(status)) problems.push('status must be ok, manual, fail, skip or start.');
  const at = str('at') || new Date().toISOString();
  if (Number.isNaN(Date.parse(at))) problems.push('at is not a time.');
  const detail = str('detail').slice(0, 1000) || null;
  if (problems.length) return { problems };
  return { event: { workflow, cycle, step, status, at: new Date(at).toISOString(), detail }, problems };
}
