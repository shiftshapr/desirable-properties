'use client';

import Link from 'next/link';
import { useState } from 'react';
import { PassageMarkdown } from '@/components/BookMarkdown';
import { readFullText } from '@/components/steering/v11-full-text';
import { parseTerm } from '@/lib/dp-glossary';
import { plainSnippet } from '@/lib/note-markdown';
import { padHref } from '@/lib/pads/proposal-pad-core';
import {
  ROW_CHARS,
  changeLabels,
  fullTextFromList,
  hasMore,
  listHasWholeText,
  type FullChange,
  type FullText,
  type V11Item,
} from '@/lib/v11-steering-core';

type Item = Pick<V11Item, 'id' | 'kind' | 'originalText' | 'proposedText' | 'rationale'>;

/** What a row on /steering proposes: two lines, and the whole change in place on "Show more" (owner, 24 Dec 2026). */
export default function V11ChangeText({ ml, item, title }: { ml: string; item: Item; title: string | null }) {
  const [open, setOpen] = useState(false);
  const [full, setFull] = useState<FullText | null>(null);
  const [error, setError] = useState<string | null>(null);

  const term = item.kind === 'glossary' ? parseTerm(item.proposedText) || parseTerm(item.originalText) : null;
  const removal = item.kind === 'glossary' && !item.proposedText.trim();
  const heading = term ? (removal ? `Remove “${term.term}”` : term.term) : title;
  const snippet = plainSnippet(term ? term.definition : item.proposedText || item.rationale, ROW_CHARS);

  async function load() {
    setError(null);
    if (listHasWholeText(item)) {
      setFull(fullTextFromList(item));
      return;
    }
    try {
      setFull(await readFullText(ml, item.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load the full text. Try again.');
    }
  }

  function toggle() {
    if (!open && !full) void load();
    setOpen(!open);
  }

  return (
    <div className="mt-1 text-sm text-slate-200">
      <Link href={padHref(item.id)} className="hover:text-white">
        {heading ? <span className={term ? 'font-semibold text-teal-100' : 'font-medium text-white'}>{heading}</span> : null}
        {open || removal ? null : (
          <span>
            {heading ? ': ' : ''}
            {snippet || (heading ? '' : 'Proposal')}
          </span>
        )}
      </Link>
      {open ? (
        <div className="mt-2 space-y-3 rounded-lg border border-slate-800 bg-slate-950/60 px-3 py-3">
          {error ? (
            <p className="text-rose-200">
              {error}{' '}
              <button type="button" onClick={() => void load()} className="underline hover:text-rose-100">
                Try again
              </button>
            </p>
          ) : full ? (
            <>
              {full.changes.map((c, i) => (
                <Change key={i} change={c} number={full.changes.length > 1 ? i + 1 : null} />
              ))}
              {full.rationale.trim() ? <Part label="Why" text={full.rationale} quiet /> : null}
            </>
          ) : (
            <p className="text-slate-400">Loading the full text…</p>
          )}
        </div>
      ) : null}
      {hasMore(item) ? (
        <button
          type="button"
          onClick={toggle}
          aria-expanded={open}
          aria-label={`${open ? 'Show less' : 'Show more'}${heading ? `: ${heading}` : ''}`}
          className={`text-cyan-300 underline hover:text-cyan-200 ${open ? 'mt-2 block' : 'ml-2'}`}
        >
          {open ? 'Show less' : 'Show more'}
        </button>
      ) : null}
    </div>
  );
}

function Change({ change, number }: { change: FullChange; number: number | null }) {
  const { was, now } = changeLabels(change);
  return (
    <div className="space-y-3">
      {number ? <p className="font-semibold text-white">Edit {number}</p> : null}
      {was ? <Part label={was} text={change.original} quiet /> : null}
      {now ? <Part label={now} text={change.proposed} /> : null}
    </div>
  );
}

function Part({ label, text, quiet = false }: { label: string; text: string; quiet?: boolean }) {
  return (
    <div className={`border-l-2 pl-3 ${quiet ? 'border-slate-700' : 'border-emerald-600'}`}>
      <p className={`mb-1 text-xs font-semibold ${quiet ? 'text-slate-400' : 'text-emerald-200'}`}>{label}</p>
      <PassageMarkdown className={quiet ? 'opacity-80' : ''}>{text}</PassageMarkdown>
    </div>
  );
}
