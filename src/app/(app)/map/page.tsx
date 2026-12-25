import { redirect } from 'next/navigation';

/** Maps belong to events; each event page links to its own. */
export default function MapPage() {
  redirect('/explore');
}
