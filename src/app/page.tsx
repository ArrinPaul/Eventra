'use client';

import * as React from 'react';
import { useAuth } from '@/hooks/use-auth';
import { Sidebar } from '@/components/layout/sidebar';
import LandingPage from '@/features/home/landing-page';
import DashboardClient from '@/features/dashboard/dashboard-client';
import { testDbConnection } from '@/lib/db/test-connection';

export default function Page() {
  const { user, loading } = useAuth();

  React.useEffect(() => {
    if (process.env.NODE_ENV === 'development') {
      testDbConnection();
    }
  }, []);

  // Guests (and anyone whose auth check hasn't resolved yet) see the public
  // landing page immediately — it must never block on Clerk resolving, or a
  // slow/failed auth check leaves every first-time visitor on a blank spinner
  // instead of the marketing page.
  if (loading || !user) {
    return <LandingPage />;
  }

  return (
    <div className="min-h-screen bg-background flex">
      <Sidebar />
      <main className="flex-1 ml-[64px] md:ml-[240px] transition-[margin] duration-300 min-h-screen">
        <div className="p-4 md:p-8 max-w-[1400px] mx-auto">
          <DashboardClient />
        </div>
      </main>
    </div>
  );
}
