import Link from 'next/link';
import DiscussPatchLink from '@/components/DiscussPatchLink';
import type { HubOption } from '@/lib/hubs';

const CARD = 'flex h-full flex-col gap-2 rounded-xl border border-slate-800 bg-slate-900/60 p-5 sm:p-6';
const BUTTON =
  'mt-3 inline-flex w-fit items-center rounded-lg border border-slate-700 px-4 py-2.5 text-sm font-medium text-slate-100 no-underline hover:border-slate-500 hover:text-white';

function OptionButton({ option }: { option: HubOption }) {
  const label = `${option.cta} →`;
  if (option.discussPatch) {
    return (
      <DiscussPatchLink href={option.href} className={BUTTON}>
        {label}
      </DiscussPatchLink>
    );
  }
  if (option.external) {
    return (
      <a href={option.href} target="_blank" rel="noopener noreferrer" className={BUTTON}>
        {label}
      </a>
    );
  }
  return (
    <Link href={option.href} className={BUTTON}>
      {label}
    </Link>
  );
}

/** A hub page's option cards (src/lib/hubs.ts). */
export default function HubCards({ options, headingLevel = 'h2' }: { options: HubOption[]; headingLevel?: 'h2' | 'h3' }) {
  const Heading = headingLevel;
  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {options.map((option) => (
        <li key={option.title} className={CARD}>
          <Heading className="text-lg font-semibold text-white">{option.title}</Heading>
          <p className="flex-1 text-sm leading-relaxed text-slate-400">{option.text}</p>
          <OptionButton option={option} />
        </li>
      ))}
    </ul>
  );
}
