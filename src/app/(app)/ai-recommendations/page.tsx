import Link from 'next/link';
import { format } from 'date-fns';
import { getRecommendations } from '@/app/actions/ai-recommendations';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

export const metadata = { title: 'For You | Eventra', description: 'Events, communities and people that match your interests.' };

export default async function ForYouPage() {
  const { events, communities, people } = await getRecommendations();

  return (
    <div className="space-y-12">
      <div className="space-y-2">
        <h1 className="text-4xl font-bold tracking-tight">For you</h1>
        <p className="text-muted-foreground">Picked from your interests. Add more in your profile for better matches.</p>
      </div>

      <Section title="Events" empty="There are no new events right now." isEmpty={events.length === 0}>
        {events.map((event) => (
          <Item key={event.id} href={`/events/${event.id}`} title={event.title} badge={event.category} detail={format(event.startDate, 'EEE d MMM, HH:mm')} reason={event.reason} />
        ))}
      </Section>

      <Section title="Communities" empty="You have joined every open community." isEmpty={communities.length === 0}>
        {communities.map((community) => (
          <Item key={community.id} href={`/community/${community.id}`} title={community.name} badge={community.category} reason={community.reason} />
        ))}
      </Section>

      <Section title="People" empty="There is nobody new to suggest." isEmpty={people.length === 0}>
        {people.map((person) => (
          <Card key={person.userId}>
            <CardContent className="flex items-center gap-4 p-6">
              <Avatar><AvatarImage src={person.image ?? undefined} alt="" /><AvatarFallback>{person.name[0]}</AvatarFallback></Avatar>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{person.name}</p>
                <p className="text-sm text-muted-foreground">{person.conversationStarter}</p>
              </div>
              <Button asChild variant="outline" size="sm"><Link href={`/profile/${person.userId}`}>View</Link></Button>
            </CardContent>
          </Card>
        ))}
      </Section>
    </div>
  );
}

function Section({ title, empty, isEmpty, children }: { title: string; empty: string; isEmpty: boolean; children: React.ReactNode }) {
  return (
    <section className="space-y-4">
      <h2 className="text-2xl font-semibold tracking-tight">{title}</h2>
      {isEmpty ? <p className="text-muted-foreground">{empty}</p> : <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">{children}</div>}
    </section>
  );
}

function Item({ href, title, badge, detail, reason }: { href: string; title: string; badge: string; detail?: string; reason: string }) {
  return (
    <Link href={href}>
      <Card className="h-full transition-colors hover:border-primary">
        <CardContent className="space-y-3 p-6">
          <Badge variant="secondary">{badge}</Badge>
          <p className="text-lg font-semibold leading-snug">{title}</p>
          {detail && <p className="text-sm">{detail}</p>}
          <p className="text-sm text-muted-foreground">{reason}</p>
        </CardContent>
      </Card>
    </Link>
  );
}
