#!/usr/bin/env node
/**
 * box2, daily: how many /north-star responses are waiting for an answer. Writes ~/handoff/north-star-check/last.json,
 * counts and times only. The project's daily check reads that file and speaks up when something new is waiting.
 * A failed run is written down too, so "could not check" never looks like "nothing new".
 * Usage: node check.mjs   (env: METAWEB_OPS_SECRET, DP_SITE, NORTH_STAR_OUT)
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const site = (process.env.DP_SITE || 'https://desirableproperties.org').replace(/\/$/, '');
const out = process.env.NORTH_STAR_OUT || join(homedir(), 'handoff', 'north-star-check');
const checkedAt = new Date().toISOString();

let result;
try {
  const secret = process.env.METAWEB_OPS_SECRET;
  if (!secret) throw new Error('METAWEB_OPS_SECRET is not set');
  const res = await fetch(`${site}/api/internal/north-star`, {
    headers: { Authorization: `Bearer ${secret}`, 'User-Agent': 'dp-north-star-check/1' },
    signal: AbortSignal.timeout(20_000),
  });
  const body = await res.json().catch(() => null);
  if (!res.ok || !body?.ok) throw new Error(`HTTP ${res.status} ${body?.error || ''}`.trim());
  result = { ok: true, checkedAt, waiting: body.waiting, received: body.received };
} catch (err) {
  result = { ok: false, checkedAt, error: err.message };
  process.exitCode = 1;
}
mkdirSync(out, { recursive: true });
writeFileSync(join(out, 'last.json'), JSON.stringify(result, null, 1));
console.log(JSON.stringify(result));
