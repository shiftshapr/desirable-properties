import type { Metadata } from 'next';
import Link from 'next/link';
import record from '@/data/editorial-changes-1.1.json';
import { pageOpenGraph } from '@/lib/site-metadata';

// Every editorial change made to Version 1.1 after its first review PDF (Daveed, 31 Dec 2026).
type Change = (typeof record.changes)[number];

const title = 'Editorial changes in Version 1.1';
const description =
  'Every change made to The Layered Web, Version 1.1, after its review copy: the old text, the new text, the reason, and who raised it.';

export const metadata: Metadata = {
  title: `${title} | Desirable Properties`,
  description,
  openGraph: pageOpenGraph({ title, description, path: '/v1-1/changes' }),
};

const parts = [...new Set(record.changes.map((c) => c.part))].map((part) => ({
  part,
  changes: record.changes.filter((c) => c.part === part),
}));

function Text({ label, text, tone }: { label: string; text: string; tone: string }) {
  return (
    <p className={`mt-2 whitespace-pre-wrap break-words ${tone}`}>
      <b>{label}:</b> {text}
    </p>
  );
}

function ChangeItem({ c }: { c: Change }) {
  return (
    <li className="rounded-lg border border-slate-800 bg-slate-900/40 p-4">
      <p className="font-semibold text-white">{c.reason}</p>
      {c.before ? <Text label="Before" text={c.before} tone="text-rose-200" /> : null}
      <Text label="After" text={c.after || 'Removed.'} tone="text-emerald-200" />
      <p className="mt-3 text-sm text-slate-400">
        Raised by {c.raised_by}. Approved by {c.approved_by}
        {c.approved_at ? `, ${c.approved_at}` : ''}.
      </p>
    </li>
  );
}

export default function EditorialChangesPage() {
  return (
    <main className="mx-auto w-full min-w-0 max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
      <Link href="/v1-1" className="text-sm text-cyan-300 hover:text-cyan-200">
        ← Version 1.1
      </Link>
      <h1 className="mt-6 text-4xl font-bold text-white">{title}</h1>
      <p className="mt-4 text-lg text-slate-300">
        {record.changes.length} changes were made after the first review copy of December 30, 2026. They fix facts,
        credits, references, and layout. Changes to the Desirable Properties themselves went through proposals, which are on
        each chapter’s own page.
      </p>
      {parts.map(({ part, changes }) => (
        <section key={part} className="mt-10">
          <h2 className="text-2xl font-semibold text-violet-200">{part}</h2>
          <ul className="mt-4 space-y-4">
            {changes.map((c, i) => (
              <ChangeItem key={i} c={c} />
            ))}
          </ul>
        </section>
      ))}
    </main>
  );
}
