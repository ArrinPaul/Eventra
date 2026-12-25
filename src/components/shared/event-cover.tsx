'use client';

import { useState } from 'react';
import Image from 'next/image';
import { format } from 'date-fns';
import { cn } from '@/core/utils/utils';

const POSTERS = ['bg-[#1E3A2B] text-[#F0E6D2]', 'bg-[#EBB23C] text-[#16120E]', 'bg-[#C8351C] text-[#FFF8EC]', 'bg-[#EADFC8] text-[#16120E]', 'bg-[#24201B] text-[#EBB23C]'];

interface EventCoverProps {
  event: { title: string; imageUrl?: string | null; startDate: Date | string | number; category?: string | null };
  className?: string;
  priority?: boolean;
}

/** The event's picture, or a small date poster when it has none or the link is broken. */
export function EventCover({ event, className, priority }: EventCoverProps) {
  const [broken, setBroken] = useState(false);
  const date = new Date(event.startDate);
  const tone = POSTERS[[...(event.category || event.title)].reduce((sum, c) => sum + c.charCodeAt(0), 0) % POSTERS.length];
  const picture = event.imageUrl && !broken;
  return (
    <div className={cn('relative flex items-end justify-between overflow-hidden p-4 [container-type:size]', picture ? 'bg-notion-sunken' : tone, className)}>
      {picture ? (
        <Image src={event.imageUrl!} alt="" fill priority={priority} sizes="(min-width: 1024px) 400px, 100vw" className="object-cover" onError={() => setBroken(true)}
          // A picture that fails before the page is interactive never reports it.
          ref={(img) => { if (img?.complete && img.naturalWidth === 0) setBroken(true); }} />
      ) : (
        <>
          <span aria-hidden="true" className="font-poster text-[min(72cqh,40cqw)] leading-[0.86]">{format(date, 'd')}</span>
          <span aria-hidden="true" className="font-poster text-[min(20cqh,12cqw)] uppercase leading-none">{format(date, 'MMM')}</span>
        </>
      )}
    </div>
  );
}
