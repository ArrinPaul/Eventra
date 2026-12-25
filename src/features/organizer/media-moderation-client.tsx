'use client';

import { useCallback, useEffect, useState } from 'react';
import Image from 'next/image';
import { getPendingMedia, moderateMedia } from '@/app/actions/media';
import { EmptyState } from '@/components/shared/empty-state';
import { LoadError } from '@/components/shared/load-error';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';

type Photo = Awaited<ReturnType<typeof getPendingMedia>>[number];

export function MediaModerationClient({ eventId }: { eventId: string }) {
  const { toast } = useToast();
  const [photos, setPhotos] = useState<Photo[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(() => {
    setFailed(false);
    getPendingMedia(eventId).then(setPhotos).catch(() => setFailed(true));
  }, [eventId]);
  useEffect(load, [load]);

  const decide = async (id: string, action: 'approve' | 'reject') => {
    setBusy(id);
    try {
      await moderateMedia(id, action);
      setPhotos((all) => all!.filter((p) => p.id !== id));
      toast({ title: action === 'approve' ? 'Photo is on the event page' : 'Photo turned down' });
    } catch {
      toast({ title: 'That did not work', variant: 'destructive' });
    }
    setBusy(null);
  };

  if (failed) return <LoadError what="the photos" onRetry={load} />;
  if (!photos) return <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="aspect-square rounded-xl" />)}</div>;
  if (photos.length === 0) return <EmptyState title="No photos to check" description="When a guest adds a photo, it waits here for you." />;

  return (
    <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {photos.map((photo) => (
        <li key={photo.id} className="overflow-hidden rounded-xl border border-border bg-card">
          <a href={photo.url} target="_blank" rel="noopener noreferrer" className="relative block aspect-[4/3] bg-muted">
            <Image src={photo.url} alt={photo.caption || `Photo from ${photo.author.name || 'a guest'}`} fill sizes="(min-width: 1024px) 33vw, 100vw" className="object-cover" />
          </a>
          <div className="p-4">
            {photo.caption && <p className="mb-1 text-body-sm text-notion-ink">{photo.caption}</p>}
            <p className="truncate text-caption text-notion-ink-muted">From {photo.author.name || photo.author.email}</p>
            <div className="mt-4 flex gap-2">
              <Button size="sm" className="flex-1" disabled={busy !== null} onClick={() => decide(photo.id, 'approve')}>Approve</Button>
              <Button size="sm" variant="outline" className="flex-1" disabled={busy !== null} onClick={() => decide(photo.id, 'reject')}>Turn down</Button>
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}
