import { promises as fs } from 'node:fs';
import path from 'node:path';
import { LEARNING_PADS } from '@/data/learning-pads';
import { GOVHUB_PUBLIC_BASE_URL } from '@/lib/govhub';
import {
  createLastGoodCache,
  mergeSitePads,
  padsForSession,
  parseSitePads,
  sitePadsUrl,
  type SitePad,
} from '@/lib/pads/site-pads-core';

/**
 * Learning pads from Gov Hub (src/lib/pads/site-pads-core.ts). Read at most once a minute; the last good list is kept
 * in memory and on disk (DP_DATA_DIR, else ./data), so a Gov Hub outage or a restart during one never blanks the pad
 * list, a pad page or a prep kit.
 */
const TTL_MS = 60_000;
const cache = createLastGoodCache<SitePad[]>({ ttlMs: TTL_MS });

function diskFile(): string {
  const dir = process.env.DP_DATA_DIR?.trim() || path.join(process.cwd(), 'data');
  return path.join(dir, 'govhub-site-pads', 'learning.json');
}

async function fromGovHub(): Promise<SitePad[] | null> {
  const res = await fetch(sitePadsUrl(GOVHUB_PUBLIC_BASE_URL, 'learning'), {
    cache: 'no-store',
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(5000),
  });
  if (!res.ok) return null;
  const pads = parseSitePads(await res.json().catch(() => null));
  if (pads) {
    const file = diskFile();
    fs.mkdir(path.dirname(file), { recursive: true })
      .then(() => fs.writeFile(file, JSON.stringify({ savedAt: new Date().toISOString(), pads }), 'utf8'))
      .catch(() => {});
  }
  return pads;
}

async function fromDisk(): Promise<SitePad[] | null> {
  const raw = await fs.readFile(diskFile(), 'utf8');
  return parseSitePads(JSON.parse(raw));
}

/** Every learning pad this site shows. */
export async function listLearningPads(): Promise<SitePad[]> {
  return mergeSitePads(await cache.get(fromGovHub, fromDisk), LEARNING_PADS);
}

export async function findLearningPad(slug: string): Promise<SitePad | null> {
  return (await listLearningPads()).find((p) => p.slug === slug) ?? null;
}

export async function learningPadsForSession(date: string): Promise<SitePad[]> {
  return padsForSession(await listLearningPads(), date);
}
