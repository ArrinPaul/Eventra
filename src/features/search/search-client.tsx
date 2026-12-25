'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { format } from 'date-fns';
import { Search } from 'lucide-react';
import { globalSearch } from '@/app/actions/search';
import { PageHeader } from '@/components/layout/page-header';
import { EmptyState } from '@/components/shared/empty-state';
import { Input } from '@/components/ui/input';
import { useDebounce } from '@/hooks/use-debounce';

type Results = Awaited<ReturnType<typeof globalSearch>>;

export function SearchClient() {
  const [text, setText] = useState('');
  const query = useDebounce(text.trim(), 300);
  const [state, setState] = useState<{ query: string; results: Results | null } | null>(null);

  useEffect(() => {
    if (query.length < 2) return setState(null);
    let latest = true;
    globalSearch(query).then((results) => latest && setState({ query, results }), () => latest && setState({ query, results: null }));
    return () => { latest = false; };
  }, [query]);

  const results = state?.results;
  const groups = results
    ? [
        { title: 'Events', rows: results.events.map((e: any) => ({ id: e.id, href: `/events/${e.id}`, name: e.title, note: `${format(new Date(e.startDate), 'EEE d MMM yyyy')}, ${e.category}` })) },
        { title: 'People', rows: results.users.map((u: any) => ({ id: u.id, href: `/profile/${u.id}`, name: u.name ?? 'Member', note: u.bio || u.interests || u.role })) },
        { title: 'Communities', rows: results.communities.map((c: any) => ({ id: c.id, href: `/community/${c.id}`, name: c.name, note: c.description })) },
      ].filter((group) => group.rows.length > 0)
    : [];

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Search" />
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-notion-ink-faint" strokeWidth={1.5} />
        <Input autoFocus type="search" aria-label="Search events, people and communities" placeholder="Events, people and communities" value={text} onChange={(e) => setText(e.target.value)} className="h-11 pl-9" />
      </div>
      <div className="mt-6 space-y-8" aria-live="polite">
        {query.length >= 2 && state?.query !== query && <p role="status" className="text-body-sm text-notion-ink-muted">Searching</p>}
        {state && !results && <EmptyState title="The search did not work" description="Check your internet and try again." />}
        {results && groups.length === 0 && <EmptyState title={`Nothing found for "${state.query}"`} description="Try a shorter or different word." />}
        {groups.map((group) => (
          <section key={group.title}>
            <h2 className="mb-2 text-title text-notion-ink">{group.title}</h2>
            <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
              {group.rows.map((row) => (
                <li key={row.id}>
                  <Link href={row.href} className="block px-4 py-3 hover:bg-notion-sunken">
                    <span className="block truncate text-body-sm font-medium text-notion-ink">{row.name}</span>
                    <span className="block truncate text-caption text-notion-ink-muted">{row.note}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
