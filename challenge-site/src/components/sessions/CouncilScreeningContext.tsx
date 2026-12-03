'use client';

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { useAuth } from '@/lib/auth-context';
import type { ScreeningView } from '@/lib/screening/screening-core';

/**
 * The council screening view for one session, shared by the screening block at the top of the page, the note and
 * every per-question panel. The server renders it first; the browser then reads it again from
 * GET /api/sessions/<slug>/screening with the visitor's own cookie, on load and whenever the sign-in changes.
 *
 * Why (3 Dec 2026): a council member who was signed in saw the signed-out page ("sign in to object") and no Object
 * buttons. The server-rendered copy can be the anonymous one (a cached render, or a sign-in that happened after the
 * page loaded), so the viewer's role must not depend on it alone.
 */
type Ctx = { slug: string; view: ScreeningView; setView: (v: ScreeningView) => void; refreshed: boolean };

const ScreeningContext = createContext<Ctx | null>(null);

export function CouncilScreeningProvider({ slug, initial, children }: { slug: string; initial: ScreeningView; children: ReactNode }) {
  const [view, setView] = useState(initial);
  const [refreshed, setRefreshed] = useState(false);
  const { user, checked } = useAuth();
  const userId = user?.id ?? null;

  useEffect(() => {
    if (!checked) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`/api/sessions/${encodeURIComponent(slug)}/screening`, {
          credentials: 'same-origin',
          cache: 'no-store',
        });
        const json = (await res.json()) as ScreeningView | { ok: false };
        if (!cancelled && json.ok) setView(json);
      } catch {
        // Keep the server's copy.
      } finally {
        if (!cancelled) setRefreshed(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [slug, userId, checked]);

  return <ScreeningContext.Provider value={{ slug, view, setView, refreshed }}>{children}</ScreeningContext.Provider>;
}

/** The live screening view, or null outside a provider (then components use the props they were given). */
export function useCouncilScreening(): Ctx | null {
  return useContext(ScreeningContext);
}
