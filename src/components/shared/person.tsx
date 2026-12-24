import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';

/** Picture, name and one line below it. */
export function Person({ name, image, detail }: { name?: string | null; image?: string | null; detail?: React.ReactNode }) {
  const shown = name || 'No name yet';
  return (
    <div className="flex min-w-0 items-center gap-3">
      <Avatar className="h-9 w-9"><AvatarImage src={image ?? undefined} alt="" /><AvatarFallback>{shown[0].toUpperCase()}</AvatarFallback></Avatar>
      <div className="min-w-0">
        <p className="truncate text-body-sm font-medium text-notion-ink">{shown}</p>
        {detail && <p className="truncate text-caption text-notion-ink-muted">{detail}</p>}
      </div>
    </div>
  );
}
