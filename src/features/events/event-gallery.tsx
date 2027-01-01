'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import { format } from 'date-fns';
import { getEventGallery, moderateMedia, trackMediaEngagement, uploadEventMedia } from '@/app/actions/media';
import { EmptyState } from '@/components/shared/empty-state';
import { LoadError } from '@/components/shared/load-error';
import { SocialShareButton } from '@/components/shared/social-share-button';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { useAuth } from '@/hooks/use-auth';
import { useToast } from '@/hooks/use-toast';
import { useStorage } from '@/lib/storage';
import { reasonOf } from '@/lib/reason';

type Photo = Awaited<ReturnType<typeof getEventGallery>>[number];

export function EventGallery({ eventId, isRegistered, isStaff }: { eventId: string; isRegistered: boolean; isStaff?: boolean }) {
  const { user } = useAuth();
  const { toast } = useToast();
  const { uploadFile } = useStorage();
  const picker = useRef<HTMLInputElement>(null);
  const [photos, setPhotos] = useState<Photo[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState<Photo | null>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [caption, setCaption] = useState('');
  const [uploading, setUploading] = useState(false);
  const canAdd = isRegistered || isStaff;

  const load = useCallback(async () => {
    setFailed(false);
    try {
      setPhotos(await getEventGallery(eventId));
    } catch {
      setFailed(true);
    }
  }, [eventId]);
  useEffect(() => { load(); }, [load]);

  const previews = useMemo(() => files.map((file) => URL.createObjectURL(file)), [files]);
  useEffect(() => () => previews.forEach((url) => URL.revokeObjectURL(url)), [previews]);

  const upload = async () => {
    setUploading(true);
    try {
      for (const file of files) {
        const url = await uploadFile(file);
        await uploadEventMedia({ eventId, url, storageId: url, caption });
      }
      toast({ title: isStaff ? 'Photos added' : 'Photos sent', description: isStaff ? undefined : 'They show up after an organizer approves them.' });
      setFiles([]);
      setCaption('');
      load();
    } catch (error) {
      toast({ title: 'The photos were not added', description: reasonOf(error), variant: 'destructive' });
    } finally {
      setUploading(false);
    }
  };

  const remove = async (photo: Photo) => {
    try {
      await moderateMedia(photo.id, 'reject');
      setPhotos((old) => old?.filter((p) => p.id !== photo.id) ?? null);
      setOpen(null);
    } catch {
      toast({ title: 'The photo was not removed', variant: 'destructive' });
    }
  };

  return (
    <div id="photos" className="space-y-4">
      {canAdd && (
        <>
          <input ref={picker} type="file" accept="image/*" multiple className="hidden" onChange={(e) => { setFiles(Array.from(e.target.files ?? [])); e.target.value = ''; }} />
          <Button size="sm" variant="outline" onClick={() => picker.current?.click()}>Add photos</Button>
        </>
      )}

      {failed ? (
        <LoadError what="photos" onRetry={load} />
      ) : !photos ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="aspect-square" />)}</div>
      ) : photos.length === 0 ? (
        <EmptyState title="No photos yet" description={canAdd ? 'Add the first one.' : 'People who go can add theirs.'} />
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {photos.map((photo) => (
            <li key={photo.id}>
              <button
                type="button"
                onClick={() => { setOpen(photo); trackMediaEngagement(photo.id, 'view').catch(() => {}); }}
                className="relative block aspect-square w-full overflow-hidden rounded-lg bg-notion-sunken"
              >
                <Image src={photo.url} alt={photo.caption || `Photo by ${photo.author.name ?? 'a guest'}`} fill sizes="(min-width: 640px) 260px, 50vw" className="object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <Dialog open={!!open} onOpenChange={() => setOpen(null)}>
        <DialogContent className="max-w-3xl">
          {open && (
            <>
              <DialogHeader>
                <DialogTitle>{open.caption || 'Photo'}</DialogTitle>
                <DialogDescription>{open.author.name}, {format(new Date(open.createdAt), 'd MMM yyyy')}</DialogDescription>
              </DialogHeader>
              <div className="relative h-[60vh] rounded-lg bg-notion-sunken">
                <Image src={open.url} alt={open.caption || 'Photo from the event'} fill className="object-contain" />
              </div>
              <DialogFooter>
                {(user?.id === open.author.id || isStaff) && <Button variant="ghost" onClick={() => remove(open)}>Remove</Button>}
                <SocialShareButton event={{ title: 'A photo from the event', url: window.location.href, description: open.caption ?? '' }} />
                <Button asChild>
                  <a href={open.url} target="_blank" rel="noopener noreferrer" onClick={() => { trackMediaEngagement(open.id, 'download').catch(() => {}); }}>Open full size</a>
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={files.length > 0} onOpenChange={() => setFiles([])}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Add {files.length === 1 ? 'a photo' : `${files.length} photos`}</DialogTitle>
            {!isStaff && <DialogDescription>An organizer checks them first.</DialogDescription>}
          </DialogHeader>
          <div className="grid grid-cols-4 gap-2">
            {previews.map((url) => <div key={url} className="relative aspect-square overflow-hidden rounded-md"><Image src={url} alt="" fill className="object-cover" /></div>)}
          </div>
          <Textarea aria-label="Caption" placeholder="What is in the picture? (optional)" value={caption} onChange={(e) => setCaption(e.target.value)} maxLength={300} />
          <DialogFooter>
            <Button variant="ghost" onClick={() => setFiles([])}>Cancel</Button>
            <Button onClick={upload} disabled={uploading}>{uploading ? 'Uploading' : 'Upload'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
