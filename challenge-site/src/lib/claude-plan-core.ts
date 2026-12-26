/**
 * Claude on the owner's own Claude subscription, through Baton (owner, 26 Dec 2026), for the parts of Review that
 * nobody else sets off: the owner's own questions and checks, and the checks that run by themselves.
 *
 * Baton (github.com/shiftshapr/baton) runs the official Claude Code CLI signed in with the owner's plan and writes
 * every call to its own ledger, with a daily budget. No API key is read or passed on here. Anthropic does not allow a
 * personal plan to answer other people's requests, so callers must go through src/lib/review-claude.server.ts, which
 * sends everyone else to the paid key.
 *
 * The prompt travels in two private files (system.txt, user.txt), not on the command line: a chapter can be longer than
 * Linux allows in one argument. The Baton home's claude command is ops/claude-plan/claude-text, which reads them and runs
 * Claude with no tools, no settings and no connectors, because the text comes from many people.
 *
 * Settings (all in .env.local, written by ops/claude-plan/setup.sh):
 *   REVIEW_PLAN_BATON        path of the baton command; empty = this route is off
 *   REVIEW_PLAN_BATON_HOME   Baton home for the owner's own requests (default ~/.baton-dp-review)
 *   REVIEW_PLAN_OWNER_EMAIL  the owner's sign-in email on this site
 *   REVIEW_PLAN_AUTOMATIC    "on" = the automatic checks use the plan too, from their own home "<home>-auto"
 *
 * Only node built-ins are imported, so scripts/generate-proposal-pad-summaries.mjs and the tests can load this file.
 */
import { spawn } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';

/** The model pinned in ops/claude-plan/claude-text, as it is recorded beside each result. */
export const PLAN_MODEL = 'baton:claude-opus-5-5';
export const PLAN_ENV_KEYS = [
  'REVIEW_PLAN_BATON',
  'REVIEW_PLAN_BATON_HOME',
  'REVIEW_PLAN_OWNER_EMAIL',
  'REVIEW_PLAN_AUTOMATIC',
] as const;
export const PLAN_CHANNEL = 'dp-review';
const TIMEOUT_MS = 630_000; // Baton's own limit (600 s) ends the call first
const MAX_AT_ONCE = 2;
const PAUSE_MS = 30 * 60_000;

type Env = Record<string, string | undefined>;

/** Who set the call off: a check that runs by itself, or the signed-in person who asked. */
export type ReviewCaller = 'automatic' | { email?: string | null };
export type ReviewRoute = 'plan' | 'key' | null;

/** The plan, the budget or the sign-in cannot answer now; the same call may work later. */
export class PlanUnavailable extends Error {}

const clean = (v: string | null | undefined) => String(v || '').trim();

export function isPlanOwner(email: string | null | undefined, env: Env = process.env): boolean {
  const owner = clean(env.REVIEW_PLAN_OWNER_EMAIL).toLowerCase();
  return Boolean(owner) && clean(email).toLowerCase() === owner;
}

/** The owner and (when switched on) the automatic checks use the plan; everyone else the key; null = not set up. */
export function reviewRoute(caller: ReviewCaller, env: Env = process.env): ReviewRoute {
  if (clean(env.REVIEW_PLAN_BATON)) {
    if (caller === 'automatic' ? clean(env.REVIEW_PLAN_AUTOMATIC).toLowerCase() === 'on' : isPlanOwner(caller.email, env)) {
      return 'plan';
    }
  }
  return clean(env.REVIEW_ANTHROPIC_API_KEY) ? 'key' : null;
}

function batonHome(automatic: boolean, env: Env): string {
  const home = clean(env.REVIEW_PLAN_BATON_HOME).replace(/^~(?=\/)/, homedir()) || join(homedir(), '.baton-dp-review');
  return automatic ? `${home}-auto` : home;
}

type BatonRecord = { status?: string; reason?: string; output?: string };

function runBaton(bin: string, args: string[], env: Env): Promise<BatonRecord> {
  return new Promise((resolve, reject) => {
    const child = spawn(bin, args, { env: env as NodeJS.ProcessEnv, stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    let err = '';
    const timer = setTimeout(() => child.kill('SIGKILL'), TIMEOUT_MS);
    child.stdout.setEncoding('utf8').on('data', (d) => { out += d; });
    child.stderr.setEncoding('utf8').on('data', (d) => { err += d; });
    child.on('error', (e) => {
      clearTimeout(timer);
      reject(new PlanUnavailable(`Baton could not start (${(e as NodeJS.ErrnoException).code || e.message}).`));
    });
    child.on('close', () => {
      clearTimeout(timer);
      try {
        const rec = JSON.parse(out) as BatonRecord;
        if (rec && typeof rec.status === 'string') return resolve(rec);
      } catch {
        // No ledger record: reported below.
      }
      reject(new PlanUnavailable(`Baton gave no answer. ${err.trim().slice(-200)}`.trim()));
    });
  });
}

let active = 0;
const waiting: Array<() => void> = [];

/** At most two Claude processes at a time on this server. */
async function inTurn<T>(run: () => Promise<T>): Promise<T> {
  if (active >= MAX_AT_ONCE) await new Promise<void>((go) => waiting.push(go));
  else active++;
  try {
    return await run();
  } finally {
    const next = waiting.shift();
    if (next) next();
    else active--;
  }
}

let automaticPausedUntil = 0;

/** One question to Claude on the plan. Throws PlanUnavailable when the plan cannot answer now. */
export async function askPlan(opts: {
  system: string;
  user: string;
  automatic: boolean;
  effort?: 'low' | 'medium' | 'high';
  env?: Env;
}): Promise<string> {
  const settings = opts.env ?? process.env;
  const bin = clean(settings.REVIEW_PLAN_BATON);
  if (!bin) throw new PlanUnavailable('Claude on the plan is not set up on this server (REVIEW_PLAN_BATON).');
  if (opts.automatic && Date.now() < automaticPausedUntil) {
    throw new PlanUnavailable('The automatic checks are waiting for the Claude plan.');
  }
  const env: Env = {
    ...settings,
    BATON_HOME: batonHome(opts.automatic, settings),
    BATON_CALLER: opts.automatic ? 'dp-site-automatic' : 'dp-site-owner',
    DP_PLAN_EFFORT: opts.effort ?? 'medium',
  };
  // Plan only: never a paid key, and not the model gateway other services on the box use.
  for (const k of ['REVIEW_ANTHROPIC_API_KEY', 'ANTHROPIC_API_KEY', 'ANTHROPIC_AUTH_TOKEN', 'ANTHROPIC_BASE_URL']) delete env[k];

  try {
    return await inTurn(async () => {
      const dir = await mkdtemp(join(tmpdir(), 'dp-plan-'));
      try {
        const files = { system: join(dir, 'system.txt'), user: join(dir, 'user.txt') };
        await writeFile(files.system, opts.system, { mode: 0o600 });
        await writeFile(files.user, opts.user, { mode: 0o600 });
        const rec = await runBaton(
          bin,
          ['ask', 'claude', 'DP site: answer user.txt, following system.txt.', '--json', '--channel', PLAN_CHANNEL,
            '--out', dir, '--file', files.system, '--file', files.user],
          env,
        );
        const reason = clean(rec.reason);
        if (rec.status === 'ok') {
          const text = clean(rec.output);
          if (!text) throw new PlanUnavailable('Claude returned no text.');
          return text;
        }
        if (rec.status === 'blocked' && /budget/.test(reason)) {
          throw new PlanUnavailable("Today's number of Claude plan calls for this site is used up. It starts again tomorrow.");
        }
        if (rec.status === 'blocked' || rec.status === 'pending') {
          throw new Error(`Baton's rules stopped this one: ${reason.slice(0, 200)}.`);
        }
        throw new PlanUnavailable(`Claude did not answer on the plan: ${reason.slice(0, 200) || 'no reason given'}`);
      } finally {
        await rm(dir, { recursive: true, force: true });
      }
    });
  } catch (err) {
    // A spent limit or a lapsed sign-in would fail every waiting check in turn, so the automatic ones rest first.
    if (opts.automatic && err instanceof PlanUnavailable) automaticPausedUntil = Date.now() + PAUSE_MS;
    throw err;
  }
}

/** Test helper: forget the pause. */
export function resetPlanPause(): void {
  automaticPausedUntil = 0;
}

type Schema = Record<string, unknown>;

/** Why `value` does not fit the schema (the subset Review uses), or null when it does. */
export function schemaProblem(value: unknown, schema: Schema, at = 'the answer'): string | null {
  const type = schema.type;
  if (type === 'object') {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return `${at} is not an object`;
    const obj = value as Record<string, unknown>;
    for (const k of (schema.required as string[] | undefined) ?? []) if (!(k in obj)) return `${at} lacks "${k}"`;
    for (const [k, s] of Object.entries((schema.properties as Record<string, Schema> | undefined) ?? {})) {
      const why = k in obj ? schemaProblem(obj[k], s, `"${k}"`) : null;
      if (why) return why;
    }
    return null;
  }
  if (type === 'array') {
    if (!Array.isArray(value)) return `${at} is not a list`;
    for (const v of value) {
      const why = schemaProblem(v, (schema.items as Schema | undefined) ?? {}, `an entry of ${at}`);
      if (why) return why;
    }
    return null;
  }
  if (type === 'integer' && !Number.isInteger(value)) return `${at} is not a whole number`;
  if (type === 'string' && typeof value !== 'string') return `${at} is not text`;
  if (Array.isArray(schema.enum) && !schema.enum.includes(value)) return `${at} is not one of the allowed values`;
  return null;
}

/** The JSON object in a reply (a code fence or a line of prose around it is allowed), or null. */
export function readJsonObject(text: string): Record<string, unknown> | null {
  const from = text.indexOf('{');
  const to = text.lastIndexOf('}');
  if (from < 0 || to <= from) return null;
  try {
    const v = JSON.parse(text.slice(from, to + 1)) as unknown;
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/** Like askPlan, for an answer in JSON: asks once more when the first reply does not fit the schema. */
export async function askPlanJson(
  opts: Parameters<typeof askPlan>[0] & { schema: Schema },
): Promise<string> {
  const { schema, ...ask } = opts;
  const system = `${ask.system}\n\nAnswer with one JSON object that fits this JSON schema, and nothing else (no code fence, no other text):\n${JSON.stringify(schema)}`;
  let why = '';
  for (let attempt = 0; attempt < 2; attempt++) {
    const text = await askPlan({ ...ask, system });
    const data = readJsonObject(text);
    const problem = data ? schemaProblem(data, schema) : 'the answer is not JSON';
    if (data && !problem) return JSON.stringify(data);
    why = problem || '';
  }
  throw new Error(`Claude's answer could not be read: ${why}.`);
}
