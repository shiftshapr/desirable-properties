/**
 * The session plan: the subject of each upcoming community session, and ideas not yet given a date (owner, 7 Dec
 * 2026: "we keep a list of topics and dates somewhere"). Stored in dp_session_plan, edited at /admin → Events →
 * Session plan, seeded once from src/data/session-plan.json. Box2's pre-close job reads /api/session-plan and emails
 * the owner only when the next session has no confirmed subject.
 */
export const SESSION_PLAN_STATUSES = ['idea', 'proposed', 'confirmed'] as const;
export type SessionPlanStatus = (typeof SESSION_PLAN_STATUSES)[number];

export type SessionPlanRow = {
  id: string;
  /** Meeting date, yyyy-mm-dd (Pacific); null for an idea with no date yet. */
  date: string | null;
  subject: string;
  status: SessionPlanStatus;
  /** How it was set: email, chat, admin, code. */
  source: string;
  notes: string | null;
  updatedBy: string;
  updatedAt: string;
};

export type SessionPlanInput = Partial<Pick<SessionPlanRow, 'id' | 'date' | 'notes'>> & Pick<SessionPlanRow, 'subject' | 'status' | 'source'>;

export function checkPlanInput(raw: unknown): { ok: true; value: SessionPlanInput } | { ok: false; message: string } {
  const b = (raw ?? {}) as Record<string, unknown>;
  const subject = typeof b.subject === 'string' ? b.subject.trim() : '';
  if (!subject) return { ok: false, message: 'A subject is required.' };
  if (subject.length > 300) return { ok: false, message: 'Keep the subject under 300 characters.' };
  const date = typeof b.date === 'string' && b.date.trim() ? b.date.trim() : null;
  if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) return { ok: false, message: 'Date must be yyyy-mm-dd.' };
  const status = (typeof b.status === 'string' ? b.status : date ? 'proposed' : 'idea') as SessionPlanStatus;
  if (!SESSION_PLAN_STATUSES.includes(status)) return { ok: false, message: 'Status must be idea, proposed or confirmed.' };
  if (status !== 'idea' && !date) return { ok: false, message: 'A proposed or confirmed subject needs a date.' };
  const source = typeof b.source === 'string' && b.source.trim() ? b.source.trim().slice(0, 120) : 'admin';
  const notes = typeof b.notes === 'string' && b.notes.trim() ? b.notes.trim().slice(0, 2000) : null;
  const id = typeof b.id === 'string' && b.id ? b.id : undefined;
  return { ok: true, value: { id, date, subject, status, source, notes } };
}

/** Dated rows by date, then ideas. */
export function sortPlan(rows: readonly SessionPlanRow[]): SessionPlanRow[] {
  return [...rows].sort((a, b) => (a.date ?? '9999') .localeCompare(b.date ?? '9999') || a.subject.localeCompare(b.subject));
}

/** The first session on or after `today` (yyyy-mm-dd) and whether its subject is confirmed. */
export function nextSessionSubject(rows: readonly SessionPlanRow[], sessionDates: readonly string[], today: string) {
  const date = [...sessionDates].sort().find((d) => d >= today) ?? null;
  if (!date) return { date: null, row: null, confirmed: false };
  const row = rows.find((r) => r.date === date) ?? null;
  return { date, row, confirmed: row?.status === 'confirmed' };
}

/**
 * Dated seed rows whose date the table does not have yet. The JSON is edited by PR after the table was first seeded,
 * so new dates must still reach the live table; a date already in the table (perhaps edited at /admin) is never touched.
 */
export function missingSeedRows(seed: SessionPlanInput[], existingDates: Iterable<string | null>): SessionPlanInput[] {
  const have = new Set([...existingDates].filter(Boolean));
  return seed.filter((r) => r.date && !have.has(r.date));
}

/** Seed rows from src/data/session-plan.json. */
export function seedRows(json: { sessions?: { date: string; subject: string; status: string; source: string; notes?: string }[]; ideas?: { subject: string; raisedBy?: string; raisedOn?: string; notes?: string }[] }): SessionPlanInput[] {
  return [
    ...(json.sessions ?? []).map((s) => ({ date: s.date, subject: s.subject, status: s.status as SessionPlanStatus, source: s.source, notes: s.notes ?? null })),
    ...(json.ideas ?? []).map((i) => ({
      date: null,
      subject: i.subject,
      status: 'idea' as const,
      source: i.raisedBy ? `${i.raisedBy}${i.raisedOn ? `, ${i.raisedOn}` : ''}` : 'seed',
      notes: i.notes ?? null,
    })),
  ];
}
