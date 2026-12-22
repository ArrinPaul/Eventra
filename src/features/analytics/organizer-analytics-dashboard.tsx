'use client';

import React from 'react';
import { RegistrationDashboard } from '@/features/organizer/registration-dashboard';

export default function OrganizerAnalyticsDashboard() {
  return (
    <div className="space-y-6 text-foreground pb-10">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Organizer Analytics</h1>
          <p className="text-muted-foreground mt-1">Real-time insights for your event ecosystem</p>
        </div>
      </div>
      <RegistrationDashboard />
    </div>
  );
}
