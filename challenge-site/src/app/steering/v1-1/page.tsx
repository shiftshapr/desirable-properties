import { permanentRedirect } from 'next/navigation';

/** The front matter and Contents review is part of /steering now, in the same list (owner, 29 Dec 2026). */
export default function SteeringV11Page() {
  permanentRedirect('/steering?show=front');
}
