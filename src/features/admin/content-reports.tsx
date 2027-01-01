'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { formatDistanceToNow } from 'date-fns';
import { deletePost } from '@/app/actions/communities';
import { closeContentReport, listContentReports } from '@/app/actions/content-reports';
import { ConfirmButton } from '@/components/shared/confirm-button';
import { EmptyState } from '@/components/shared/empty-state';
import { LoadError } from '@/components/shared/load-error';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';

type Row = Awaited<ReturnType<typeof listContentReports>>[number];
const KIND: Record<string, string> = { post: 'Post', event: 'Event', person: 'Person' };

/** What people reported. Events are taken down under Events, people are banned under People. */
export function ContentReports() {
  const { toast } = useToast();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => {
    setFailed(false);
    listContentReports().then(setRows, () => setFailed(true));
  }, []);
  useEffect(load, [load]);

  const close = async (row: Row, remove = false) => {
    try {
      if (remove && !(await deletePost(row.targetId)).success) throw new Error();
      await closeContentReport(row.id);
      toast({ title: remove ? 'The post is deleted' : 'The report is closed' });
      load();
    } catch {
      toast({ title: 'That did not work', variant: 'destructive' });
    }
  };

  if (failed) return <LoadError what="the reports" onRetry={load} />;
  if (!rows) return <Skeleton className="h-64 rounded-xl" />;
  if (rows.length === 0) return <EmptyState title="No open reports" />;
  return (
    <ul className="divide-y divide-border rounded-xl border border-border bg-card">
      {rows.map((row) => (
        <li key={row.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
          <div className="min-w-0 flex-1">
            <p className="text-caption text-notion-ink-muted">{KIND[row.kind]}, reported by {row.reporter ?? 'a member'} {formatDistanceToNow(new Date(row.createdAt), { addSuffix: true })}</p>
            {row.label === null
              ? <p className="text-body-sm text-notion-ink-muted">Already deleted</p>
              : <Link href={row.href} className="line-clamp-2 text-body-sm font-medium text-notion-ink hover:underline hover:underline-offset-4">{row.label}</Link>}
            <p className="mt-1 whitespace-pre-wrap break-words text-body-sm text-notion-ink-secondary">{row.text}</p>
          </div>
          <div className="flex gap-2">
            {row.kind === 'post' && row.label !== null && <ConfirmButton size="sm" variant="outline" title="Delete this post?" description="It disappears for everyone, with its comments." action="Delete" onConfirm={() => close(row, true)}>Delete post</ConfirmButton>}
            <Button size="sm" variant="outline" onClick={() => close(row)}>Close report</Button>
          </div>
        </li>
      ))}
    </ul>
  );
}
