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

const entries = new Map<string, Entry<unknown>>();
const inflight = new Map<string, Promise<unknown>>();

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
  const p = loader()
    .then((value) => {
      const had = entries.get(key) as Entry<T> | undefined;
      if (isBad?.(value) && had) return had.value;
      entries.set(key, { at: Date.now(), value });
      return value;
    })
    .catch((err) => {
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
  if (opts.waitMs === undefined) return p;
  p.catch(() => undefined);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<T>((resolve) => {
    timer = setTimeout(() => resolve(opts.fallback as T), opts.waitMs);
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
  inflight.clear();
}
