import { redirect } from 'next/navigation';

/** /admin/cycle opens this week's cycle. */
export default function CycleIndex() {
  redirect('/admin/cycle/current');
}
