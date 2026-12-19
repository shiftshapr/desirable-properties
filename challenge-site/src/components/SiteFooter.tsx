import Link from 'next/link';
import EstateSocialStrip from '@/components/EstateSocialStrip';
import NamedTabLink from '@/components/NamedTabLink';
import { FOOTER_COLUMNS } from '@/lib/footer-links';

/**
 * Grouped footer (Daveed, 19 Dec 2026): every page that left the header is one click away here, in four labelled
 * columns. Links come from src/lib/footer-links.ts (scripts/site-nav.test.mjs checks none of the old ones went missing).
 */
export default function SiteFooter() {
  return (
    <footer className="border-t border-slate-800">
      <EstateSocialStrip />
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <nav aria-label="Footer" className="grid grid-cols-2 gap-x-6 gap-y-8 text-sm md:grid-cols-4">
          {FOOTER_COLUMNS.map((column) => (
            <div key={column.title}>
              <h2 className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">{column.title}</h2>
              <ul className="mt-3 space-y-2">
                {column.links.map((link) => (
                  <li key={link.href + link.label}>
                    {link.external ? (
                      <a href={link.href} target="_blank" rel="noopener noreferrer" className="text-slate-400 hover:text-white">
                        {link.label}
                      </a>
                    ) : link.namedTab ? (
                      <NamedTabLink href={link.href} className="text-slate-400 hover:text-white">
                        {link.label}
                      </NamedTabLink>
                    ) : (
                      <Link href={link.href} className="text-slate-400 hover:text-white">
                        {link.label}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
        <div className="mt-10 flex flex-col gap-3 border-t border-slate-800 pt-6 text-sm text-slate-500 sm:flex-row sm:items-center sm:justify-between">
          <p>Desirable Properties · A program of the Meta-Layer Initiative</p>
          <Link href="/text-alerts" className="font-medium text-cyan-300 hover:text-cyan-200">
            Get reminders before each session →
          </Link>
        </div>
      </div>
    </footer>
  );
}
