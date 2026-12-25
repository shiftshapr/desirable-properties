import type { SecondingView } from '@/lib/sessions/seconding-core';
import { LocalTime } from '@/components/time/LocalTime';

/** "Leandra Preston (Tue 22 Dec, 3:02 PM PST), …": who seconded a question during the review, and when. */
export default function SecondedBy({ seconders }: { seconders: SecondingView['questions'][number]['seconders'] }) {
  return (
    <>
      {seconders.map((s, i) => (
        <span key={`${s.at}-${i}`}>
          {i ? ', ' : ''}
          {s.name} (<LocalTime iso={s.at} />)
        </span>
      ))}
    </>
  );
}
