/**
 * Shown at once while a session page loads. Session pages are rendered per request (they read the vote store, the
 * council screening and the meeting video first), so without this a click on "Current session" left the old page on
 * screen with no sign that anything was happening (Daveed, 15 Dec 2026).
 */
export default function SessionPageLoading() {
  return (
    <div
      className="session-page mx-auto w-full max-w-4xl min-w-0 px-4 py-8 text-slate-200 sm:px-6 sm:py-12"
      aria-busy="true"
      data-session-loading=""
    >
      <p role="status" className="flex items-center gap-3 text-sm font-medium text-cyan-300">
        <span
          className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-cyan-400 border-t-transparent motion-reduce:animate-none"
          aria-hidden
        />
        Loading the session page…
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
