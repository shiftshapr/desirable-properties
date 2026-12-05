'use client';

import { useLayoutEffect, useState, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';

/**
 * Header dropdown panel, drawn in a portal on document.body with fixed positioning under its anchor.
 *
 * Why a portal: when the Canopi sidebar is open (html.canopi-embed-push-open), globals.css gives
 * .site-header-nav `overflow-x: auto` so the menu can scroll beside the sidebar. That also clips
 * overflow-y, so a menu positioned inside the nav opened but could not be seen or clicked
 * (reported 5 Dec 2026). Outside the nav the panel is never clipped.
 */
export default function NavDropdownMenu({
  id,
  anchorRef,
  menuRef,
  minWidth,
  children,
}: {
  id: string;
  anchorRef: RefObject<HTMLElement | null>;
  menuRef: RefObject<HTMLUListElement | null>;
  minWidth: number;
  children: ReactNode;
}) {
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);

  useLayoutEffect(() => {
    const place = () => {
      const anchor = anchorRef.current;
      if (!anchor) return;
      const rect = anchor.getBoundingClientRect();
      const menuWidth = Math.max(minWidth, menuRef.current?.offsetWidth ?? 0);
      // Keep the panel left of the viewport edge (and of a Canopi push sidebar's body margin).
      const bodyRightMargin = parseFloat(getComputedStyle(document.body).marginRight) || 0;
      const maxLeft = window.innerWidth - bodyRightMargin - menuWidth - 8;
      setPos({ top: rect.bottom + 8, left: Math.max(8, Math.min(rect.left, maxLeft)) });
    };
    place();
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => {
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
    };
  }, [anchorRef, menuRef, minWidth]);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <ul
      id={id}
      ref={menuRef}
      role="menu"
      data-site-nav-menu=""
      style={{
        position: 'fixed',
        top: pos?.top ?? 0,
        left: pos?.left ?? 0,
        minWidth,
        visibility: pos ? 'visible' : 'hidden',
      }}
      className="z-[60] overflow-hidden rounded-xl border border-slate-700 bg-slate-900 py-1 shadow-xl shadow-black/40"
    >
      {children}
    </ul>,
    document.body,
  );
}
