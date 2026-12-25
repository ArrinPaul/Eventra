import type { Metadata } from 'next';
import { getOrganizerRegistrationDashboard } from '@/app/actions/analytics';
import { PageHeader } from '@/components/layout/page-header';
import { BarList, DayChart, Panel, Stat, StatRow } from '@/components/shared/charts';
import { ExportButton } from '@/components/shared/export-button';
import { requirePermissionOrRedirect } from '@/lib/auth-utils';

export const metadata: Metadata = { title: 'Analytics' };
export const dynamic = 'force-dynamic';

export default async function OrganizerAnalyticsPage() {
  await requirePermissionOrRedirect('run_events');
  const stats = await getOrganizerRegistrationDashboard();
  const recent = stats.daily.reduce((sum, d) => sum + d.count, 0);

  return (
    <>
      <PageHeader title="Analytics" description="Registrations and check-ins for all your events">
        {stats.byEvent.length > 0 && <ExportButton data={stats.byEvent} filename="registrations" title="Registrations" />}
      </PageHeader>
      <div className="space-y-6">
        <StatRow>
          <Stat label="Registrations" value={stats.totalRegistrations.toLocaleString()} note="since you started" />
          <Stat label="In the last 30 days" value={recent.toLocaleString()} note={recent < stats.totalRegistrations ? `${stats.registrationTrend >= 0 ? '+' : ''}${stats.registrationTrend}% against the 30 days before` : undefined} />
          <Stat label="Came to the event" value={`${stats.checkInRate}%`} note="of everyone who registered" />
          <Stat label="Events" value={stats.byEvent.length} />
        </StatRow>
        <Panel title="Registrations per day" note="Last 30 days"><DayChart data={stats.daily} name="Registrations" /></Panel>
        <Panel title="Registrations per event" note="The ten biggest">
          <BarList empty="You have no events yet." rows={stats.byEvent.slice(0, 10).map((e) => ({ label: e.title, value: e.registrations, note: `(${e.checkedIn} checked in)` }))} />
        </Panel>
      </div>
    </>
  );
}
