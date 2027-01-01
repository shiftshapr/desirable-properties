'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import SteeringActions, { BringBackButton } from '@/components/steering/SteeringActions';
import SteeringItemNotes from '@/components/steering/SteeringItemNotes';
import V11ApproveButton from '@/components/steering/V11ApproveButton';
import V11DeclineButton from '@/components/steering/V11DeclineButton';
import V11EditGlossaryTerm from '@/components/steering/V11EditGlossaryTerm';
import { useAuth } from '@/lib/auth-context';
import { fetchWithFreshSignIn } from '@/lib/fetch-fresh-signin';
import { needsRefit, waitingOn, whatYouDid, yourCall, type V11Held, type V11Item } from '@/lib/v11-steering-core';

type View = { isSteering: boolean; version: string; item: V11Item | null; held: V11Held | null; error?: string };

/**
 * A steering member's decision on a pad (owner, 29 Dec 2026): the front matter, Rights, Applications and the Contents
 * have no co-editors or workgroup page, so without this their pads could be read but not reviewed. On a DP's pad it
 * offers the same steps the member has on /steering; `withCoEditor` hides those the co-editor panel already has.
 */
export default function PadSteeringActions({ ml, proposalId, withCoEditor = false }: { ml: string; proposalId: string; withCoEditor?: boolean }) {
  const { user, checked } = useAuth();
  const router = useRouter();
  const [view, setView] = useState<View | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetchWithFreshSignIn(`/api/steering/v11/item?id=${encodeURIComponent(proposalId)}`, { cache: 'no-store' }).catch(() => null);
    const body = (await res?.json().catch(() => null)) as View | null;
    if (res?.ok && body) {
      setView(body);
      setError(null);
    } else setError(body?.error || 'Your steering view did not load. Reload to try again.');
  }, [proposalId]);

  useEffect(() => {
    if (!checked || !user) return;
    // Loading is the effect's whole job; the state it sets comes from the answer.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [checked, user, load]);

  const changed = () => {
    void load();
    router.refresh();
  };

  if (error && user) return <p className="text-sm text-amber-200">{error}</p>;
  if (!view?.isSteering) return null;
  const { item, held } = view;
  if (!item && !held) return null;
  const chapter = item?.decidedBy === 'co_editors' && !item.viewerHasActed && !withCoEditor;
  return (
    <section className="rounded-xl border border-violet-800/60 bg-violet-950/20 p-4 sm:p-5" aria-labelledby="steering-decision">
      <h3 id="steering-decision" className="text-base font-semibold text-white">
        {item?.decidedBy === 'steering' ? 'Your decision as a steering member' : 'As a steering member'}
      </h3>
      {held ? (
        <div className="mt-2 flex flex-wrap items-center gap-3 text-sm text-slate-300">
          <span>This proposal is waiting for Version {held.version}.</span>
          {held.canBringBack ? <BringBackButton ml={ml} proposalId={held.id} version={view.version} onChanged={changed} /> : null}
        </div>
      ) : null}
      {item ? (
        <>
          <p className="mt-1 text-sm text-slate-300">
            {item.viewerHasActed
              ? `${whatYouDid(item.viewerDecision, item.decidedBy === 'steering')}, ${waitingOn(item)}.`
              : withCoEditor
                ? `You can also move this proposal out of Version ${view.version}.`
                : yourCall(item)}
          </p>
          <SteeringItemNotes item={item} />
          {chapter ? (
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {needsRefit(item) ? null : <V11ApproveButton ml={ml} proposalId={item.id} label="Approve as steering" />}
              <V11EditGlossaryTerm ml={ml} proposalId={item.id} text={null} />
              <V11DeclineButton ml={ml} proposalId={item.id} />
            </div>
          ) : null}
          <SteeringActions ml={ml} item={item} current={view.version} onChanged={changed} />
        </>
      ) : null}
    </section>
  );
}
