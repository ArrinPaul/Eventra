'use client';

import { useCallback, useEffect, useState } from 'react';
import { format } from 'date-fns';
import { getEventIssues, updateIssueStatus } from '@/app/actions/issues';
import { EmptyState } from '@/components/shared/empty-state';
import { LoadError } from '@/components/shared/load-error';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useToast } from '@/hooks/use-toast';
import { ISSUE_CATEGORIES, ISSUE_STATUSES } from './issue-options';

type Issue = Awaited<ReturnType<typeof getEventIssues>>[number];
const isDone = (issue: Issue) => issue.status === 'resolved' || issue.status === 'closed';

export function IssueList({ eventId }: { eventId: string }) {
  const { toast } = useToast();
  const [issues, setIssues] = useState<Issue[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [view, setView] = useState('open');

  const load = useCallback(() => {
    setFailed(false);
    getEventIssues(eventId).then(setIssues).catch(() => setFailed(true));
  }, [eventId]);
  useEffect(load, [load]);

  const setStatus = async (issue: Issue, status: string) => {
    const result = await updateIssueStatus(issue.id, status).catch(() => null);
    if (result?.success) setIssues((all) => all!.map((i) => (i.id === issue.id ? { ...i, status } : i)));
    else toast({ title: 'The status was not saved', variant: 'destructive' });
  };

  if (failed) return <LoadError what="the reports" onRetry={load} />;
  if (!issues) return <Skeleton className="h-48 rounded-xl" />;
  if (issues.length === 0) return <EmptyState title="Nothing reported" description="Guests can report a problem from the event page. You see it here." />;
  const shown = issues.filter((issue) => isDone(issue) === (view === 'done'));

  return (
    <>
      <Tabs value={view} onValueChange={setView} className="mb-4">
        <TabsList><TabsTrigger value="open">Open ({issues.filter((i) => !isDone(i)).length})</TabsTrigger><TabsTrigger value="done">Done ({issues.filter(isDone).length})</TabsTrigger></TabsList>
      </Tabs>
      {shown.length === 0 ? <p className="text-body-sm text-notion-ink-muted">Nothing here.</p> : (
        <ul className="divide-y divide-border rounded-xl border border-border bg-card">
          {shown.map((issue) => (
            <li key={issue.id} className="flex flex-col gap-4 p-5 sm:flex-row sm:items-start">
              <div className="min-w-0 flex-1">
                <h2 className="text-title text-notion-ink">{issue.title}</h2>
                <p className="mt-0.5 text-caption text-notion-ink-muted">{ISSUE_CATEGORIES[issue.category] ?? issue.category}, {format(new Date(issue.createdAt), 'd MMM yyyy, HH:mm')}</p>
                <p className="mt-3 max-w-[68ch] whitespace-pre-wrap break-words text-body-sm text-notion-ink-secondary">{issue.description}</p>
                <p className="mt-3 text-caption text-notion-ink-muted">From {issue.reporterName}, <a className="underline underline-offset-4" href={`mailto:${issue.reporterEmail}?subject=${encodeURIComponent(issue.title)}`}>{issue.reporterEmail}</a></p>
              </div>
              <Select value={issue.status} onValueChange={(status) => setStatus(issue, status)}>
                <SelectTrigger aria-label="Status" className="sm:w-40"><SelectValue /></SelectTrigger>
                <SelectContent>{Object.entries(ISSUE_STATUSES).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent>
              </Select>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
