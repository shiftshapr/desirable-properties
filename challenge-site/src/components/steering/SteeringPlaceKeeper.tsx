'use client';

import { useEffect, useRef, type MouseEvent, type ReactNode } from 'react';
import { LEFT_KEY, RETURN_KEY, padInHref, parsePlace, rowToLandOn, type SteeringPlace } from '@/lib/steering-place';

const inFold = (el: Element) => Boolean(el.parentElement?.closest('details'));

/** Remembers which row a pad was opened from, and puts the reader back there when they return from the pad. */
export default function SteeringPlaceKeeper({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const rows = () => [...(root.current?.querySelectorAll<HTMLElement>('[data-steering-item]') ?? [])];
  const idOf = (el: HTMLElement) => el.dataset.steeringItem || '';

  function remember(e: MouseEvent) {
    const link = (e.target as Element).closest?.('a');
    const pad = padInHref(link?.getAttribute('href') ?? null);
    if (!link || !pad) return;
    const row = link.closest<HTMLElement>('[data-steering-item]');
    const all = rows();
    const place: SteeringPlace = {
      path: window.location.pathname + window.location.search,
      pad,
      next: row ? all.slice(all.indexOf(row) + 1).filter((r) => !inFold(r)).slice(0, 30).map(idOf) : [],
      folded: row ? inFold(row) : false,
      y: window.scrollY,
      at: Date.now(),
    };
    try {
      localStorage.setItem(LEFT_KEY, JSON.stringify(place));
    } catch {
      /* Storage is off: the pad just has no way back to offer. */
    }
  }

  useEffect(() => {
    let place: SteeringPlace | null = null;
    try {
      place = parsePlace(sessionStorage.getItem(RETURN_KEY));
    } catch {
      return;
    }
    if (!place) return;
    const back = place;
    // After the router's own scroll to the top.
    const timer = setTimeout(() => {
      sessionStorage.removeItem(RETURN_KEY);
      const all = [...(root.current?.querySelectorAll<HTMLElement>('[data-steering-item]') ?? [])];
      const id = rowToLandOn(back, all.map((el) => ({ id: el.dataset.steeringItem || '', folded: inFold(el) })));
      const el = id ? all.find((r) => r.dataset.steeringItem === id && (back.folded || !inFold(r))) : null;
      if (!el) {
        window.scrollTo({ top: back.y });
        return;
      }
      for (let d = el.closest('details'); d; d = d.parentElement?.closest('details') ?? null) d.open = true;
      el.scrollIntoView({ block: 'center' });
      el.querySelector<HTMLElement>('a[href^="/pads/proposals/"]')?.focus({ preventScroll: true });
      el.classList.add('ring-2', 'ring-cyan-400');
      setTimeout(() => el.classList.remove('ring-2', 'ring-cyan-400'), 2500);
    }, 80);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div ref={root} onClickCapture={remember} onAuxClickCapture={remember}>
      {children}
    </div>
  );
}
