'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth-context';

/** /account: the way to the person's own contributor page, for people credited in the book. */
export default function ContributorPageLink() {
  const { user } = useAuth();
  const [slug, setSlug] = useState<string | null>(null);
  const id = user?.id;
  useEffect(() => {
    if (!id) return;
    let stale = false;
    fetch('/api/contributors/me', { cache: 'no-store' })
      .then((r) => r.json())
      .then((b) => !stale && setSlug(b.slug ?? null))
      .catch(() => undefined);
    return () => {
      stale = true;
    };
  }, [id]);
  const link = 'text-cyan-300 hover:text-cyan-200';
  return (
    <section aria-labelledby="contributor-heading" className="rounded-xl border border-slate-800 bg-slate-900/40 px-5 py-5">
      <h2 id="contributor-heading" className="text-xl font-semibold text-white">Your contributor page</h2>
      <p className="mt-3 text-sm text-slate-300">
        {id && slug ? (
          <>
            <Link href={`/p/${slug}`} className={link}>See your page</Link> or <Link href={`/p/${slug}/edit`} className={link}>edit it</Link>.
          </>
        ) : (
          <>
            Everyone credited in the book has a page. <Link href="/p" className={link}>Find yours</Link> and choose &ldquo;This is me&rdquo;
            to add your photo and what you bring.
          </>
        )}
      </p>
    </section>
  );
}
