/**
 * One run of Gov Hub's book edition workflow, as GET /api/v1/cadence/runs/dp-book-edition/<edition>/ answers it
 * (interface-gov-hub docs/CADENCE.md). Gov Hub works out every status; this site only shows them.
 */
export type RunStepStatus = 'done' | 'skipped' | 'failed' | 'overdue' | 'open' | 'upcoming' | 'unrecorded';
export type RunStageStatus = 'done' | 'open' | 'attention' | 'upcoming';

export type RunStep = {
  id: string;
  label: string;
  who: string;
  status: RunStepStatus;
  at: string | null;
  dueAt: string | null;
  detail: string | null;
  /** A person or a job records this step; the others Gov Hub reads from its own records. */
  canRecord: boolean;
  href: string | null;
  govHubHref: string | null;
  events: Array<{ status: string; at: string; detail: string | null; source: string }>;
};
export type RunStage = {
  id: string;
  number: number;
  label: string;
  who: string;
  shows: string;
  starts: string;
  ends: string;
  status: RunStageStatus;
  startedAt: string | null;
  endedAt: string | null;
  steps: RunStep[];
};
export type EditionRun = {
  workflow: { id: string; version: number; title: string };
  run: { id: string; label: string; startedAt: string | null; endedAt: string | null; published: boolean };
  now: string;
  dates: Array<{ id: string; label: string; at: string | null; /** Cannot be changed here. */ fixed: boolean }>;
  stages: RunStage[];
  summary: {
    done: number;
    total: number;
    attention: number;
    current: string[];
    next: Array<{ stage: string; step: string; label: string; who: string; dueAt: string | null; status: RunStepStatus; detail: string | null; href: string | null; govHubHref: string | null }>;
  };
  runs: Array<{ id: string; label: string; current: boolean }>;
};

/** Gov Hub's answer, or null when it is something else (an older Gov Hub without Cadence). */
export function readEditionRun(raw: unknown): EditionRun | null {
  const r = raw as EditionRun | null;
  return r && typeof r === 'object' && r.run?.id && Array.isArray(r.stages) && Array.isArray(r.runs) && r.summary ? r : null;
}

/** "1.2" or "current"; anything else is not a run. */
export function editionParam(raw: string): string | null {
  return raw === 'current' || /^\d{1,2}\.\d{1,3}$/.test(raw) ? raw : null;
}

/** The headline: the stage the edition is in, in words. */
export function whereItIs(run: EditionRun): string {
  if (run.summary.done === run.summary.total) return `${run.run.label} has been through all ${run.summary.total} stages`;
  const now = run.stages.filter((s) => run.summary.current.includes(s.id));
  if (!now.length) return `${run.summary.done} of ${run.summary.total} stages done`;
  const names = now.map((s) => `${s.number}. ${s.label}`);
  return `Now in ${names.length > 1 ? 'stages' : 'stage'} ${names.join(' and ')}`;
}
