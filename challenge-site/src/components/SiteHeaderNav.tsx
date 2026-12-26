'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useId, useRef, useState } from 'react';
import NavDropdownMenu from '@/components/NavDropdownMenu';
import { scrollToSamePageHash } from '@/lib/same-page-hash';
import {
  DiscussPatchDesktopNav,
  DiscussPatchMobileNav,
} from '@/components/DiscussPatchNavGroup';
import NamedTabLink from '@/components/NamedTabLink';
import { SITE_NAV_LINKS, type NavBadge, type SiteNavLink } from '@/lib/siteNav';
import { THIS_WEEK_TONE_CLASSES } from '@/lib/this-week-tones';

function navLinkClass(link: SiteNavLink, pathname: string, mobile = false): string {
  const path = (link.href || '').split('#')[0];
  const active = Boolean(path && (pathname === path || pathname.startsWith(`${path}/`)));
  if (link.highlight) {
    if (mobile) {
      return `mt-1 mb-2 block rounded-md border-2 border-cyan-400 bg-cyan-950/40 px-3 py-2.5 text-sm font-semibold text-cyan-50 hover:bg-cyan-900/50 ${
        active ? 'ring-2 ring-cyan-300/70' : ''
      }`;
    }
    return `whitespace-nowrap rounded-md border-2 border-cyan-400 px-2.5 py-1 font-semibold text-cyan-50 hover:bg-cyan-950/50 hover:text-white ${
      active ? 'bg-cyan-950/70 ring-1 ring-cyan-300/80' : ''
    }`;
  }
  if (mobile) {
    return 'block py-3 text-sm text-slate-300 hover:text-white';
  }
  return `whitespace-nowrap hover:text-white${
    link.href === '/badges' || link.href === '/onchain' ? ' site-nav-optional' : ''
  }${active ? ' text-white' : ''}`;
}

/** The live tag beside "This week" (src/lib/this-week.ts). */
function NavBadgeTag({ badge }: { badge: NavBadge }) {
  const tone = THIS_WEEK_TONE_CLASSES[badge.tone];
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold ${tone.tag}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${tone.dot}`} aria-hidden />
      {badge.label}
    </span>
  );
}

function NavLink({
  href,
  label,
  external,
  className,
  onNavigate,
}: {
  href: string;
  label: string;
  external?: boolean;
  className: string;
  onNavigate?: () => void;
}) {
  if (external) {
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className={className}
        onClick={onNavigate}
      >
        {label}
      </a>
    );
  }

  return (
    <Link
      href={href}
      className={className}
      onClick={(event) => {
        if (scrollToSamePageHash(href)) event.preventDefault();
        onNavigate?.();
      }}
    >
      {label}
    </Link>
  );
}

function DesktopNavDropdown({
  item,
}: {
  item: SiteNavLink;
}) {
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLUListElement>(null);
  const pathname = usePathname();
  const childHrefs = (item.children ?? []).map((child) => child.href).filter(Boolean) as string[];
  const isActive =
    (item.href &&
      (pathname === item.href || pathname.startsWith(`${item.href.split('#')[0]}/`))) ||
    childHrefs.some(
      (href) => pathname === href || pathname.startsWith(`${href.split('#')[0]}/`),
    );

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;

    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (!rootRef.current?.contains(target) && !menuRef.current?.contains(target)) {
        setOpen(false);
      }
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };

    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const labelClass = `whitespace-nowrap hover:text-white${isActive ? ' text-white' : ''}`;

  return (
    <div ref={rootRef} className="relative inline-flex items-center">
      {item.href ? (
        <Link href={item.href} className={`${labelClass} inline-flex items-center gap-2`}>
          {item.label}
          {item.badge ? <NavBadgeTag badge={item.badge} /> : null}
        </Link>
      ) : (
        <button
          type="button"
          className={labelClass}
          aria-expanded={open}
          aria-haspopup="menu"
          aria-controls={menuId}
          onClick={() => setOpen((value) => !value)}
        >
          {item.label}
        </button>
      )}
      <button
        type="button"
        className="inline-flex items-center px-0.5 hover:text-white"
        aria-expanded={open}
        aria-haspopup="menu"
        aria-controls={menuId}
        aria-label={`${item.label} menu`}
        onClick={() => setOpen((value) => !value)}
      >
        <svg viewBox="0 0 20 20" className="h-4 w-4 opacity-70" aria-hidden>
          <path
            d="M5 7l5 5 5-5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>
      {open ? (
        <NavDropdownMenu id={menuId} anchorRef={rootRef} menuRef={menuRef} minWidth={280}>
          {(item.children ?? []).map((child) => (
            <li key={child.href ?? child.label} role="none">
              <NavLink
                href={child.href ?? '#'}
                label={child.label}
                external={child.external}
                className={
                  child.seeAll
                    ? 'mt-1 block whitespace-nowrap border-t border-slate-800 px-4 pb-2 pt-3 text-sm font-medium text-cyan-300 hover:bg-slate-800 hover:text-white'
                    : 'block whitespace-nowrap px-4 py-2 text-sm text-slate-200 hover:bg-slate-800 hover:text-white'
                }
                onNavigate={() => setOpen(false)}
              />
            </li>
          ))}
        </NavDropdownMenu>
      ) : null}
    </div>
  );
}

/** Phone menu row: one per hub, with its short description; featured children (Current session) show under it. */
function MobileNavRow({ item, onNavigate }: { item: SiteNavLink; onNavigate: () => void }) {
  const featured = (item.children ?? []).filter((child) => child.featured);
  return (
    <li>
      <Link
        href={item.href ?? '#'}
        onClick={onNavigate}
        className={`flex min-h-[44px] items-center justify-between gap-3 rounded-xl px-4 py-3 ${
          item.highlight ? 'border-2 border-cyan-400 bg-cyan-950/50' : 'border border-slate-800 bg-slate-900/70'
        }`}
      >
        <span className="flex min-w-0 flex-col gap-0.5">
          <span className="flex flex-wrap items-center gap-2 text-base font-semibold text-white">
            {item.label}
            {item.badge ? <NavBadgeTag badge={item.badge} /> : null}
          </span>
          {item.description ? <span className="text-sm text-slate-400">{item.description}</span> : null}
        </span>
        <svg viewBox="0 0 20 20" className="h-4 w-4 shrink-0 text-slate-500" aria-hidden>
          <path d="M7 4l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </Link>
      {featured.length ? (
        <ul className="ml-4 mt-1 border-l border-slate-800 pl-3">
          {featured.map((child) => (
            <li key={child.href ?? child.label}>
              <NavLink
                href={child.href ?? '#'}
                label={child.label}
                external={child.external}
                className="block py-2 text-sm text-cyan-300 hover:text-white"
                onNavigate={onNavigate}
              />
            </li>
          ))}
        </ul>
      ) : null}
    </li>
  );
}

export default function SiteHeaderNav({ links = SITE_NAV_LINKS }: { links?: SiteNavLink[] }) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const navRef = useRef<HTMLDivElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  // The full menu can come back while this one is open (the window grows, or the Canopi sidebar closes).
  // Close it then, or the page stays locked against scrolling behind a menu nobody sees.
  useEffect(() => {
    if (!menuOpen || !navRef.current || typeof ResizeObserver === 'undefined') return;
    const watch = new ResizeObserver(() => {
      if (menuButtonRef.current && menuButtonRef.current.offsetWidth === 0) setMenuOpen(false);
    });
    watch.observe(navRef.current);
    return () => watch.disconnect();
  }, [menuOpen]);

  useEffect(() => {
    if (!menuOpen) return;

    const onPointerDown = (event: MouseEvent) => {
      if (!navRef.current?.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };

    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [menuOpen]);

  useEffect(() => {
    document.body.style.overflow = menuOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [menuOpen]);

  const closeMenu = () => setMenuOpen(false);

  return (
    <div ref={navRef} className="flex items-center">
      <nav
        className="site-header-nav hidden min-w-0 items-center gap-5 text-sm text-slate-300 lg:flex xl:gap-6"
        aria-label="Main"
      >
        {links.map((link) =>
          link.discussPatchModal ? (
            <DiscussPatchDesktopNav key={link.label} item={link} />
          ) : link.children?.length ? (
            <DesktopNavDropdown key={link.label} item={link} />
          ) : (
            <NavLink
              key={link.href ?? link.label}
              href={link.href ?? '#'}
              label={link.label}
              external={link.external}
              className={navLinkClass(link, pathname)}
            />
          ),
        )}
      </nav>

      <button
        ref={menuButtonRef}
        type="button"
        className="site-header-menu-button inline-flex h-9 w-9 items-center justify-center rounded-md text-slate-300 hover:bg-slate-800 hover:text-white lg:hidden"
        aria-expanded={menuOpen}
        aria-controls="site-mobile-nav"
        aria-label={menuOpen ? 'Close menu' : 'Open menu'}
        onClick={() => setMenuOpen((open) => !open)}
      >
        {menuOpen ? (
          <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden>
            <path
              d="M6 6l12 12M18 6L6 18"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden>
            <path
              d="M4 7h16M4 12h16M4 17h16"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
        )}
      </button>

      {menuOpen ? (
        <div
          id="site-mobile-nav"
          className="site-header-menu-panel absolute inset-x-0 top-full z-50 border-b border-slate-800 bg-slate-950/98 backdrop-blur lg:hidden"
        >
          <nav className="mx-auto max-w-6xl px-4 py-3 sm:px-6" aria-label="Main">
            <ul className="flex flex-col gap-2">
              {links.map((link) =>
                link.discussPatchModal ? (
                  <DiscussPatchMobileNav key={link.label} item={link} onNavigate={closeMenu} />
                ) : (
                  <MobileNavRow key={link.label} item={link} onNavigate={closeMenu} />
                ),
              )}
              <li className="mt-2 flex items-center justify-between border-t border-slate-800 pt-3 text-sm">
                <NamedTabLink href="/agent" className="py-2 text-slate-300 hover:text-white" onClick={closeMenu}>
                  Ask Deepi, our AI guide
                </NamedTabLink>
                <span className="text-slate-500">More in the footer</span>
              </li>
            </ul>
          </nav>
        </div>
      ) : null}
    </div>
  );
}
