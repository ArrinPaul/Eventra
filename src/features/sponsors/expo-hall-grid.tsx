'use client';

import { EmptyState } from '@/components/shared/empty-state';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { sortSponsorsByTier, tierLabel } from '@/core/utils/sponsors';
import { SponsorBoothDialog, type SponsorBoothData } from './sponsor-booth-dialog';

export function ExpoHallGrid({ sponsors }: { sponsors: SponsorBoothData[] }) {
  if (sponsors.length === 0) return <EmptyState title="No sponsors yet" />;
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {sortSponsorsByTier(sponsors).map((sponsor) => (
        <li key={sponsor.id} className="flex flex-col rounded-xl border border-border bg-card p-4">
          <div className="flex items-center gap-3">
            <Avatar className="h-10 w-10 rounded-md">
              <AvatarImage src={sponsor.logoUrl ?? undefined} alt="" className="object-contain" />
              <AvatarFallback className="rounded-md">{sponsor.name.charAt(0)}</AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <h3 className="truncate text-title text-notion-ink">{sponsor.name}</h3>
              <p className="text-caption text-notion-ink-muted">{tierLabel(sponsor.tier)}{sponsor.boothNumber ? `, booth ${sponsor.boothNumber}` : ''}</p>
            </div>
          </div>
          {sponsor.description && <p className="mt-3 line-clamp-3 text-body-sm text-notion-ink-secondary">{sponsor.description}</p>}
          {sponsor.promoOffer && <p className="mt-3 border-l-2 border-brand pl-3 text-body-sm text-notion-ink">{sponsor.promoOffer}</p>}
          <div className="mt-auto pt-4">
            <SponsorBoothDialog sponsor={sponsor} trigger={<Button size="sm" variant="outline">See more</Button>} />
          </div>
        </li>
      ))}
    </ul>
  );
}
