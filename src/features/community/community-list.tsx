'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createCommunity, type CommunityListItem } from '@/app/actions/communities';
import { PageHeader } from '@/components/layout/page-header';
import { EmptyState } from '@/components/shared/empty-state';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';

function NewCommunity() {
  const router = useRouter();
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);

  const create = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setBusy(true);
    const result: any = await createCommunity({ name: String(form.get('name')).trim(), category: String(form.get('category')).trim(), description: String(form.get('description')).trim(), isPrivate: form.get('private') === 'on' }).catch(() => null);
    setBusy(false);
    const id = result?.community?.id ?? result?.id;
    if (id) router.push(`/community/${id}`);
    else toast({ title: 'The community was not created', description: typeof result?.error === 'string' ? result.error : undefined, variant: 'destructive' });
  };

  return (
    <Dialog>
      <DialogTrigger asChild><Button>New community</Button></DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>New community</DialogTitle>
          <DialogDescription>A place to post between events. You run it.</DialogDescription>
        </DialogHeader>
        <form id="community" onSubmit={create} className="space-y-4">
          <div className="space-y-1.5"><Label htmlFor="name">Name</Label><Input id="name" name="name" required minLength={3} maxLength={50} /></div>
          <div className="space-y-1.5"><Label htmlFor="category">Topic</Label><Input id="category" name="category" required maxLength={40} placeholder="Robotics" /></div>
          <div className="space-y-1.5"><Label htmlFor="description">What is it about?</Label><Textarea id="description" name="description" required minLength={10} maxLength={500} /></div>
          <label htmlFor="private" className="flex items-center gap-2 text-body-sm"><Checkbox id="private" name="private" /> Private: people ask to join, and only members see posts</label>
        </form>
        <DialogFooter><Button type="submit" form="community" disabled={busy}>{busy ? 'Creating' : 'Create'}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function CommunityList({ communities, mine }: { communities: CommunityListItem[]; mine: string[] }) {
  const [search, setSearch] = useState('');
  const query = search.trim().toLowerCase();
  const shown = communities
    .filter((c) => [c.name, c.category, c.description].some((text) => text.toLowerCase().includes(query)))
    .sort((a, b) => Number(mine.includes(b.id)) - Number(mine.includes(a.id)));

  return (
    <>
      <PageHeader title="Communities" description="Groups that keep talking after the event"><NewCommunity /></PageHeader>
      <Input type="search" aria-label="Search communities" placeholder="Search by name or topic" value={search} onChange={(e) => setSearch(e.target.value)} className="mb-5 max-w-sm" />
      {shown.length === 0 ? (
        <EmptyState title={query ? 'No community matches' : 'No communities yet'} description={query ? undefined : 'Start the first one.'} />
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {shown.map((c) => (
            <li key={c.id}>
              <Link href={`/community/${c.id}`} className="flex h-full flex-col rounded-xl border border-border bg-card p-4 hover:border-input">
                <span className="flex items-center gap-2 text-title text-notion-ink"><span className="truncate">{c.name}</span>{mine.includes(c.id) && <Badge variant="success">Joined</Badge>}</span>
                <span className="mt-1 line-clamp-2 text-body-sm text-notion-ink-secondary">{c.description}</span>
                <span className="mt-auto pt-3 text-caption text-notion-ink-muted">{c.category}, {c.memberCount} {c.memberCount === 1 ? 'member' : 'members'}{c.isPrivate && ', private'}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
