'use client';

import { useCallback, useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { getEventBadgeData } from '@/app/actions/printable-badges';
import { EmptyState } from '@/components/shared/empty-state';
import { LoadError } from '@/components/shared/load-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { ROLE_LABELS, formatAttendeeSubtitle, type BadgeAttendeeData } from '@/core/utils/badge-generator';

const PER_SHEET = 6;

/** 95 by 90 mm. Fixed ink on white in both themes, because it is for paper. */
function BadgeCard({ badge }: { badge: BadgeAttendeeData }) {
  return (
    <div className="flex h-[90mm] w-[95mm] flex-col overflow-hidden border border-dashed border-[#B9B2A6] bg-white text-[#16120E]">
      <div className="flex justify-between gap-3 px-[6mm] pt-[6mm] text-[11px] leading-tight">
        <span className="line-clamp-2 font-medium">{badge.eventTitle}</span>
        <span className="shrink-0 font-mono">{badge.eventDate}</span>
      </div>
      <div className="flex min-h-0 flex-1 flex-col justify-center px-[6mm]">
        <p className={`line-clamp-2 break-words font-poster uppercase leading-[1.05] ${badge.name.length > 18 ? 'text-[30px]' : 'text-[40px]'}`}>{badge.name}</p>
        <p className="mt-1 line-clamp-1 text-[13px]">{formatAttendeeSubtitle(badge.designationOrDegree, badge.companyOrCollege)}</p>
      </div>
      <div className="flex items-end justify-between px-[6mm] pb-[5mm]">
        <span className={`px-2 py-1 text-[13px] font-medium ${badge.role === 'attendee' ? 'border border-[#16120E]' : 'bg-[#C8351C] text-white [print-color-adjust:exact]'}`}>{ROLE_LABELS[badge.role]}</span>
        <QRCodeSVG value={badge.qrPayload} size={76} level="M" />
      </div>
    </div>
  );
}

export function BadgePrintManager({ eventId }: { eventId: string }) {
  const [badges, setBadges] = useState<BadgeAttendeeData[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('all');

  const load = useCallback(async () => {
    setFailed(false);
    const result = await getEventBadgeData(eventId).catch(() => null);
    if (result?.success) setBadges(result.badges);
    else setFailed(true);
  }, [eventId]);
  useEffect(() => { load(); }, [load]);

  if (failed) return <LoadError what="the badges" onRetry={load} />;
  if (!badges) return <Skeleton className="h-96 rounded-xl" />;
  if (badges.length === 0) return <EmptyState title="Nobody is registered yet" description="Everyone with a ticket gets a badge here." />;

  const query = search.toLowerCase();
  const shown = badges.filter((b) => (role === 'all' || b.role === role) && [b.name, b.ticketNumber, b.companyOrCollege].some((t) => t?.toLowerCase().includes(query)));
  const sheets = Array.from({ length: Math.ceil(shown.length / PER_SHEET) }, (_, i) => shown.slice(i * PER_SHEET, (i + 1) * PER_SHEET));

  return (
    <>
      <style>{'@media print { @page { size: A4; margin: 10mm; } }'}</style>
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center print:hidden">
        <Input type="search" aria-label="Search people" placeholder="Name or company" value={search} onChange={(e) => setSearch(e.target.value)} className="sm:max-w-xs" />
        <Select value={role} onValueChange={setRole}>
          <SelectTrigger aria-label="Role" className="sm:w-44"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="all">Everyone</SelectItem>{Object.entries(ROLE_LABELS).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent>
        </Select>
        <Button className="sm:ml-auto" onClick={() => window.print()} disabled={shown.length === 0}>Print {shown.length} {shown.length === 1 ? 'badge' : 'badges'}</Button>
      </div>
      {shown.length === 0 && <p className="text-body-sm text-notion-ink-muted">Nobody matches.</p>}
      <div className="space-y-6 overflow-x-auto print:space-y-0 print:overflow-visible">
        {sheets.map((sheet, i) => (
          <div key={i} className="grid w-max grid-cols-[95mm_95mm] bg-white print:break-after-page print:last:break-after-auto">
            {sheet.map((badge) => <BadgeCard key={badge.id} badge={badge} />)}
          </div>
        ))}
      </div>
    </>
  );
}
