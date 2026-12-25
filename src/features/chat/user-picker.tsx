'use client';

import { useEffect, useState } from 'react';
import { searchUsers } from '@/app/actions/users';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Input } from '@/components/ui/input';
import { useDebounce } from '@/hooks/use-debounce';

interface UserPickerProps {
  onSelect: (userId: string, name: string) => void;
  excludeIds?: string[];
}

export function UserPicker({ onSelect, excludeIds = [] }: UserPickerProps) {
  const [query, setQuery] = useState('');
  const [state, setState] = useState<{ query: string; users: Awaited<ReturnType<typeof searchUsers>> } | 'failed' | null>(null);
  const search = useDebounce(query.trim(), 300);

  useEffect(() => {
    if (search.length < 2) return setState(null);
    let latest = true;
    searchUsers(search).then((users) => latest && setState({ query: search, users }), () => latest && setState('failed'));
    return () => { latest = false; };
  }, [search]);

  const users = state && state !== 'failed' ? state.users.filter((u) => !excludeIds.includes(u.id)) : [];
  const note = state === 'failed' ? 'The search did not work. Try again.' : !state ? 'Type at least two letters of a name.' : users.length === 0 ? 'Nobody found.' : null;

  return (
    <div>
      <Input type="search" aria-label="Search people" placeholder="Search people" value={query} onChange={(e) => setQuery(e.target.value)} />
      <div className="mt-2 max-h-64 overflow-y-auto" aria-live="polite">
        {note && <p className="py-3 text-body-sm text-notion-ink-muted">{note}</p>}
        {users.map((user) => (
          <button key={user.id} type="button" onClick={() => onSelect(user.id, user.name || 'Member')} className="flex w-full items-center gap-3 rounded-md p-2 text-left hover:bg-notion-sunken">
            <Avatar className="h-8 w-8"><AvatarImage src={user.image ?? undefined} alt="" /><AvatarFallback>{user.name?.charAt(0)}</AvatarFallback></Avatar>
            <span className="min-w-0"><span className="block truncate text-body-sm font-medium">{user.name}</span><span className="block text-xs capitalize text-notion-ink-muted">{user.role}</span></span>
          </button>
        ))}
      </div>
    </div>
  );
}
