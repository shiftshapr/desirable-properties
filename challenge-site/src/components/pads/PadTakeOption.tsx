'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { useAuth } from '@/lib/auth-context';
import { fetchWithFreshSignIn } from '@/lib/fetch-fresh-signin';
import { optionRevision, type EditorialOption } from '@/lib/pads/pad-editorial-core';
import { padHref } from '@/lib/pads/proposal-pad-core';

/** Whether the reader decides this proposal: asked once for the whole list of options. */
const Decides = createContext(false);

export function PadOptionsFor({ workgroupId, proposalId, open, children }: { workgroupId: string | null; proposalId: string; open: boolean; children: ReactNode }) {
  const { user, checked } = useAuth();
  const [decides, setDecides] = useState(false);
  useEffect(() => {
    if (!checked || !user || !open || !workgroupId) return;
    let gone = false;
    fetchWithFreshSignIn(`/api/pads/proposals/${encodeURIComponent(proposalId)}/viewer?wg=${encodeURIComponent(workgroupId)}`, { cache: 'no-store' })
      .then(async (res) => {
        const viewer = (await res.json().catch(() => ({}))) as { isCoEditor?: boolean };
        if (!gone) setDecides(Boolean(res.ok && viewer.isCoEditor));
      })
      .catch(() => undefined);
    return () => {
      gone = true;
    };
  }, [checked, user, open, workgroupId, proposalId]);
  return <Decides.Provider value={decides}>{children}</Decides.Provider>;
}

/**
 * One press files an option's text, in its suggested place, as the new version of the proposal with the reader's
 * approval (owner, 30 Dec 2026: "Why am I not able to one-click to do the revision"). Gov Hub checks who may.
 */
export default function PadTakeOption({
  workgroupId,
  proposalId,
  option,
  approvedBy,
  includes = [],
}: {
  workgroupId: string;
  proposalId: string;
  option: EditorialOption;
  /** Who approved the current version: their approval does not carry over to new wording. */
  approvedBy: string[];
  /** Other options this one already carries, so nobody uses both. */
  includes?: string[];
}) {
  const decides = useContext(Decides);
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [filed, setFiled] = useState<{ message: string; id: string | null } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const revision = optionRevision(option);
  if (!decides || !revision) return null;

  async function take() {
    setBusy(true);
    setError(null);
    const res = await fetchWithFreshSignIn(`/api/workgroups/${encodeURIComponent(workgroupId)}/review/revise`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ govhubProposalId: proposalId, ...revision }),
    }).catch(() => null);
    const body = (await res?.json().catch(() => ({}))) as { error?: string; message?: string; proposal?: { id?: string } } | undefined;
    if (res?.ok) {
      setFiled({ message: body?.message || 'Revised and approved by you.', id: body?.proposal?.id || null });
      router.refresh();
    } else setError(body?.error || 'It did not save. Try again.');
    setBusy(false);
  }

  if (filed) {
    return (
      <p className="mt-3 text-sm text-emerald-200" role="status">
        {filed.message}{' '}
        {filed.id ? (
          <Link href={padHref(filed.id)} className="text-cyan-300 hover:text-cyan-200">
            {option.chapter ? `Open it in ${option.chapter}` : 'Open the new version'}
          </Link>
        ) : null}
      </p>
    );
  }
  return (
    <div className="mt-3">
      <button
        type="button"
        onClick={() => void take()}
        disabled={busy}
        className="rounded-md bg-emerald-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-60"
      >
        {busy ? 'Saving…' : option.chapter ? `Move it to ${option.chapter} and approve it` : 'Use this and approve it'}
      </button>
      <p className="mt-1.5 text-xs text-slate-400">
        {option.chapter ? (
          <>
            {`One step: this text is filed in ${option.chapter} with your approval and the same author’s credit, and this proposal closes with a link to it. `}
            {approvedBy.length ? `${approvedBy.join(' and ')} approved the text here, not there, so it needs one more approval in ${option.chapter}.` : `It needs one more approval in ${option.chapter}.`}
          </>
        ) : (<>
        {includes.length ? `This already includes ${includes.join(' and ')}, so use only this one. ` : ''}
        Files this text{option.passage ? ' in the suggested place' : ''} as the new version, with your approval.
        {approvedBy.length ? ` ${approvedBy.join(' and ')} approved the current version, not this text, so it needs a second approval again.` : ' A second approval puts it in the next draft.'}
        </>)}
      </p>
      {error ? (
        <p className="mt-1.5 text-sm text-rose-300" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
