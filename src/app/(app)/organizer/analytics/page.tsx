import { Metadata } from 'next';
import OrganizerAnalyticsDashboard from '@/features/analytics/organizer-analytics-dashboard';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Organizer analytics',
  description: 'Registrations, check-ins and ratings for your events.'
};

export default function OrganizerAnalyticsPage() {
  return (
    <div className="container mx-auto px-4 py-8">
      <OrganizerAnalyticsDashboard />
    </div>
  );
}

