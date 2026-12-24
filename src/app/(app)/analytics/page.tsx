import { redirect } from 'next/navigation';

/** Numbers for the whole platform are on the admin page. */
export default function AnalyticsPage() {
  redirect('/admin');
}
