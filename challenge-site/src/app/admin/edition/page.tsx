import { redirect } from 'next/navigation';

/** /admin/edition opens the edition in progress. */
export default function EditionIndex() {
  redirect('/admin/edition/current');
}
