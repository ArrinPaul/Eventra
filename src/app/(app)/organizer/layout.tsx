'use client';

import { OrganizerSidebar } from '@/components/layout/organizer-sidebar';

export default function OrganizerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen">
      <OrganizerSidebar />
      <main className="md:ml-[280px] min-h-screen overflow-y-auto pt-14 md:pt-0 transition-[margin] duration-300">
        {children}
      </main>
    </div>
  );
}

