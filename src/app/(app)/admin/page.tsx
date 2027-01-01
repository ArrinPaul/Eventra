import type { Metadata } from 'next';
import { PageHeader } from '@/components/layout/page-header';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { AdminNumbers } from '@/features/admin/admin-numbers';
import { ContentReports } from '@/features/admin/content-reports';
import { EventModeration } from '@/features/admin/event-moderation';
import { EventScraperTool } from '@/features/admin/event-scraper-tool';
import { SystemSettings } from '@/features/admin/system-settings';
import { UserManagement } from '@/features/admin/user-management';
import { requirePermissionOrRedirect } from '@/lib/auth-utils';

export const metadata: Metadata = { title: 'Admin' };

export default async function AdminPage() {
  await requirePermissionOrRedirect('manage_platform');
  return (
    <>
      <PageHeader title="Admin" description="People, events and settings for all of Eventra" />
      <Tabs defaultValue="numbers">
        <TabsList>
          <TabsTrigger value="numbers">Numbers</TabsTrigger>
          <TabsTrigger value="people">People</TabsTrigger>
          <TabsTrigger value="events">Events</TabsTrigger>
          <TabsTrigger value="reports">Reports</TabsTrigger>
          <TabsTrigger value="import">Import</TabsTrigger>
          <TabsTrigger value="settings">Settings</TabsTrigger>
        </TabsList>
        <TabsContent value="numbers"><AdminNumbers /></TabsContent>
        <TabsContent value="people"><UserManagement /></TabsContent>
        <TabsContent value="events"><EventModeration /></TabsContent>
        <TabsContent value="reports"><ContentReports /></TabsContent>
        <TabsContent value="import"><EventScraperTool /></TabsContent>
        <TabsContent value="settings"><SystemSettings /></TabsContent>
      </Tabs>
    </>
  );
}
