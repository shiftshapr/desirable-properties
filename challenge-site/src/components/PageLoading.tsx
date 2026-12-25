/**
 * Shown at once (as a route's loading.tsx) while a page that reads live Gov Hub / Canopi data renders, so a click
 * never leaves the old page on screen with no sign of progress (Daveed, 19 Dec 2026: no page should sit blank
 * waiting on a slow lookup). Same look as the session page skeleton.
 */
export default function PageLoading({ label, width = 'max-w-6xl' }: { label: string; width?: string }) {
  return (
    <div className={`mx-auto w-full ${width} min-w-0 px-4 py-10 text-slate-200 sm:px-6 sm:py-14`} aria-busy="true" data-page-loading="">
      <p role="status" className="flex items-center gap-3 text-sm font-medium text-cyan-300">
        <span
          className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-cyan-400 border-t-transparent motion-reduce:animate-none"
          aria-hidden
        />
        {label}
      </p>
      <div className="mt-6 animate-pulse space-y-4 motion-reduce:animate-none" aria-hidden>
        <div className="h-4 w-48 rounded bg-slate-800" />
        <div className="h-10 w-3/4 rounded bg-slate-800" />
        <div className="h-4 w-1/2 rounded bg-slate-800" />
        <div className="mt-8 h-32 rounded-xl bg-slate-900" />
        <div className="h-24 rounded-xl bg-slate-900" />
      </div>
    </div>
  );
}
