'use client';

import { useState } from 'react';
import { generateSocialMediaPosts } from '@/app/actions/event-insights';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { reasonOf } from '@/lib/reason';

const NETWORKS = ['X', 'LinkedIn', 'Instagram'];

export function SocialPostGenerator({ eventId }: { eventId: string }) {
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);
  const [posts, setPosts] = useState<string[]>([]);

  const write = async () => {
    setBusy(true);
    try {
      setPosts((await generateSocialMediaPosts(eventId)).slice(0, NETWORKS.length));
    } catch (error: any) {
      toast({ title: 'That did not work', description: reasonOf(error), variant: 'destructive' });
    }
    setBusy(false);
  };

  /** Opens the network with the text filled in. The organizer presses post. */
  const share = async (network: string, text: string) => {
    const link = `${window.location.origin}/events/${eventId}`;
    if (network === 'X') return window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(link)}`, '_blank', 'noopener');
    if (network === 'LinkedIn') return window.open(`https://www.linkedin.com/feed/?shareActive=true&text=${encodeURIComponent(`${text}\n\n${link}`)}`, '_blank', 'noopener');
    // Instagram has no share link for the web.
    await navigator.clipboard.writeText(`${text}\n\n${link}`);
    toast({ title: 'Text copied', description: 'Paste it into a new Instagram post.' });
  };

  return (
    <section className="rounded-xl border border-border bg-card p-5">
      <h2 className="text-title text-notion-ink">Social media posts</h2>
      {posts.length === 0 ? (
        <>
          <p className="mt-1 text-caption text-notion-ink-muted">AI writes a first draft for X, LinkedIn and Instagram. You change and post them.</p>
          <Button size="sm" variant="outline" className="mt-4" onClick={write} disabled={busy}>{busy ? 'Writing' : 'Write drafts'}</Button>
        </>
      ) : (
        <ul className="mt-4 space-y-5">
          {posts.map((post, i) => (
            <li key={NETWORKS[i]} className="space-y-2">
              <Textarea aria-label={`Post for ${NETWORKS[i]}`} rows={5} value={post} onChange={(e) => setPosts((all) => all.map((p, j) => (i === j ? e.target.value : p)))} />
              <Button size="sm" variant="outline" onClick={() => share(NETWORKS[i], post)}>{NETWORKS[i] === 'Instagram' ? 'Copy for Instagram' : `Open in ${NETWORKS[i]}`}</Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
