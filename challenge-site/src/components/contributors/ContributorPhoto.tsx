import { avatarInitials } from '@/lib/avatar';

/** A contributor's own photo, or their initials until they add one. */
export default function ContributorPhoto({ slug, name, version, size }: { slug: string; name: string; version: string | null; size: 'sm' | 'lg' }) {
  const box = size === 'lg' ? 'h-28 w-28 text-3xl sm:h-36 sm:w-36 sm:text-4xl' : 'h-12 w-12 text-sm';
  if (!version) {
    return (
      <span aria-hidden="true" className={`${box} inline-flex shrink-0 items-center justify-center rounded-full border border-slate-700 bg-slate-800 font-semibold text-slate-300`}>
        {avatarInitials(name, name)}
      </span>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={`/api/contributors/${slug}/photo?v=${version}`} alt={size === 'lg' ? `Photo of ${name}` : ''} className={`${box} shrink-0 rounded-full border border-slate-700 object-cover`} />
  );
}
