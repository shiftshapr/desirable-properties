import Link from 'next/link';
import V11ApproveButton from '@/components/steering/V11ApproveButton';
import V11DeclineButton from '@/components/steering/V11DeclineButton';
import V11EditGlossaryTerm from '@/components/steering/V11EditGlossaryTerm';
import { parseTerm } from '@/lib/dp-glossary';
import { padHref } from '@/lib/pads/proposal-pad-core';
import {
  FILTERS,
  KIND_LABEL,
  countFor,
  decideHref,
  filterTodo,
  isOneFromDone,
  progressText,
  type V11Doc,
  type V11Filter,
  type V11Item,
  type V11Todo,
} from '@/lib/v11-steering-core';

/**
 * /steering, Version 1.1 (the default; owner, 17 Dec 2026): everything still open for Version 1.1 on one page, with
 * glossary terms marked apart from text changes, who decides each item, how far it has got, and one-click approval
 * for whoever can give it now.
 */

const KIND_STYLE: Record<string, string> = {
  glossary: 'border-teal-500/80 bg-teal-500/15 text-teal-100',
  mtp: 'border-fuchsia-500/70 bg-fuchsia-500/10 text-fuchsia-100',
  title: 'border-amber-500/70 bg-amber-500/10 text-amber-100',
  text: 'border-slate-600 bg-slate-800/60 text-slate-200',
};

function snippet(text: string, max = 240): string {
  const flat = (text || '').replace(/\s+/g, ' ').trim();
  return flat.length > max ? `${flat.slice(0, max - 1)}…` : flat;
}

function shortDate(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

function approveLabel(todo: V11Todo, item: V11Item): string {
  if (item.decidedBy === 'steering') return 'Vote to accept';
  if (todo.viewerIsSteering && item.steeringCanComplete) {
    return item.coEditorApprovals > 0 && item.coEditorApprovalsNeeded - item.coEditorApprovals === 1
      ? 'Give the second approval'
      : 'Approve as steering';
  }
  return 'Approve';
}

function ItemRow({ todo, doc, item, title }: { todo: V11Todo; doc: V11Doc; item: V11Item; title: string | null }) {
  const term = item.kind === 'glossary' ? parseTerm(item.proposedText) || parseTerm(item.originalText) : null;
  const removal = item.kind === 'glossary' && !item.proposedText.trim();
  const decide = decideHref(doc, item);
  return (
    <li
      className={`rounded-lg border px-3 py-2.5 ${
        item.kind === 'glossary' ? 'border-teal-800/70 bg-teal-950/20' : 'border-slate-800 bg-slate-900/40'
      }`}
    >
      <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-xs">
        <span className={`rounded border px-1.5 py-0.5 font-medium ${KIND_STYLE[item.kind]}`}>{KIND_LABEL[item.kind]}</span>
        <span
          className={`rounded border px-1.5 py-0.5 ${
            item.decidedBy === 'steering' ? 'border-violet-600/70 text-violet-200' : 'border-sky-700/70 text-sky-200'
          }`}
        >
          {item.decidedBy === 'steering' ? 'Steering decides' : 'Co-editors decide'}
        </span>
        <span className={`rounded border px-1.5 py-0.5 ${isOneFromDone(item) ? 'border-emerald-600/80 text-emerald-200' : 'border-slate-700 text-slate-300'}`}>
          {progressText(item)}
        </span>
        {item.steeringCanComplete ? (
          <span className="rounded border border-emerald-600/80 bg-emerald-500/10 px-1.5 py-0.5 text-emerald-200">
            {item.coEditorApprovals === 0 ? 'Steering members can approve' : 'Any steering member can give the next approval'}
          </span>
        ) : null}
        {item.viewerHasActed ? <span className="text-slate-400">You have acted on this</span> : null}
        <span className="ml-auto shrink-0 text-slate-500">{shortDate(item.createdAt)}</span>
      </span>
      <Link href={padHref(item.id)} className="mt-1 block text-sm text-slate-200 hover:text-white">
        {term ? (
          <>
            <span className="font-semibold text-teal-100">{removal ? `Remove “${term.term}”` : term.term}</span>
            {removal ? null : <span>: {snippet(term.definition)}</span>}
          </>
        ) : (
          <>
            {title ? <span className="font-medium text-white">{title}: </span> : null}
            {snippet(item.proposedText || item.rationale) || 'Proposal'}
          </>
        )}
      </Link>
      <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
        {item.authorName ? <span>{item.authorName}</span> : null}
        <Link href={padHref(item.id)} className="text-cyan-300 hover:text-cyan-200">
          Open pad
        </Link>
        {decide ? (
          <Link href={decide} className="text-cyan-300 hover:text-cyan-200">
            {item.decidedBy === 'steering' ? 'Review and decide' : item.kind === 'glossary' ? 'Glossary tab' : 'Review tab'}
          </Link>
        ) : null}
        {item.viewerCanAct ? <V11ApproveButton ml={doc.mlNumber} proposalId={item.id} label={approveLabel(todo, item)} /> : null}
        {item.decidedBy === 'co_editors' && todo.viewerIsSteering && !item.viewerHasActed && item.proposedText ? (
          <V11EditGlossaryTerm ml={doc.mlNumber} proposalId={item.id} text={item.proposedText} />
        ) : null}
        {item.decidedBy === 'co_editors' && todo.viewerIsSteering && !item.viewerHasActed ? (
          <V11DeclineButton ml={doc.mlNumber} proposalId={item.id} />
        ) : null}
      </span>
    </li>
  );
}

function Stat({ label, value, href, tone }: { label: string; value: number; href: string; tone?: string }) {
  return (
    <Link href={href} className={`rounded-xl border bg-slate-900/50 p-4 hover:border-cyan-600 ${tone || 'border-slate-800'}`}>
      <p className="text-sm text-slate-400">{label}</p>
      <p className="mt-1 text-2xl font-semibold text-white">{value}</p>
    </Link>
  );
}

function filterHref(key: V11Filter): string {
  return key === 'all' ? '/steering' : `/steering?show=${key}`;
}

export default function V11SteeringTodo({
  todo,
  filter,
  signedIn,
  titleOf,
}: {
  todo: V11Todo | null;
  filter: V11Filter;
  signedIn: boolean;
  titleOf: (id: string) => string | null;
}) {
  if (!todo) {
    return (
      <p className="mt-8 rounded-xl border border-amber-800/60 bg-amber-950/20 px-4 py-3 text-sm text-amber-100">
        Gov Hub did not answer with the Version 1.1 list. Reload to try again, or use{' '}
        <Link href="/improve/open-items" className="text-cyan-300 underline">
          the open items page
        </Link>{' '}
        meanwhile.
      </p>
    );
  }
  const docs = filterTodo(todo, filter);
  const shown = docs.reduce((n, d) => n + d.items.length, 0);
  const filters = FILTERS.filter((f) => !f.signedIn || signedIn);
  const freeze = todo.freezeAt ? new Date(todo.freezeAt) : null;
  const freezeText =
    freeze && !Number.isNaN(freeze.getTime())
      ? freeze.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
      : null;
  return (
    <div>
      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Stat label="Open items" value={todo.totals.open} href={filterHref('all')} />
        <Stat
          label="One approval from done"
          value={countFor(todo, 'second')}
          href={filterHref('second')}
          tone="border-emerald-800/70"
        />
        <Stat label="Glossary terms" value={todo.totals.kinds.glossary} href={filterHref('glossary')} tone="border-teal-800/70" />
        <Stat label="Steering decides" value={todo.totals.steering} href={filterHref('steering')} tone="border-violet-800/70" />
        {signedIn ? (
          <Stat label="Waiting on you" value={todo.totals.viewerToAct} href={filterHref('mine')} tone="border-cyan-800/70" />
        ) : (
          <Stat label="Co-editors decide" value={todo.totals.coEditors} href={filterHref('co_editors')} />
        )}
      </div>

      <details className="mt-5 max-w-4xl rounded-xl border border-slate-800 bg-slate-900/40 px-4 py-3 text-sm text-slate-300">
        <summary className="cursor-pointer font-semibold text-white">How an item gets approved in Version 1.1</summary>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>
            <span className="text-white">DP chapters</span>: each DP&apos;s co-editors decide its proposals, usually two
            approvals{todo.frozen ? '. The editorial freeze has started, so the steering committee decides them now' : ''}
            {freezeText && !todo.frozen ? `, until the freeze on ${freezeText}` : ''}.
          </li>
          <li>
            <span className="text-white">Steering acts as co-editor</span>: steering members have taken on the
            co-editor role on every DP. They can approve, reword or decline any chapter item, and two steering
            approvals clear an item without waiting for its co-editors.
          </li>
          <li>
            <span className="text-white">Front matter and MTPs</span>: the steering committee (the council) decides.{' '}
            {todo.votesNeeded} members must agree on the same decision, and on the same wording for an edit.
          </li>
          <li>
            <span className="text-white">Glossary terms</span> are one term each, marked in teal, and need the same
            number of approvals.
          </li>
        </ul>
        {todo.members.length ? (
          <p className="mt-2 text-slate-400">
            Steering committee{todo.source === 'council' ? ' (the council)' : ''}: {todo.members.join(', ')}.
          </p>
        ) : null}
      </details>

      <nav className="mt-6 flex flex-wrap gap-2" aria-label="Filter the open items">
        {filters.map((f) => {
          const active = f.key === filter;
          return (
            <Link
              key={f.key}
              href={filterHref(f.key)}
              aria-current={active ? 'page' : undefined}
              className={`rounded-full border px-3 py-1 text-sm ${
                active ? 'border-cyan-400 bg-cyan-500/15 text-white' : 'border-slate-700 text-slate-300 hover:border-slate-500'
              }`}
            >
              {f.label} <span className="text-slate-400">{countFor(todo, f.key)}</span>
            </Link>
          );
        })}
      </nav>

      {docs.length ? (
        <div className="mt-6 space-y-8">
          {docs.map((doc) => {
            const glossary = doc.items.filter((i) => i.kind === 'glossary').length;
            return (
              <section key={doc.mlNumber} aria-labelledby={`v11-${doc.mlNumber}`}>
                <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-800 pb-2">
                  <h2 id={`v11-${doc.mlNumber}`} className="text-lg font-semibold text-white">
                    {doc.kind === 'front_matter' ? doc.title : `${doc.key} · ${doc.title}`}
                    <span className="ml-2 text-sm font-normal text-slate-400">
                      {doc.items.length} open{glossary ? `, ${glossary} glossary` : ''}
                    </span>
                  </h2>
                  <span className="flex gap-3 text-sm">
                    {doc.workgroupSlug ? (
                      <Link href={`/workgroups/${doc.workgroupSlug}?tab=review`} className="text-cyan-300 hover:text-cyan-200">
                        Review tab
                      </Link>
                    ) : null}
                    {doc.decidedBy === 'steering' || doc.kind === 'front_matter' ? (
                      <Link href={`/steering/${doc.mlNumber}`} className="text-cyan-300 hover:text-cyan-200">
                        Steering view
                      </Link>
                    ) : null}
                  </span>
                </div>
                <ul className="mt-3 space-y-2">
                  {doc.items.map((item) => (
                    <ItemRow key={item.id} todo={todo} doc={doc} item={item} title={titleOf(item.id)} />
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      ) : (
        <p className="mt-8 text-slate-300">
          {filter === 'all' ? 'Nothing is open for Version 1.1.' : 'Nothing open matches this filter.'}
        </p>
      )}
      <p className="mt-8 text-xs text-slate-500">
        {shown} of {todo.totals.open} open items shown. Live from Gov Hub.
      </p>
    </div>
  );
}
