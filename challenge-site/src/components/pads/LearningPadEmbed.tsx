'use client';

import { useEffect, useRef, useState } from 'react';

/**
 * Renders a Gov Hub pad with Gov Hub's own script (interface-gov-hub static/js/pad-render.js, which loads
 * pad-learning.js for learning sections). Read-only calls go out without cookies; homework shared from here posts to
 * Gov Hub's guest-entry endpoint, which allows this site's origin. Answers and drafts stay in this browser
 * (localStorage), as on Gov Hub (owner, 11 Dec 2026: "I should not lose my work on a pad").
 */
type PadRenderApi = { mount: (el: HTMLElement, opts: Record<string, unknown>) => Promise<unknown> };

declare global {
  interface Window {
    PadRender?: PadRenderApi;
  }
}

const loading = new Map<string, Promise<PadRenderApi>>();

function loadPadRender(api: string): Promise<PadRenderApi> {
  if (window.PadRender) return Promise.resolve(window.PadRender);
  const src = `${api}/static/js/pad-render.js`;
  let p = loading.get(src);
  if (!p) {
    p = new Promise<PadRenderApi>((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src;
      s.async = true;
      s.onload = () => (window.PadRender ? resolve(window.PadRender) : reject(new Error('pad script did not start')));
      s.onerror = () => reject(new Error('pad script did not load'));
      document.head.appendChild(s);
    });
    p.catch(() => loading.delete(src));
    loading.set(src, p);
  }
  return p;
}

export default function LearningPadEmbed({ api, layer, slug, govhubHref }: { api: string; layer: string; slug: string; govhubHref: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let cancelled = false;
    loadPadRender(api)
      .then((pr) => {
        if (cancelled) return null;
        el.textContent = '';
        return pr.mount(el, { layer, slug, api, syncUrl: false });
      })
      .then((view) => {
        if (!cancelled && view === null) setFailed(true);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [api, layer, slug]);

  return (
    <>
      <div ref={ref} className="min-h-[40vh]">
        <p className="text-slate-400">Loading the pad…</p>
      </div>
      {failed ? (
        <p className="mt-4 text-sm text-slate-400">
          If the pad does not appear, open it{' '}
          <a className="text-cyan-300 underline hover:text-cyan-200" href={govhubHref}>
            on Gov Hub
          </a>
          .
        </p>
      ) : null}
    </>
  );
}
