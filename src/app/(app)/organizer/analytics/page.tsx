import { Metadata } from 'next';
import OrganizerAnalyticsDashboard from '@/features/analytics/organizer-analytics-dashboard';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Organizer Analytics | Eventra',
  description: 'Track your event performance, registrations and check-ins'
};

export default function OrganizerAnalyticsPage() {
  return (
    <div className="container mx-auto px-4 py-8">
      <OrganizerAnalyticsDashboard />
    </div>
  );
}

