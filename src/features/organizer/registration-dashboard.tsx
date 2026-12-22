'use client';

import { useCallback, useEffect, useState } from 'react';
import { format, parseISO } from 'date-fns';
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { CalendarDays, Loader2, Ticket, TrendingUp, UserCheck } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ExportButton } from '@/components/shared/export-button';
import { LoadError } from '@/components/shared/load-error';
import { getOrganizerRegistrationDashboard, type OrganizerRegistrationDashboard } from '@/app/actions/analytics';

export function RegistrationDashboard() {
  const [stats, setStats] = useState<OrganizerRegistrationDashboard | null>(null);
  const [loadError, setLoadError] = useState(false);

  const load = useCallback(async () => {
    setLoadError(false);
    try {
      setStats(await getOrganizerRegistrationDashboard());
    } catch (e) {
      console.error('Registration dashboard load error:', e);
      setLoadError(true);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  if (loadError) return <LoadError what="registration data" onRetry={load} />;

  if (!stats) {
    return (
      <div className="flex items-center justify-center h-64" role="status" aria-label="Loading registration data">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  const trend = stats.registrationTrend;
  const kpis = [
    { label: 'Registrations', value: stats.totalRegistrations.toLocaleString(), icon: Ticket },
    { label: 'Last 30 days', value: `${trend > 0 ? '+' : ''}${trend}%`, icon: TrendingUp },
    { label: 'Check-in rate', value: `${stats.checkInRate}%`, icon: UserCheck },
    { label: 'Events', value: stats.byEvent.length.toLocaleString(), icon: CalendarDays },
  ];

  return (
    <div className="space-y-8">
      <div className="flex justify-between items-center border-b border-border pb-4">
        <h2 className="text-xl font-semibold">Registrations</h2>
        <ExportButton data={stats.byEvent} filename="registrations_report" title="Registrations Report" />
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
        {kpis.map((kpi) => (
          <Card key={kpi.label}>
            <CardContent className="p-6">
              <div className="flex justify-between items-start mb-4">
                <p className="text-sm text-muted-foreground">{kpi.label}</p>
                <kpi.icon className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
              </div>
              <p className="text-3xl font-bold">{kpi.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <Card>
          <CardHeader>
            <CardTitle>Daily registrations</CardTitle>
            <CardDescription>Last 30 days</CardDescription>
          </CardHeader>
          <CardContent className="h-[320px]">
            {stats.daily.length === 0 ? (
              <p className="text-sm text-muted-foreground">No registrations in the last 30 days.</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={stats.daily}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                  <XAxis dataKey="date" fontSize={12} tickFormatter={(d) => format(parseISO(d), 'MMM d')} />
                  <YAxis fontSize={12} allowDecimals={false} />
                  <Tooltip labelFormatter={(d) => format(parseISO(String(d)), 'MMM d, yyyy')} />
                  <Line type="monotone" dataKey="count" name="Registrations" stroke="hsl(var(--primary))" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Top events</CardTitle>
            <CardDescription>By registrations</CardDescription>
          </CardHeader>
          <CardContent className="h-[320px]">
            {stats.byEvent.length === 0 ? (
              <p className="text-sm text-muted-foreground">You have no events yet.</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats.byEvent.slice(0, 5)} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="hsl(var(--border))" />
                  <XAxis type="number" fontSize={12} allowDecimals={false} />
                  <YAxis dataKey="title" type="category" fontSize={12} width={120} tickFormatter={(t: string) => (t.length > 18 ? `${t.slice(0, 18)}…` : t)} />
                  <Tooltip />
                  <Bar dataKey="registrations" name="Registrations" fill="hsl(var(--primary))" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
