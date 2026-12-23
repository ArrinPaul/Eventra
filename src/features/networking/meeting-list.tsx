import { format } from 'date-fns';
import { cancelMeeting, respondToMeeting, type getUserMeetings } from '@/app/actions/meetings';
import { EmptyState } from '@/components/shared/empty-state';
import { Button } from '@/components/ui/button';

type Meeting = Awaited<ReturnType<typeof getUserMeetings>>['meetings'][number];

interface MeetingListProps {
  userId: string;
  meetings: Meeting[];
  busy: boolean;
  run: (action: Promise<{ success: boolean; error?: string }>, failed: string) => void;
}

/** "In person at …" or a link that opens the call. */
function Place({ meeting }: { meeting: Meeting }) {
  const place = meeting.locationDetails ?? '';
  return /^https:\/\//i.test(place) ? (
    <a href={place} target="_blank" rel="noopener noreferrer" className="underline decoration-input underline-offset-4 hover:decoration-notion-ink">Join the call</a>
  ) : (
    <>{place}</>
  );
}

export function MeetingList({ userId, meetings, busy, run }: MeetingListProps) {
  const open = meetings.filter((m) => ['pending', 'accepted'].includes(m.status) && new Date(m.endTime) > new Date()).sort((a, b) => +new Date(a.startTime) - +new Date(b.startTime));
  if (open.length === 0) return <EmptyState title="No meetings yet" description='Choose "Meet" next to one of your connections to ask them.' />;

  return (
    <ul className="divide-y divide-border rounded-xl border border-border bg-card">
      {open.map((meeting) => {
        const mine = meeting.requesterId === userId;
        const other = mine ? meeting.recipient : meeting.requester;
        return (
          <li key={meeting.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
            <p className="shrink-0 font-mono text-caption text-notion-ink-secondary sm:w-36">{format(new Date(meeting.startTime), 'EEE d MMM, HH:mm')}</p>
            <div className="min-w-0 flex-1">
              <p className="text-body-sm font-medium text-notion-ink">{meeting.title}</p>
              <p className="text-caption text-notion-ink-muted">With {other?.name ?? 'a member'}, {meeting.durationMinutes} minutes, <Place meeting={meeting} /></p>
              {meeting.message && <p className="mt-1 text-caption text-notion-ink-secondary">{meeting.message}</p>}
            </div>
            <div className="flex shrink-0 items-center gap-1">
              {meeting.status === 'pending' && !mine ? (
                <>
                  <Button size="sm" disabled={busy} onClick={() => run(respondToMeeting(meeting.id, 'accept'), 'It was not accepted')}>Accept</Button>
                  <Button size="sm" variant="ghost" disabled={busy} onClick={() => run(respondToMeeting(meeting.id, 'decline'), 'It was not declined')}>Decline</Button>
                </>
              ) : (
                <>
                  <span className="text-caption text-notion-ink-muted">{meeting.status === 'accepted' ? 'Confirmed' : 'Waiting for an answer'}</span>
                  <Button size="sm" variant="ghost" disabled={busy} onClick={() => run(cancelMeeting(meeting.id), 'It was not cancelled')}>Cancel</Button>
                </>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
