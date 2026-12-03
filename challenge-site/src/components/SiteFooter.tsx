import Link from 'next/link';
import DiscussPatchLink from '@/components/DiscussPatchLink';
import EstateSocialStrip from '@/components/EstateSocialStrip';
import NamedTabLink from '@/components/NamedTabLink';
import { bookDiscussHref, GOVHUB_DP_PATCHES_URL } from '@/lib/govhub';
import { WORKGROUPS_LIST_HREF, WORKGROUPS_SIGNUPS_HREF } from '@/lib/routes';

export default function SiteFooter() {
  return (
    <footer className="border-t border-slate-800">
      <EstateSocialStrip />
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 text-sm text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p>Desirable Properties · A program of the Meta-Layer Initiative</p>
        <nav className="flex flex-wrap gap-x-4 gap-y-2">
          <Link href="/start-here" className="font-semibold text-cyan-200 hover:text-white">
            Start Here
          </Link>
          <Link href="/v1" className="font-semibold text-amber-200 hover:text-amber-100">Version 1.0</Link>
          <Link href="/improve" className="text-amber-200 hover:text-amber-100">Help shape Version 1.1</Link>
          <Link href="/acknowledgements/request" className="text-slate-400 hover:text-slate-200">
            Acknowledgements: ask for a change
          </Link>
          <Link href="/steering" className="text-cyan-300 hover:text-cyan-200">Steering</Link>
          <Link href="/press" className="text-slate-400 hover:text-slate-200">Press</Link>
          <Link href="/roundups" className="text-cyan-300 hover:text-cyan-200">DP Roundups</Link>
          <Link href={WORKGROUPS_LIST_HREF} className="text-cyan-300 hover:text-cyan-200">
            Workgroups
          </Link>
          <Link href={WORKGROUPS_SIGNUPS_HREF} className="text-slate-400 hover:text-slate-200">
            Signups
          </Link>
          <DiscussPatchLink
            href={bookDiscussHref()}
            className="text-cyan-300 hover:text-cyan-200"
          >
            Discuss &amp; Patch
          </DiscussPatchLink>
          <a
            href={GOVHUB_DP_PATCHES_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="text-slate-400 hover:text-slate-200"
          >
            Patch on Gov Hub
          </a>
          <Link href="/participate" className="text-slate-500 hover:text-slate-300">
            More paths
          </Link>
          <Link href="/challenge" className="text-slate-400 hover:text-slate-200">
            Challenge
          </Link>
          <Link href="/badges" className="text-slate-400 hover:text-slate-200">
            Badges
          </Link>
          <Link href="/about" className="text-slate-400 hover:text-slate-200">
            About
          </Link>
          <Link href="/faq" className="text-slate-400 hover:text-slate-200">
            FAQ
          </Link>
          <Link href="/kickoff" className="text-slate-400 hover:text-slate-200">
            Kickoff
          </Link>
          <Link href="/onchain" className="text-slate-400 hover:text-slate-200">
            Onchain
          </Link>
          <Link href="/privacy" className="text-slate-400 hover:text-slate-200">
            Privacy
          </Link>
          <Link href="/terms" className="text-slate-400 hover:text-slate-200">
            Terms
          </Link>
          <Link href="/ballots" className="text-slate-400 hover:text-slate-200">
            Ballots
          </Link>
          <Link href="/rules" className="text-slate-400 hover:text-slate-200">
            Rules
          </Link>
          <Link href="/text-alerts" className="text-slate-400 hover:text-slate-200">
            Text alerts
          </Link>
          <Link href="/support" className="text-slate-400 hover:text-slate-200">
            Support
          </Link>
          <NamedTabLink href="/agent" className="text-slate-400 hover:text-slate-200">
            Deepi
          </NamedTabLink>
        </nav>
      </div>
    </footer>
  );
}
