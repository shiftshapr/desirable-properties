/**
 * Stale-while-revalidate for slow live reads (Gov Hub, Canopi) that pages await while rendering.
 *
 * - Fresh value: returned at once.
 * - Stale value: returned at once; one background refresh replaces it.
 * - No value yet: waits for the loader, but at most `waitMs` when given; past that the caller gets `fallback` and
 *   the load carries on in the background, so the next visit is served from memory.
 * - A failed or rejected refresh keeps the last good value (`keepOnError` decides what counts as a failure).
 *
 * Per process, in memory. One in-flight load per key. Keys must not hold secrets (they are only Map keys, but keep
 * them to ids).
 */
type Entry<T> = { at: number; value: T };

// Kept on globalThis so every route bundle in the process (pages, route handlers, instrumentation) shares one cache.
type Store = { entries: Map<string, Entry<unknown>>; inflight: Map<string, Promise<unknown>>; stats: Map<string, SwrStat> };
const G = globalThis as typeof globalThis & { __dpSwrCache?: Store };
const store: Store = (G.__dpSwrCache ??= { entries: new Map(), inflight: new Map(), stats: new Map() });
const entries = store.entries;
const inflight = store.inflight;

/** Timing per key, for GET /api/perf/cache: how long loads take on this server and how often a visitor had to wait. */
export type SwrStat = {
  loads: number;
  failures: number;
  lastLoadMs: number | null;
  maxLoadMs: number;
  lastLoadAt: string | null;
  /** Visits that found nothing cached and had to wait for (or give up on) a load. */
  coldWaits: number;
  /** Of those, how many gave up at waitMs and got the fallback. */
  cappedWaits: number;
};
const stats = store.stats;
function stat(key: string): SwrStat {
  let s = stats.get(key);
  if (!s) {
    s = { loads: 0, failures: 0, lastLoadMs: null, maxLoadMs: 0, lastLoadAt: null, coldWaits: 0, cappedWaits: 0 };
    stats.set(key, s);
  }
  return s;
}

/** Stats for every key, plus the age of its cached value. */
export function swrStats(): Array<{ key: string; ageMs: number | null } & SwrStat> {
  return [...stats.entries()].map(([key, s]) => {
    const e = entries.get(key);
    return { key, ageMs: e ? Date.now() - e.at : null, ...s };
  });
}

export type SwrOptions<T> = {
  /** How long a value counts as fresh. */
  freshMs: number;
  /** With no value yet, give up waiting after this long and return `fallback` (the load continues). */
  waitMs?: number;
  fallback?: T;
  /** Return true for a result that should not replace a good cached value (for example an empty board). */
  isBad?: (value: T) => boolean;
};

function load<T>(key: string, loader: () => Promise<T>, isBad?: (v: T) => boolean): Promise<T> {
  const running = inflight.get(key) as Promise<T> | undefined;
  if (running) return running;
  const started = Date.now();
  const st = stat(key);
  const done = (ok: boolean) => {
    const ms = Date.now() - started;
    st.loads++;
    if (!ok) st.failures++;
    st.lastLoadMs = ms;
    st.maxLoadMs = Math.max(st.maxLoadMs, ms);
    st.lastLoadAt = new Date().toISOString();
  };
  const p = loader()
    .then((value) => {
      done(!isBad?.(value));
      const had = entries.get(key) as Entry<T> | undefined;
      const bad = Boolean(isBad?.(value));
      if (bad && had) return had.value;
      // A bad first answer is kept (something to show) but counts as stale, so the next visit tries again.
      entries.set(key, { at: bad ? 0 : Date.now(), value });
      return value;
    })
    .catch((err) => {
      done(false);
      const had = entries.get(key) as Entry<T> | undefined;
      if (had) return had.value;
      throw err;
    })
    .finally(() => inflight.delete(key));
  inflight.set(key, p);
  return p;
}

export async function swr<T>(key: string, loader: () => Promise<T>, opts: SwrOptions<T>): Promise<T> {
  const had = entries.get(key) as Entry<T> | undefined;
  if (had) {
    if (Date.now() - had.at >= opts.freshMs) void load(key, loader, opts.isBad).catch(() => undefined);
    return had.value;
  }
  const p = load(key, loader, opts.isBad);
  stat(key).coldWaits++;
  if (opts.waitMs === undefined) return p;
  p.catch(() => undefined);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<T>((resolve) => {
    timer = setTimeout(() => {
      stat(key).cappedWaits++;
      resolve(opts.fallback as T);
    }, opts.waitMs);
  });
  try {
    return await Promise.race([p, late]);
  } finally {
    clearTimeout(timer);
  }
}

/** For tests. */
export function __resetSwr() {
  entries.clear();
  stats.clear();
  inflight.clear();
}
