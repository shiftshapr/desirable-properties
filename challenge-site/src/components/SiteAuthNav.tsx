'use client';

import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/lib/auth-context';
import { resolveAvatarUrl, avatarInitials } from '@/lib/avatar';
import NamedTabLink from '@/components/NamedTabLink';
import { govhubUrl } from '@/lib/govhub';

type DpWelcomeLink = {
  id: string;
  title: string;
  link_url: string;
  variant: 'member' | 'coordinator';
  is_default?: boolean;
};

type CommunityGroupLink = { key: string; label: string; name: string; url: string };

type WelcomeState = {
  userId: string | null;
  links: DpWelcomeLink[];
  status: 'idle' | 'ready' | 'unavailable';
};

/** `accountSettings`: adds Account (/account: ballot participation, and the phone setting while PHONE_OPTIN is on) to the menu. */
export default function SiteAuthNav({ accountSettings = false }: { accountSettings?: boolean } = {}) {
  const { user, checked, login, loginBusy, loginError, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [welcomeState, setWelcomeState] = useState<WelcomeState>({
    userId: null,
    links: [],
    status: 'idle',
  });
  const [isSiteAdmin, setIsSiteAdmin] = useState(false);
  // WhatsApp and Signal groups: links come only from the session-checked API, never from the page HTML.
  const [communityGroups, setCommunityGroups] = useState<{ userId: string | null; groups: CommunityGroupLink[] }>({
    userId: null,
    groups: [],
  });
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!user?.id) {
      setIsSiteAdmin(false);
      return;
    }

    const controller = new AbortController();
    (async () => {
      try {
        const res = await fetch('/api/admin/me', {
          credentials: 'include',
          signal: controller.signal,
        });
        setIsSiteAdmin(res.ok);
      } catch {
        if (!controller.signal.aborted) setIsSiteAdmin(false);
      }
    })();
    return () => controller.abort();
  }, [user?.id]);

  useEffect(() => {
    if (!user?.id) return;
    const controller = new AbortController();
    const userId = user.id;
    (async () => {
      try {
        const res = await fetch('/api/me/community-groups', {
          credentials: 'include',
          cache: 'no-store',
          signal: controller.signal,
        });
        const data = (await res.json()) as { groups?: CommunityGroupLink[] };
        const groups = res.ok && Array.isArray(data.groups) ? data.groups : [];
        setCommunityGroups({ userId, groups });
      } catch {
        if (!controller.signal.aborted) setCommunityGroups({ userId, groups: [] });
      }
    })();
    return () => controller.abort();
  }, [user?.id]);

  useEffect(() => {
    if (!user?.id) return;
    const controller = new AbortController();
    const userId = user.id;

    (async () => {
      try {
        const res = await fetch('/api/me/dp-welcome', {
          credentials: 'include',
          signal: controller.signal,
        });
        const data = (await res.json()) as { status?: string; welcomes?: DpWelcomeLink[] };
        if (!res.ok || data.status !== 'ok') {
          setWelcomeState({ userId, links: [], status: 'unavailable' });
          return;
        }
        setWelcomeState({
          userId,
          links: Array.isArray(data.welcomes) ? data.welcomes.slice(0, 5) : [],
          status: 'ready',
        });
      } catch {
        if (!controller.signal.aborted) {
          setWelcomeState({ userId, links: [], status: 'unavailable' });
        }
      }
    })();

    return () => {
      controller.abort();
    };
  }, [user?.id]);

  useEffect(() => {
    if (!menuOpen) return;

    const onPointerDown = (event: MouseEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) {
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

  if (!checked) {
    return (
      <span
        className="inline-block h-7 w-7 shrink-0 animate-pulse rounded-full bg-slate-800"
        aria-hidden
      />
    );
  }

  if (!user) {
    return (
      <div className="flex flex-col items-end gap-1">
        <button
          type="button"
          onClick={() => {
            void login().catch(() => {
              // loginError is set in auth context
            });
          }}
          disabled={loginBusy}
          className="shrink-0 text-sm text-slate-300 hover:text-white disabled:opacity-60"
          title="Sign in with Web3Auth"
        >
          {loginBusy ? 'Signing in…' : 'Sign In'}
        </button>
        {loginError ? (
          <span className="max-w-[220px] text-right text-xs text-red-300" role="alert">
            {loginError}
          </span>
        ) : null}
      </div>
    );
  }

  const displayName = user.displayName || user.username;
  const avatarSrc = resolveAvatarUrl(user.profileImage, 40);
  const initials = avatarInitials(user.displayName, user.username);
  const profileHref = govhubUrl(`/profile/${encodeURIComponent(user.username)}/`);
  const welcomeLinks = welcomeState.userId === user.id ? welcomeState.links : [];
  const groupLinks = communityGroups.userId === user.id ? communityGroups.groups : [];
  const welcomeHref =
    welcomeLinks.find((welcome) => welcome.variant === 'coordinator' && !welcome.is_default)
      ?.link_url ??
    welcomeLinks[0]?.link_url ??
    '/welcome/member';

  return (
    <div ref={menuRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setMenuOpen((open) => !open)}
        className="flex items-center rounded-full"
        aria-expanded={menuOpen}
        aria-haspopup="menu"
        title={displayName}
        aria-label={displayName}
      >
        {avatarSrc ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={avatarSrc}
            alt=""
            className="h-7 w-7 rounded-full border border-slate-700 object-cover"
            onError={(event) => {
              event.currentTarget.style.display = 'none';
              const fallback = event.currentTarget.nextElementSibling;
              if (fallback instanceof HTMLElement) fallback.style.display = 'flex';
            }}
          />
        ) : null}
        <span
          className="flex h-7 w-7 items-center justify-center rounded-full border border-slate-700 bg-violet-700 text-[10px] font-semibold text-white"
          style={{ display: avatarSrc ? 'none' : 'flex' }}
          aria-hidden={Boolean(avatarSrc)}
        >
          {initials}
        </span>
      </button>
      {menuOpen ? (
        <ul
          role="menu"
          className="absolute right-0 z-50 mt-2 min-w-[180px] overflow-hidden rounded-xl border border-slate-700 bg-slate-900 py-1 shadow-xl shadow-black/40"
        >
          <li role="none" className="border-b border-slate-800 px-4 py-2">
            <p className="truncate text-sm font-medium text-white">{displayName}</p>
            <p className="truncate text-xs text-slate-400">@{user.username}</p>
          </li>
          <li role="none">
            <a
              role="menuitem"
              href={welcomeHref}
              className="block px-4 py-2 text-sm text-slate-200 hover:bg-slate-800 hover:text-white"
              onClick={() => setMenuOpen(false)}
            >
              Welcome
            </a>
          </li>
          <li role="none">
            <a
              role="menuitem"
              href={profileHref}
              target="_blank"
              rel="noopener noreferrer"
              className="block px-4 py-2 text-sm text-slate-200 hover:bg-slate-800 hover:text-white"
              onClick={() => setMenuOpen(false)}
            >
              Profile
            </a>
          </li>
          {accountSettings ? (
            <li role="none">
              <a
                role="menuitem"
                href="/account#invite"
                className="block px-4 py-2 text-sm text-slate-200 hover:bg-slate-800 hover:text-white"
                onClick={() => setMenuOpen(false)}
              >
                Invite people
              </a>
            </li>
          ) : null}
          {accountSettings ? (
            <li role="none">
              <a
                role="menuitem"
                href="/account"
                className="block px-4 py-2 text-sm text-slate-200 hover:bg-slate-800 hover:text-white"
                onClick={() => setMenuOpen(false)}
              >
                Account
              </a>
            </li>
          ) : null}
          {groupLinks.length > 0 ? (
            <>
              <li role="none" className="border-t border-slate-800 px-4 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Community chat
              </li>
              {groupLinks.map((g) => (
                <li role="none" key={g.key}>
                  <a
                    role="menuitem"
                    href={g.url}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    title={g.name}
                    className="block px-4 py-2 text-sm text-slate-200 hover:bg-slate-800 hover:text-white"
                    onClick={() => setMenuOpen(false)}
                  >
                    {g.label} group ↗
                  </a>
                </li>
              ))}
              <li role="none" className="border-b border-slate-800 pb-1" />
            </>
          ) : null}
          <li role="none">
            <a
              role="menuitem"
              href={govhubUrl('/account/sign-ins/')}
              className="block px-4 py-2 text-sm text-slate-200 hover:bg-slate-800 hover:text-white"
              onClick={() => setMenuOpen(false)}
            >
              Connected sign-ins
            </a>
          </li>
          <li role="none">
            <a
              role="menuitem"
              href="/support"
              className="block px-4 py-2 text-sm text-slate-200 hover:bg-slate-800 hover:text-white"
              onClick={() => setMenuOpen(false)}
            >
              Support
            </a>
          </li>
          <li role="none">
            <a
              role="menuitem"
              href="/activity?tab=blueberries"
              className="block px-4 py-2 text-sm text-slate-200 hover:bg-slate-800 hover:text-white"
              onClick={() => setMenuOpen(false)}
            >
              Blueberries
            </a>
          </li>
          <li role="none">
            <a
              role="menuitem"
              href="/activity"
              className="block px-4 py-2 text-sm text-slate-200 hover:bg-slate-800 hover:text-white"
              onClick={() => setMenuOpen(false)}
            >
              Activity
            </a>
          </li>
          <li role="none">
            <NamedTabLink
              role="menuitem"
              href="/agent"
              className="block px-4 py-2 text-sm text-slate-200 hover:bg-slate-800 hover:text-white"
              onClick={() => setMenuOpen(false)}
            >
              DP Community AI
            </NamedTabLink>
          </li>
          {isSiteAdmin ? (
            <li role="none">
              <a
                role="menuitem"
                href="/admin"
                className="block px-4 py-2 text-sm text-cyan-200 hover:bg-slate-800 hover:text-cyan-100"
                onClick={() => setMenuOpen(false)}
              >
                Admin
              </a>
            </li>
          ) : null}
          <li role="none" className="border-t border-slate-800">
            <button
              type="button"
              role="menuitem"
              className="block w-full px-4 py-2 text-left text-sm text-slate-300 hover:bg-slate-800 hover:text-white"
              onClick={async () => {
                setMenuOpen(false);
                await logout();
              }}
            >
              Logout
            </button>
          </li>
        </ul>
      ) : null}
    </div>
  );
}
