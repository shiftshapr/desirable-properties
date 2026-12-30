import PadTakeOption, { PadOptionsFor } from '@/components/pads/PadTakeOption';
import { includedOptions, OPTION_TYPE_LABEL, type EditorialNotes } from '@/lib/pads/pad-editorial-core';

/**
 * The editorial pass on a proposal pad: conflicts found, options to reduce them, and notes on fit, placement and
 * strength. Whoever decides the proposal can file an option as it stands with one press; to edit it first, "Decide and
 * weigh in" opens Revise filled in.
 */
export default function PadEditorialNotes({
  notes,
  open,
  proposalId,
  workgroupId,
  approvedBy = [],
}: {
  notes: EditorialNotes;
  open: boolean;
  proposalId: string;
  workgroupId: string | null;
  approvedBy?: string[];
}) {
  const conflict = notes.kind === 'conflict';
  const resolves = notes.kind === 'resolves';
  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-400">
        {conflict
          ? 'This proposal conflicts with other text in the book. Below is what conflicts, and ways to change the proposal so it no longer does.'
          : resolves
            ? 'This proposal fixes a contradiction that is already in the book. Below is what it fixes, and other ways to word the fix.'
            : 'No conflict with the current chapters was found. These notes cover how it fits, where it sits and how it could be stronger.'}
      </p>

      {notes.conflicts.length ? (
        <div className="rounded-lg border border-amber-800/60 bg-amber-950/20 p-3 sm:p-4">
          <h3 className="text-sm font-semibold text-amber-100">{resolves ? 'The contradiction it fixes' : 'What it conflicts with'}</h3>
          <ul className="mt-2 space-y-2 text-sm text-slate-200">
            {notes.conflicts.map((c, i) => (
              <li key={i}>
                <span className="font-medium text-amber-100">{c.with}:</span> {c.note}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {notes.fit || notes.placement ? (
        <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-[10rem_1fr]">
          {notes.fit ? (
            <>
              <dt className="text-slate-400">Fit</dt>
              <dd className="text-slate-200">{notes.fit}</dd>
            </>
          ) : null}
          {notes.placement ? (
            <>
              <dt className="text-slate-400">Placement</dt>
              <dd className="text-slate-200">{notes.placement}</dd>
            </>
          ) : null}
        </dl>
      ) : null}

      {notes.options.length ? (
        <div>
          <h3 className="text-base font-semibold text-white">
            {conflict ? 'Options to reduce the conflict' : resolves ? 'Other ways to word the fix' : 'Options to strengthen it'}
          </h3>
          <PadOptionsFor workgroupId={workgroupId} proposalId={proposalId} open={open}>
            <ul className="mt-2 space-y-3">
              {notes.options.map((o) => (
                <li key={o.id} className="rounded-lg border border-slate-800 bg-slate-900/40 p-3 text-sm sm:p-4">
                  <p className="font-medium text-white">
                    <span className="mr-2 rounded border border-violet-700/70 px-1.5 py-0.5 text-xs font-normal text-violet-200">
                      {OPTION_TYPE_LABEL[o.type]}
                    </span>
                    {o.title}
                  </p>
                  <p className="mt-1.5 text-slate-300">{o.why}</p>
                  {o.passage ? (
                    <p className="mt-2 text-xs text-slate-400">
                      Suggested place: {o.chapter ? `in ${o.chapter}, ` : ''}{o.mode === 'replace' ? 'in place of' : o.mode === 'insert' ? 'above' : 'below'} “
                      {o.passage.replace(/[#*_`>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 180)}”
                    </p>
                  ) : null}
                  {o.text ? (
                    <details className="mt-2">
                      <summary className="cursor-pointer text-xs text-cyan-300 hover:text-cyan-200">Show the revised text</summary>
                      <p className="mt-2 whitespace-pre-wrap break-words rounded-lg border border-slate-800 bg-slate-950/60 p-3 text-sm leading-relaxed text-slate-200">
                        {o.text}
                      </p>
                    </details>
                  ) : null}
                  {open && workgroupId ? <PadTakeOption workgroupId={workgroupId} proposalId={proposalId} option={o} approvedBy={approvedBy} includes={includedOptions(o, notes.options).map((x) => `“${OPTION_TYPE_LABEL[x.type]}”`)} /> : null}
                </li>
              ))}
            </ul>
          </PadOptionsFor>
          {open ? (
            <p className="mt-2 text-xs text-slate-500">
              This chapter&apos;s co-editors and steering members can use an option here.{notes.options.some((o) => !o.chapter && (o.text || o.passage)) ? (<> To edit it first, go to <a href="#weigh-in" className="text-cyan-300 hover:text-cyan-200">Decide and weigh in</a>, which opens the revise form filled in.</>) : null}
            </p>
          ) : null}
        </div>
      ) : null}

      <p className="text-xs text-slate-500">
        Editorial pass, AI-generated ({notes.model === 'claude-fable-5-2' ? 'Claude Fable 5.2' : notes.model || 'Claude'}
        {notes.generatedAt ? `, ${notes.generatedAt.slice(0, 10)}` : ''}). It reads the proposal, its rationale and the current chapters. Nothing here changes
        the book; the co-editors decide.
      </p>
    </div>
  );
}
