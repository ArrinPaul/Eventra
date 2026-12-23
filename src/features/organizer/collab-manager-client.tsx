'use client';

import React from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { StaffManagerClient } from './staff-manager-client';
import { GuestListManagerClient } from './guest-list-manager-client';
import { ShieldCheck, UserCheck, ArrowLeft, BadgeCheck } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useRouter } from 'next/navigation';

interface CollabManagerProps {
  eventId: string;
  eventTitle: string;
}

export function CollabManagerClient({ eventId, eventTitle }: CollabManagerProps) {
  const router = useRouter();

  return (
    <div className="w-full max-w-6xl mx-auto space-y-8 pb-24 px-6 md:px-10">
      {/* HEADER SECTION */}
      <header className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6 border-b border-notion-hairline pb-10">
        <div className="space-y-3 text-left">
           <div className="flex items-center gap-2">
              <Badge variant="outline" className="bg-notion-canvas border-notion-hairline text-notion-ink-faint font-semibold px-3 py-0.5 rounded-md shadow-sm text-xs">
                Team operations
              </Badge>
           </div>
           <h1 className="text-h1 font-display font-semibold text-notion-ink">
             Collaboration <span className="text-notion-primary">Hub.</span>
           </h1>
           <p className="text-lg text-notion-ink-muted font-medium max-w-2xl leading-relaxed">
             Orchestrate your team and synchronize the guest list for <span className="text-notion-ink font-semibold">{eventTitle}</span>.
           </p>
        </div>
        <Button variant="outline" onClick={() => router.back()} className="rounded-xl h-11 px-6 font-semibold text-xs gap-2 border-notion-hairline hover:bg-notion-surface shadow-sm transition-colors">
           <ArrowLeft className="w-4 h-4" /> Back to dashboard
        </Button>
      </header>

      <Tabs defaultValue="staff" className="space-y-8">
        <TabsList className="bg-muted/30 p-1.5 rounded-2xl border border-notion-hairline w-fit">
          <TabsTrigger value="staff" className="rounded-xl px-8 py-2 text-xs font-semibold data-[state=active]:bg-notion-surface data-[state=active]:shadow-sm data-[state=active]:text-primary transition-colors">
            <ShieldCheck className="w-3.5 h-3.5 mr-2" /> Event staff
          </TabsTrigger>
          <TabsTrigger value="guests" className="rounded-xl px-8 py-2 text-xs font-semibold data-[state=active]:bg-notion-surface data-[state=active]:shadow-sm data-[state=active]:text-primary transition-colors">
            <UserCheck className="w-3.5 h-3.5 mr-2" /> Guest sync
          </TabsTrigger>
        </TabsList>

        <TabsContent value="staff" className="m-0 focus:outline-none">
          <div className="bg-card rounded-xl border border-notion-hairline shadow-notion-soft overflow-hidden">
             <div className="p-6 border-b border-notion-hairline bg-notion-canvas-soft/30 flex items-center justify-between">
                <div className="space-y-1">
                   <h3 className="text-xl font-semibold text-notion-ink">Active personnel</h3>
                   <p className="text-sm font-medium text-notion-ink-muted text-xs">Permission nodes currently online</p>
                </div>
                <Badge className="bg-data-positive-soft text-data-positive border-none px-3 py-1 font-semibold text-xs">
                   System nominal
                </Badge>
             </div>
             <div className="p-6">
                <StaffManagerClient eventId={eventId} eventTitle={eventTitle} />
             </div>
          </div>
        </TabsContent>

        <TabsContent value="guests" className="m-0 focus:outline-none">
          <div className="bg-card rounded-xl border border-notion-hairline shadow-notion-soft overflow-hidden">
             <div className="p-6 border-b border-notion-hairline bg-notion-canvas-soft/30 flex items-center justify-between">
                <div className="space-y-1">
                   <h3 className="text-xl font-semibold text-notion-ink">Guest list synchronization</h3>
                   <p className="text-sm font-medium text-notion-ink-muted text-xs">Upload and validate attendee access tokens</p>
                </div>
                <div className="flex gap-1">
                   {[1, 2, 3].map(i => <div key={i} className="w-1 h-3 rounded-full bg-notion-primary/20" style={{ animationDelay: `${i * 200}ms` }} />)}
                </div>
             </div>
             <div className="p-6">
                <GuestListManagerClient eventId={eventId} eventTitle={eventTitle} />
             </div>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
