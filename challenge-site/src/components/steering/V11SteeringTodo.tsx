import { plainSnippet } from '@/lib/note-markdown';
import Link from 'next/link';
import AckRequestsBlock from '@/components/steering/AckRequestsBlock';
import SteeringActions, { BringBackButton } from '@/components/steering/SteeringActions';
import SteeringPlaceKeeper from '@/components/steering/SteeringPlaceKeeper';
import SteeringItemNotes from '@/components/steering/SteeringItemNotes';
import V11ApproveFixes from '@/components/steering/V11ApproveFixes';
import V11ApproveButton from '@/components/steering/V11ApproveButton';
import V11ChangeText from '@/components/steering/V11ChangeText';
import V11DeclineButton from '@/components/steering/V11DeclineButton';
import V11EditGlossaryTerm from '@/components/steering/V11EditGlossaryTerm';
import { parseTerm } from '@/lib/dp-glossary';
import { DP_BOOK_ORIGIN, GOVHUB_PUBLIC_BASE_URL } from '@/lib/govhub';
import { padHref, shortId } from '@/lib/pads/proposal-pad-core';
import { railForKey, sortFrontMatter, type AckRequestsReview } from '@/lib/v11-front-matter-core';
import {
  FILTERS,
  FINISHED_LABEL,
  KIND_LABEL,
  actedItems,
  countFor,
  decideHref,
  filterTodo,
  fixesMatch,
  isOneFromDone,
  listHasWholeText,
  needsRefit,
  progressText,
  splitFixes,
  waitingOn,
  whatYouDid,
  yourCall,
  type V11Doc,
  type V11Filter,
  type V11Fixes,
  type V11Item,
  type V11Todo,
} from '@/lib/v11-steering-core';

/**
 * /steering (the default; owner, 17 Dec 2026): everything still open for the version in progress on one page, with
 * glossary terms marked apart from text changes, who decides each item, how far it has got, and one-click approval
 * for whoever can give it now.
 */

const KIND_STYLE: Record<string, string> = {
  glossary: 'border-teal-500/80 bg-teal-500/15 text-teal-100',
  mtp: 'border-fuchsia-500/70 bg-fuchsia-500/10 text-fuchsia-100',
  title: 'border-amber-500/70 bg-amber-500/10 text-amber-100',
  text: 'border-slate-600 bg-slate-800/60 text-slate-200',
};

const snippet = (text: string, max: number) => plainSnippet(text, max);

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
  const decide = decideHref(doc, item);
  return (
    <li
      data-steering-item={shortId(item.id)}
      className={`rounded-lg border px-3 py-2.5 ${
        item.kind === 'glossary' ? 'border-teal-800/70 bg-teal-950/20' : 'border-slate-800 bg-slate-900/40'
      }`}
    >
      <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-xs">
        <span className={`rounded border px-1.5 py-0.5 font-medium ${KIND_STYLE[item.kind]}`}>{KIND_LABEL[item.kind]}</span>
        {/* When it waits on the reader, the plain line below says all of this. */}
        {item.viewerCanAct ? null : (
          <>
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
          </>
        )}
        <span className="ml-auto shrink-0 text-slate-500">{shortDate(item.createdAt)}</span>
      </span>
      {item.viewerCanAct ? <p className="mt-1.5 text-sm text-cyan-100">{yourCall(item)}</p> : null}
      <V11ChangeText ml={doc.mlNumber} item={item} title={title} />
      <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
        {item.authorName ? <span>{item.creditedName ? `${item.creditedName}, filed by ${item.authorName}` : item.authorName}</span> : null}
        <Link href={padHref(item.id)} className="text-cyan-300 hover:text-cyan-200">
          Open pad
        </Link>
        {decide ? (
          <Link href={decide} className="text-cyan-300 hover:text-cyan-200">
            {item.decidedBy === 'steering' ? 'Review and decide' : item.kind === 'glossary' ? 'Glossary tab' : 'Review tab'}
          </Link>
        ) : null}
        {item.viewerCanAct && item.decidedBy === 'co_editors' && !needsRefit(item) ? <V11ApproveButton ml={doc.mlNumber} proposalId={item.id} label={approveLabel(todo, item)} /> : null}
        {item.decidedBy === 'co_editors' && todo.viewerIsSteering && !item.viewerHasActed && item.proposedText ? (
          <V11EditGlossaryTerm ml={doc.mlNumber} proposalId={item.id} text={listHasWholeText(item) ? item.proposedText : null} />
        ) : null}
        {item.decidedBy === 'co_editors' && todo.viewerIsSteering && !item.viewerHasActed ? (
          <V11DeclineButton ml={doc.mlNumber} proposalId={item.id} />
        ) : null}
      </span>
      <SteeringItemNotes item={item} />
      {todo.viewerIsSteering ? <SteeringActions ml={doc.mlNumber} item={item} current={todo.version} /> : null}
    </li>
  );
}

function itemTitle(item: Pick<V11Item, 'kind' | 'proposedText' | 'originalText' | 'rationale'>): string {
  const term = item.kind === 'glossary' ? parseTerm(item.proposedText) || parseTerm(item.originalText) : null;
  return term ? term.term : snippet(item.proposedText || item.rationale || item.originalText, 110) || 'Proposal';
}

/** An open item this person has already decided on: one line, with what they did and what it waits for. */
function ActedRow({ todo, doc, item, title }: { todo: V11Todo; doc: V11Doc; item: V11Item; title: string | null }) {
  return (
    <li data-steering-item={shortId(item.id)} className="rounded-lg border border-slate-800 bg-slate-900/30 px-3 py-2 text-sm">
      <span className="text-emerald-200">
        {whatYouDid(item.viewerDecision, item.decidedBy === 'steering')}
        {item.viewerDecidedAt ? ` on ${shortDate(item.viewerDecidedAt)}` : ''}
      </span>
      <span className="text-slate-300">, {waitingOn(item)}.</span>{' '}
      <Link href={padHref(item.id)} className="text-slate-400 hover:text-white">
        {doc.key}: {title || itemTitle(item)}
      </Link>
      <SteeringItemNotes item={item} />
      {todo.viewerIsSteering ? <SteeringActions ml={doc.mlNumber} item={item} current={todo.version} /> : null}
    </li>
  );
}

function Fold({ title, count, help, children }: { title: string; count: number; help: string; children: React.ReactNode }) {
  if (!count) return null;
  return (
    <details className="rounded-xl border border-slate-800 bg-slate-900/40 px-4 py-3">
      <summary className="cursor-pointer font-semibold text-white">
        {title} <span className="font-normal text-slate-400">{count}</span>
      </summary>
      <p className="mt-2 text-sm text-slate-400">{help}</p>
      <ul className="mt-3 space-y-2">{children}</ul>
    </details>
  );
}

const docName = (doc: V11Doc) => (doc.kind === 'front_matter' ? doc.title : doc.key);

/** The book-wide checks as one item with one vote; the sets behind it open underneath. */
function FixesCard({ fixes }: { fixes: V11Fixes }) {
  const { conflict, style } = fixes.edits;
  const documents = new Set(fixes.sets.map((s) => s.doc.mlNumber)).size;
  const approved = fixes.sets.filter((s) => s.item.viewerHasActed).length;
  // One item, one vote (owner, 29 Dec 2026): a set declined on its own is part of the press, never silently left out.
  const covered = fixes.sets.filter((s) => fixes.waiting.includes(s) || fixes.declined.includes(s));
  const { declined } = fixes;
  const declinedEdits = declined.reduce((n, s) => n + s.edits, 0);
  return (
    <section className="mt-6 rounded-xl border border-cyan-800/70 bg-cyan-950/20 p-4" aria-labelledby="v11-fixes">
      <h2 id="v11-fixes" className="text-lg font-semibold text-white">
        Fixes across the book: {conflict + style} edits in {documents} documents, one decision
      </h2>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-300">
        {conflict ? <li>{conflict} fix places where chapters contradict or repeat each other, sit in the wrong section, or lost their formatting.</li> : null}
        {style ? <li>{style} are house style: commas in lists, punctuation inside quotation marks, and dashes.</li> : null}
      </ul>
      {declined.length ? (
        <p className="mt-3 text-sm text-amber-200">
          You declined {declinedEdits} of these edits earlier, in {declined.map((s) => docName(s.doc)).join(', ')}.
          {fixes.waiting.length ? ' ' : ' You approved the rest. '}
          Approving changes {declined.length === 1 ? 'that vote' : `those ${declined.length} votes`} to accept.
        </p>
      ) : null}
      {covered.length ? (
        <V11ApproveFixes
          sets={covered.map((s) => ({ ml: s.doc.mlNumber, id: s.item.id, name: docName(s.doc) }))}
          label={
            declined.length
              ? `${fixes.waiting.length ? `Approve all ${conflict + style} edits` : `Approve these ${declinedEdits} edits too`}, replacing my ${declined.length === 1 ? 'decline' : `${declined.length} declines`}`
              : undefined
          }
        />
      ) : approved ? (
        <p className="mt-3 text-sm text-emerald-200">You approved these. They go in once one more person does.</p>
      ) : (
        <p className="mt-3 text-sm text-slate-400">Two approvals put them in.</p>
      )}
      <details className="mt-3 text-sm">
        <summary className="cursor-pointer text-cyan-300 hover:text-cyan-200">Read the edits, chapter by chapter</summary>
        <ul className="mt-2 space-y-1">
          {fixes.sets.map((s) => (
            <li key={s.item.id} data-steering-item={shortId(s.item.id)} className="text-slate-300">
              <Link href={padHref(s.item.id)} className="text-cyan-300 hover:text-cyan-200">
                {docName(s.doc)}
              </Link>
              : {s.edits} {s.check === 'style' ? 'style' : 'conflict or placement'} {s.edits === 1 ? 'edit' : 'edits'}
              {decideHref(s.doc, s.item) ? (
                <Link href={decideHref(s.doc, s.item)!} className="ml-2 text-slate-400 hover:text-white">
                  Decide separately
                </Link>
              ) : null}
            </li>
          ))}
        </ul>
      </details>
    </section>
  );
}

/** Top of the page for whoever decides: how many things need them, or that nothing does. */
function FocusBanner({ todo, fixesWaiting }: { todo: V11Todo; fixesWaiting: boolean }) {
  const items = todo.documents.flatMap((d) => d.items.filter((i) => i.viewerCanAct));
  const glossary = items.filter((i) => i.kind === 'glossary').length;
  const last = items.filter(isOneFromDone).length;
  const n = items.length + (fixesWaiting ? 1 : 0);
  const rest = items.length - glossary;
  const parts = [
    rest ? `${rest} ${rest === 1 ? 'proposal' : 'proposals'}` : '',
    glossary ? `${glossary} glossary ${glossary === 1 ? 'term' : 'terms'}` : '',
    fixesWaiting ? 'one set of fixes across the book' : '',
  ].filter(Boolean);
  return (
    <section
      className={`mt-6 rounded-xl border p-4 sm:p-5 ${n ? 'border-cyan-600/70 bg-cyan-950/30' : 'border-emerald-800/70 bg-emerald-950/20'}`}
    >
      <h2 className="text-2xl font-semibold text-white">
        {n ? `${n} ${n === 1 ? 'item needs' : 'items need'} you` : 'You’re all caught up'}
      </h2>
      <p className="mt-1 text-sm text-slate-300">
        {n
          ? `${[parts.slice(0, -1).join(', '), parts[parts.length - 1]].filter(Boolean).join(' and ')}. ${last ? (last === n ? (n === 1 ? 'Your approval is the last one it needs. ' : 'On each, your approval is the last one needed. ') : `On ${last} of them, your approval is the last one needed. `) : ''}Once you decide, an item moves out of this list.`
          : 'Nothing is waiting for you right now. New proposals show up here.'}
      </p>
    </section>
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

function AckRequests({ review }: { review: AckRequestsReview }) {
  return (
    <AckRequestsBlock
      items={review.items}
      reviewUrl={`${GOVHUB_PUBLIC_BASE_URL}${review.reviewPath || '/dp/acknowledgements/requests/'}`}
    />
  );
}

function filterHref(key: V11Filter): string {
  return `/steering?show=${key}`;
}

function HeldList({ todo, held, title, help, titleOf }: {
  todo: V11Todo;
  held: V11Todo['held'];
  title: string;
  help: string;
  titleOf: (id: string) => string | null;
}) {
  if (!held.length) return null;
  return (
    <div className="mt-8">
      <Fold title={title} count={held.length} help={help}>
        {held.map((h) => (
          <li key={h.id} data-steering-item={shortId(h.id)} className="rounded-lg border border-slate-800 bg-slate-900/30 px-3 py-2 text-sm">
            <span className="rounded border border-sky-700/70 px-1.5 py-0.5 text-xs text-sky-200">Version {h.version}</span>{' '}
            <Link href={padHref(h.id)} className="text-slate-200 hover:text-white">
              {h.key}: {titleOf(h.id) || itemTitle({ kind: h.kind, proposedText: h.text, originalText: '', rationale: '' })}
            </Link>{' '}
            {todo.viewerIsSteering && h.canBringBack ? (
              <BringBackButton ml={h.mlNumber} proposalId={h.id} version={todo.version} />
            ) : null}
          </li>
        ))}
      </Fold>
    </div>
  );
}

export default function V11SteeringTodo({
  todo: whole,
  filter,
  signedIn,
  titleOf,
  ackRequests = null,
}: {
  todo: V11Todo | null;
  filter: V11Filter;
  signedIn: boolean;
  titleOf: (id: string) => string | null;
  /** Open requests from the acknowledgements form, for steering members. */
  ackRequests?: AckRequestsReview | null;
}) {
  if (!whole) {
    return (
      <p className="mt-8 rounded-xl border border-amber-800/60 bg-amber-950/20 px-4 py-3 text-sm text-amber-100">
        Gov Hub did not answer with the list of open proposals. Reload to try again, or use{' '}
        <Link href="/improve/open-items" className="text-cyan-300 underline">
          the open items page
        </Link>{' '}
        meanwhile.
      </p>
    );
  }
  const { todo, fixes } = splitFixes(whole);
  const count = (key: V11Filter) => countFor(todo, key) + (fixesMatch(fixes, key) ? 1 : 0);
  const showFixes = fixesMatch(fixes, filter);
  // The front matter shows every document, with or without open proposals, so the whole review is in one place.
  const docs =
    filter === 'front'
      ? sortFrontMatter(todo.documents.filter((d) => d.kind === 'front_matter')).map(
          (d) => filterTodo({ ...todo, documents: [d] }, filter)[0] ?? { ...d, items: [] },
        )
      : filterTodo(todo, filter);
  const openRequests = ackRequests?.items.length ? ackRequests : null;
  const mine = filter === 'mine';
  const acted = actedItems(todo);
  const decides = signedIn && (todo.viewerIsSteering || acted.length > 0 || todo.totals.viewerToAct > 0);
  const shown = docs.reduce((n, d) => n + d.items.length, showFixes ? 1 : 0);
  // On "waiting on me" the other filters are noise: only the way back to everything stays.
  const filters = FILTERS.filter((f) => {
    if (f.key === 'refit' && !countFor(todo, 'refit')) return false;
    return mine ? f.key === 'mine' || f.key === 'all' : !f.signedIn || signedIn;
  });
  const freeze = todo.freezeAt ? new Date(todo.freezeAt) : null;
  const freezeText =
    freeze && !Number.isNaN(freeze.getTime())
      ? freeze.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
      : null;
  return (
    <SteeringPlaceKeeper>
      {decides ? <FocusBanner todo={todo} fixesWaiting={Boolean(fixes?.waiting.length)} /> : null}
      {mine ? null : (
      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Stat label="Open items" value={todo.totals.open} href={filterHref('all')} />
        <Stat
          label="One approval from done"
          value={count('second')}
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
      )}

      <details className="mt-5 max-w-4xl rounded-xl border border-slate-800 bg-slate-900/40 px-4 py-3 text-sm text-slate-300">
        <summary className="cursor-pointer font-semibold text-white">How an item gets approved in Version {todo.version}</summary>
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
              {f.label} <span className="text-slate-400">{count(f.key)}</span>
            </Link>
          );
        })}
      </nav>

      {fixes && showFixes ? <FixesCard fixes={fixes} /> : null}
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
                  <span className="flex flex-wrap gap-x-3 gap-y-1 text-sm">
                    {doc.workgroupSlug ? (
                      <Link href={`/workgroups/${doc.workgroupSlug}?tab=review`} className="text-cyan-300 hover:text-cyan-200">
                        Review tab
                      </Link>
                    ) : null}
                    {doc.kind === 'front_matter' && railForKey(doc.key) ? (
                      <a href={`${DP_BOOK_ORIGIN}/viewer/${railForKey(doc.key)}`} className="text-cyan-300 hover:text-cyan-200">
                        Read it in the book
                      </a>
                    ) : null}
                    {doc.kind === 'front_matter' ? (
                      <a href={`${GOVHUB_PUBLIC_BASE_URL}/doc/draft/${doc.mlNumber}/`} className="text-cyan-300 hover:text-cyan-200">
                        Propose a change
                      </a>
                    ) : null}
                    {doc.decidedBy === 'steering' || doc.kind === 'front_matter' ? (
                      <Link href={`/steering/${doc.mlNumber}`} className="text-cyan-300 hover:text-cyan-200">
                        Steering view
                      </Link>
                    ) : null}
                  </span>
                </div>
                <ul className="mt-3 space-y-2">
                  {doc.items.map((item) =>
                    item.viewerHasActed ? (
                      <ActedRow key={item.id} todo={todo} doc={doc} item={item} title={titleOf(item.id)} />
                    ) : (
                      <ItemRow key={item.id} todo={todo} doc={doc} item={item} title={titleOf(item.id)} />
                    ),
                  )}
                </ul>
                {doc.key === 'Acknowledgements' && openRequests && filter === 'front' ? <AckRequests review={openRequests} /> : null}
              </section>
            );
          })}
        </div>
      ) : (mine && decides) || showFixes ? null : (
        <p className="mt-8 text-slate-300">
          {filter === 'all' ? `Nothing is open for Version ${todo.version}.` : 'Nothing open matches this filter.'}
        </p>
      )}
      {openRequests && filter !== 'front' ? (
        <section className="mt-8" aria-label="Requests about the Acknowledgements">
          <AckRequests review={openRequests} />
        </section>
      ) : null}
      {mine ? null : (
        <>
          <HeldList
            todo={todo}
            titleOf={titleOf}
            held={todo.held.filter((h) => h.due)}
            title={`Held for Version ${todo.version}, to bring in`}
            help={`These were put off until Version ${todo.version}, which is now in progress. Nobody can decide on one until a steering member brings it back.`}
          />
          <HeldList
            todo={todo}
            titleOf={titleOf}
            held={todo.held.filter((h) => !h.due)}
            title="Waiting for a later version"
            help={`Not part of Version ${todo.version}. Each keeps the votes and approvals it had, and a steering member can bring it back.`}
          />
        </>
      )}
      {mine && fixes && !showFixes ? <FixesCard fixes={fixes} /> : null}
      {mine ? (
        <div className="mt-8 space-y-3">
          <Fold
            title="You’ve done your part"
            count={acted.length}
            help="Nothing more is needed from you on these. Each line says what it is waiting for."
          >
            {acted.map(({ doc, item }) => (
              <ActedRow key={item.id} todo={todo} doc={doc} item={item} title={titleOf(item.id)} />
            ))}
          </Fold>
          <Fold
            title="Finished"
            count={todo.viewerFinished.length}
            help="What you decided on for this version that is now settled, newest first."
          >
            {todo.viewerFinished.map((f) => (
              <li key={f.id} data-steering-item={shortId(f.id)} className="rounded-lg border border-slate-800 bg-slate-900/30 px-3 py-2 text-sm">
                <span className="text-slate-200">
                  {whatYouDid(f.decision)}
                  {f.decidedAt ? ` on ${shortDate(f.decidedAt)}` : ''}
                </span>
                <span className="text-slate-300">
                  {f.decision === 'decline' && f.status === 'declined' ? '.' : `. Now ${FINISHED_LABEL[f.status] || f.status}.`}
                </span>{' '}
                <Link href={padHref(f.id)} className="text-slate-400 hover:text-white">
                  {f.documentTitle}: {titleOf(f.id) || itemTitle({ kind: f.kind, proposedText: f.text, originalText: '', rationale: '' })}
                </Link>
              </li>
            ))}
          </Fold>
        </div>
      ) : null}
      <p className="mt-8 text-xs text-slate-500">
        {shown} of {todo.totals.open} open items shown.{' '}
        {mine ? (
          <Link href={filterHref('all')} className="text-cyan-300 underline hover:text-cyan-200">
            Show everything open
          </Link>
        ) : null}{' '}
        Live from Gov Hub.
      </p>
    </SteeringPlaceKeeper>
  );
}
