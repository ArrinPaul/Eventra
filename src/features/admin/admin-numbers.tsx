'use client';

import { useCallback, useEffect, useState } from 'react';
import { getPlatformAnalytics, type PlatformAnalytics } from '@/app/actions/analytics';
import { BarList, DayChart, Panel, Stat, StatRow } from '@/components/shared/charts';
import { LoadError } from '@/components/shared/load-error';
import { Skeleton } from '@/components/ui/skeleton';

const rows = (counts: Record<string, number>) =>
  Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([label, value]) => ({ label: label.charAt(0).toUpperCase() + label.slice(1), value }));

export function AdminNumbers() {
  const [data, setData] = useState<PlatformAnalytics | null>(null);
  const [failed, setFailed] = useState(false);
  const load = useCallback(() => {
    setFailed(false);
    getPlatformAnalytics().then(setData).catch(() => setFailed(true));
  }, []);
  useEffect(load, [load]);

  if (failed) return <LoadError what="the numbers" onRetry={load} />;
  if (!data) return <Skeleton className="h-96 rounded-xl" />;
  const { stats, detailed } = data;
  const trend = Math.round(stats.userTrend);

  return (
    <div className="space-y-6">
      <StatRow>
        <Stat label="People" value={stats.totalUsers.toLocaleString()} note={`${trend >= 0 ? '+' : ''}${trend}% new against the month before`} />
        <Stat label="Registrations" value={stats.totalRegistrations.toLocaleString()} />
        <Stat label="Events coming up" value={stats.upcomingEvents.toLocaleString()} note={`${stats.completedEvents} are over`} />
        <Stat label="Average rating" value={stats.averageRating || 'None'} note={stats.averageRating ? 'out of 5' : undefined} />
      </StatRow>
      <Panel title="New accounts per day" note="Last 30 days"><DayChart name="New accounts" data={detailed.growthData.map((d) => ({ date: d.name, count: d.value }))} /></Panel>
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Panel title="Events by category"><BarList rows={rows(detailed.eventsByCategory)} /></Panel>
        <Panel title="Events by status"><BarList rows={rows(detailed.eventsByStatus)} /></Panel>
        <Panel title="People by role"><BarList rows={rows(detailed.usersByRole)} /></Panel>
        <Panel title="People by country" note="From people who filled it in"><BarList rows={rows(detailed.demographics.byCountry)} /></Panel>
      </div>
    </div>
  );
}
