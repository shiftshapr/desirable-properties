/**
 * Process settings of the DP listening series and how a passed ballot question changes them (owner, 7 Dec 2026: "connect
 * specific questions about the process to the place in the code that the setting is held (e.g., quorum) so that if
 * ever a quorum change comes in, and the vote passes it knows to change the quorum").
 *
 * - src/data/process-settings.json is the only store. Each setting keeps a dated history; a value applies to sessions
 *   and ballots that start at or after its `from` time, so a session or ballot already under way keeps the value it
 *   started with, and past pages never change.
 * - A ballot question that decides a setting carries `governs` (BallotQuestion): which setting, and the value each
 *   option sets (choice) or a pass sets (yes/no). The value is never read out of an option's wording.
 * - applyBallot() reads a published ballot's results and returns the history entries to add. Outcomes that decide
 *   nothing (tie, kept open for review, below quorum, no votes) change nothing. A value the code cannot run yet is
 *   reported as `needsBuild` and not applied.
 *
 * Pure (type imports only), so scripts/process-settings.test.mjs and scripts/apply-process-settings.mjs can drive it.
 */
import type { BallotDefinition, BallotResults, QuestionResult } from '@/lib/ballots/ballot-core';

export type ApprovalRule = { rule: 'plurality' } | { rule: 'two_tier'; passPercent: number; openPercent: number } | { rule: 'consent' };
/** `of` defaults to the voting body (the people the session emails go to); 'active_voting_body' has no code yet. */
export type QuorumRule = { kind: 'none' } | { kind: 'share'; share: number; of?: 'voting_body' | 'active_voting_body' } | { kind: 'votes'; votes: number };

export type SettingValues = {
  reviewWindowHours: number;
  votingPeriodHours: number;
  screeningHours: number;
  approvalRule: ApprovalRule;
  quorum: QuorumRule;
  councilSeats: number;
  phaseClock: PhaseClock;
};
/**
 * When the phase clock of a session starts. 'opening': at the moment the host opens the review. 'daily': at the
 * `time` in `timeZone` nearest the opening, so every close (review, screening, vote) lands on that hour and a late
 * start never moves the schedule (owner, 9 Dec 2026: "everything to be at the hour 8p"; 14 Dec: "we will not adjust").
 */
export type PhaseClock = { kind: 'opening' } | { kind: 'daily'; time: string; timeZone: string };
export type SettingId = keyof SettingValues;
export const SETTING_IDS: readonly SettingId[] = ['reviewWindowHours', 'votingPeriodHours', 'screeningHours', 'approvalRule', 'quorum', 'councilSeats', 'phaseClock'];

export type HistoryEntry<V = unknown> = {
  value: V;
  /** ISO time from which the value applies. */
  from: string;
  /** The ballot question that decided it; absent for a host rule. */
  ballot?: string;
  question?: string;
  source?: 'host' | 'ballot';
  note?: string;
};

export type SettingRecord<V = unknown> = { label: string; unit?: string; appliesTo?: 'govhub'; history: HistoryEntry<V>[] };
export type SettingsDoc = { $comment?: string; settings: { [K in SettingId]: SettingRecord<SettingValues[K]> } };

/** What a ballot question governs: the setting, and the value per option key (choice) or on pass / no pass (yes/no). */
export type Governs<K extends SettingId = SettingId> = {
  setting: K;
  options?: Record<string, SettingValues[K]>;
  ifPassed?: SettingValues[K];
  ifNotPassed?: SettingValues[K];
};

/** The value of a setting at a time: the latest history entry whose `from` is at or before `at`. */
export function valueAt<K extends SettingId>(doc: SettingsDoc, id: K, at: string | Date): SettingValues[K] {
  const t = new Date(at).getTime();
  const hist = [...doc.settings[id].history].sort((a, b) => Date.parse(a.from) - Date.parse(b.from));
  let hit = hist[0];
  for (const h of hist) if (Date.parse(h.from) <= t) hit = h;
  return hit.value as SettingValues[K];
}

/** The value now (the latest entry). */
export function currentValue<K extends SettingId>(doc: SettingsDoc, id: K): SettingValues[K] {
  const hist = doc.settings[id].history;
  return hist.reduce((a, b) => (Date.parse(b.from) >= Date.parse(a.from) ? b : a)).value as SettingValues[K];
}

/** Votes needed for a quorum under a rule, for a voting body of `votingBody` people; null when there is no quorum. */
export function quorumVotes(rule: QuorumRule, votingBody: number): number | null {
  if (rule.kind === 'none') return null;
  if (rule.kind === 'votes') return rule.votes;
  return Math.ceil(votingBody * rule.share);
}

/** Whether the code can run this value today. A value that fails here is reported as needsBuild, never applied. */
export function canApply<K extends SettingId>(id: K, value: SettingValues[K]): boolean {
  const v = value as unknown;
  const posInt = (x: unknown) => typeof x === 'number' && Number.isInteger(x) && x > 0;
  switch (id) {
    case 'reviewWindowHours':
    case 'votingPeriodHours':
    case 'screeningHours':
    case 'councilSeats':
      return posInt(v);
    case 'approvalRule': {
      const r = v as ApprovalRule;
      if (r?.rule === 'plurality') return true;
      if (r?.rule === 'two_tier') return r.passPercent > 0 && r.passPercent <= 100 && r.openPercent > 0 && r.openPercent <= r.passPercent;
      return false; // consent: no code yet
    }
    case 'quorum': {
      const q = v as QuorumRule;
      if (q?.kind === 'none') return true;
      if (q?.kind === 'share') return q.share > 0 && q.share <= 1 && (q.of ?? 'voting_body') === 'voting_body';
      if (q?.kind === 'votes') return posInt(q.votes);
      return false;
    }
    case 'phaseClock': {
      const c = v as PhaseClock;
      if (c?.kind === 'opening') return true;
      if (c?.kind !== 'daily' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(c.time)) return false;
      try { new Intl.DateTimeFormat('en-US', { timeZone: c.timeZone }); return true; } catch { return false; }
    }
    default:
      return false;
  }
}

/** The value a published question's outcome sets, or null when the outcome decides nothing for its setting. */
export function decidedValue(q: QuestionResult, governs: Governs): unknown | null {
  const o = q.outcome;
  if (o.result === 'winner') return governs.options && o.option in governs.options ? governs.options[o.option] : null;
  if (o.result === 'passed') return governs.ifPassed ?? null;
  if (o.result === 'not_passed') return governs.ifNotPassed ?? null;
  // tie, open_for_review, below_quorum, no_votes, approval: nothing decided for a single setting.
  return null;
}

export type SettingChange = {
  setting: SettingId;
  label: string;
  before: unknown;
  after: unknown;
  ballot: string;
  question: string;
  questionText: string;
  /** The winning answer cannot run yet: not applied; someone has to build it first. */
  needsBuild?: boolean;
  /** Same as the value already in force: recorded in history, nothing changes. */
  unchanged?: boolean;
};

export type ApplyResult = { doc: SettingsDoc; changes: SettingChange[] };

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/**
 * Apply one published ballot: for each question with `governs` whose outcome decides a value, add a history entry
 * `from` = `at` (the publish time). Idempotent: a question already in a setting's history is skipped. Returns a new
 * doc; the input is not changed.
 */
export function applyBallot(doc: SettingsDoc, def: Pick<BallotDefinition, 'slug' | 'questions'>, results: BallotResults, at: string): ApplyResult {
  const next: SettingsDoc = JSON.parse(JSON.stringify(doc));
  const changes: SettingChange[] = [];
  const byKey = new Map(results.questions.map((q) => [q.key, q]));
  for (const q of def.questions) {
    const governs = q.governs as Governs | undefined;
    if (!governs) continue;
    const rec = next.settings[governs.setting] as SettingRecord;
    if (!rec) throw new Error(`${def.slug} ${q.key}: unknown setting "${governs.setting}"`);
    if (rec.history.some((h) => h.ballot === def.slug && h.question === q.key)) continue;
    const r = byKey.get(q.key);
    if (!r) continue;
    const value = decidedValue(r, governs);
    if (value == null) continue;
    const before = valueAt(next, governs.setting, at);
    const base = { setting: governs.setting, label: rec.label, before, after: value, ballot: def.slug, question: q.key, questionText: q.question };
    if (!canApply(governs.setting, value as never)) {
      changes.push({ ...base, needsBuild: true });
      continue;
    }
    rec.history.push({ value, from: at, ballot: def.slug, question: q.key, source: 'ballot' });
    changes.push(same(before, value) ? { ...base, unchanged: true } : base);
  }
  return { doc: next, changes };
}

/** Plain-English value, for emails, the ballot's "If chosen" line and /rules. */
export function describeValue(id: SettingId, value: unknown, unit?: string): string {
  if (id === 'approvalRule') {
    const r = value as ApprovalRule;
    if (r.rule === 'plurality') return 'more Yes than No passes';
    if (r.rule === 'consent') return 'consent (passes unless a reasoned objection stands)';
    return r.openPercent === r.passPercent
      ? `${r.passPercent}% Yes or more passes`
      : `${r.passPercent}% Yes or more passes, ${r.openPercent}% to under ${r.passPercent}% stays open for review`;
  }
  if (id === 'quorum') {
    const q = value as QuorumRule;
    if (q.kind === 'none') return 'no quorum';
    if (q.kind === 'votes') return `at least ${q.votes} votes`;
    return `${Math.round(q.share * 100)}% of the ${q.of === 'active_voting_body' ? 'active ' : ''}voting body`;
  }
  if (id === 'councilSeats') return `${value} seats`;
  if (id === 'phaseClock') {
    const c = value as PhaseClock;
    if (c.kind === 'opening') return 'counted from the moment the review opens';
    const [h, m] = c.time.split(':').map(Number);
    const t = `${h % 12 || 12}${m ? `:${String(m).padStart(2, '0')}` : ''} ${h < 12 ? 'AM' : 'PM'}`;
    return `every phase opens and closes at ${t}${c.timeZone === 'America/Los_Angeles' ? ' Pacific' : ` (${c.timeZone})`}`;
  }
  return unit ? `${value} ${unit}` : String(value);
}

/** Problems with a doc or with ballot links (unknown setting, option key missing, unrunnable value). Empty = fine. */
export function checkGoverns(doc: SettingsDoc, defs: readonly Pick<BallotDefinition, 'slug' | 'questions'>[]): string[] {
  const out: string[] = [];
  for (const id of SETTING_IDS) if (!doc.settings[id]?.history?.length) out.push(`setting ${id} has no history`);
  for (const def of defs)
    for (const q of def.questions) {
      const g = q.governs as Governs | undefined;
      if (!g) continue;
      const where = `${def.slug} ${q.key}`;
      if (!SETTING_IDS.includes(g.setting)) {
        out.push(`${where}: unknown setting "${g.setting}"`);
        continue;
      }
      if (q.kind === 'choice') {
        if (!g.options) out.push(`${where}: a choice question needs governs.options`);
        else for (const k of Object.keys(g.options)) if (!q.options.some((o) => o.key === k)) out.push(`${where}: governs.options has "${k}", not an option key`);
      } else if (q.kind === 'yes_no') {
        if (g.ifPassed === undefined && g.ifNotPassed === undefined) out.push(`${where}: a yes/no question needs governs.ifPassed or ifNotPassed`);
      } else out.push(`${where}: an approval question cannot govern one setting`);
    }
  return out;
}

/** Words in a question that suggest it is about a process setting; a draft question with them needs `governs`. */
export const SETTING_WORDS: Record<SettingId, RegExp> = {
  reviewWindowHours: /\b(correction|review) (window|period)\b/i,
  votingPeriodHours: /\bvoting (period|window)\b/i,
  screeningHours: /\bscreening (window|period)\b/i,
  approvalRule: /\b(approval rule|threshold|supermajority|majority)\b/i,
  quorum: /\bquorum\b/i,
  councilSeats: /\b(how many (members|seats)|council size|seats)\b/i,
  phaseClock: /\b(phase (times?|clock)|on the hour|time of day)\b/i,
};

/** Questions that look like they decide a setting but have no `governs`: the draft must link them or say why not. */
export function unlinkedSettingQuestions(def: Pick<BallotDefinition, 'slug' | 'questions'>): { key: string; setting: SettingId }[] {
  const out: { key: string; setting: SettingId }[] = [];
  for (const q of def.questions) {
    if (q.governs || q.governsNone) continue;
    for (const id of SETTING_IDS) if (SETTING_WORDS[id].test(q.question)) out.push({ key: q.key, setting: id });
  }
  return out;
}

/**
 * The line a ballot shows under a question that governs a setting: what passing it changes, and which answers need
 * new code before they can take effect. Null for a question that governs nothing.
 */
export function governsText(
  q: Pick<BallotDefinition['questions'][number], 'kind' | 'options' | 'governs'>,
  doc: SettingsDoc,
): string | null {
  const g = q.governs as Governs | undefined;
  if (!g || !doc.settings[g.setting]) return null;
  const rec = doc.settings[g.setting];
  const name = rec.label.toLowerCase();
  if (q.kind === 'yes_no') {
    const parts: string[] = [];
    if (g.ifPassed !== undefined) parts.push(`if it passes, the ${name} becomes ${describeValue(g.setting, g.ifPassed, rec.unit)}`);
    if (g.ifNotPassed !== undefined) parts.push(`if it does not pass, it becomes ${describeValue(g.setting, g.ifNotPassed, rec.unit)}`);
    return `Process setting: ${parts.join('; ')}, from the next session, with no hand edit.`;
  }
  const unrunnable = Object.entries(g.options ?? {})
    .filter(([, v]) => !canApply(g.setting, v as never))
    .map(([k]) => q.options.find((o) => o.key === k)?.label ?? k);
  const tail = unrunnable.length
    ? ` If ${unrunnable.map((l) => `“${l}”`).join(' or ')} wins, it needs building first and takes effect once built.`
    : '';
  return `Process setting: the winning answer becomes the series’ ${name} from the next session, with no hand edit.${tail}`;
}
