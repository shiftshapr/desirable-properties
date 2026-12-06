'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth-context';
import { focusWeb3AuthPopup, web3AuthPopupOpen } from '@/lib/web3auth-login';

/**
 * Shown while a sign-in is in progress. Email sign-in asks for the code in a separate Web3Auth window
 * (a separate tab on phones), and people who switch away to read the email come back to a page with
 * nowhere to type it. This bar says where the code goes and brings that window back.
 */
export default function SignInHelp() {
  const { loginBusy } = useAuth();
  const [popupOpen, setPopupOpen] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const [waitedLong, setWaitedLong] = useState(false);

  useEffect(() => {
    if (!loginBusy) return;
    const started = Date.now();
    const check = () => {
      setPopupOpen(web3AuthPopupOpen());
      // If the window was opened where this page cannot see it, still explain where the code goes.
      setWaitedLong(Date.now() - started > 20000);
    };
    const first = window.setTimeout(check, 0);
    const t = window.setInterval(check, 1000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(t);
    };
  }, [loginBusy]);

  if (!loginBusy || !(popupOpen || waitedLong)) return null;

  return (
    <div
      role="status"
      className="fixed inset-x-0 bottom-0 z-[2147483647] border-t border-cyan-700/60 bg-slate-950/95 px-4 py-3 text-sm text-slate-100 shadow-2xl"
    >
      <div className="mx-auto flex max-w-3xl flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p>
          <span className="font-semibold text-white">Signing in with an email code?</span> Type the code in the small
          Web3Auth window that opened, not on this page. On a phone it is a separate tab.
          {notFound ? ' If you cannot find it, close this sign-in and start again to get a fresh window.' : ''}
        </p>
        <div className="flex shrink-0 gap-2">
          <button
            type="button"
            onClick={() => setNotFound(!focusWeb3AuthPopup())}
            className="rounded-lg bg-cyan-600 px-3 py-2 font-semibold text-white hover:bg-cyan-500"
          >
            Show the code window
          </button>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="rounded-lg border border-slate-600 px-3 py-2 text-slate-200 hover:bg-slate-800"
          >
            Start again
          </button>
        </div>
      </div>
    </div>
  );
}
