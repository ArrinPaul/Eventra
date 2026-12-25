import { redirect } from 'next/navigation';

/** The AI tools moved to the pages of each event: estimate, tasks, posts and report. */
export default function AIInsightsPage() {
  redirect('/organizer');
}
