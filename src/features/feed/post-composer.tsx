'use client';

import { useRef, useState } from 'react';
import { createPost } from '@/app/actions/communities';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { useStorage } from '@/lib/storage';
import { reasonOf } from '@/lib/reason';

export function PostComposer({ communities, onPosted }: { communities: { id: string; name: string }[]; onPosted: () => void }) {
  const { toast } = useToast();
  const { uploadFile } = useStorage();
  const picker = useRef<HTMLInputElement>(null);
  const [communityId, setCommunityId] = useState(communities[0]?.id);
  const [content, setContent] = useState('');
  const [image, setImage] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);

  const post = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const result = await createPost({ content: content.trim(), communityId, imageUrl: image ? await uploadFile(image) : '' });
      if (!result.success) throw new Error();
      setContent('');
      setImage(null);
      onPosted();
    } catch (error) {
      toast({ title: 'The post was not added', description: reasonOf(error), variant: 'destructive' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={post} className="rounded-xl border border-border bg-card p-4">
      <Textarea aria-label="New post" placeholder="Share something" value={content} onChange={(e) => setContent(e.target.value)} maxLength={2000} className="min-h-16 border-0 p-0 focus-visible:ring-0" />
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {communities.length > 1 && (
          <Select value={communityId} onValueChange={setCommunityId}>
            <SelectTrigger aria-label="Post in" className="h-8 w-48"><SelectValue /></SelectTrigger>
            <SelectContent>{communities.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
          </Select>
        )}
        <input ref={picker} type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="hidden" onChange={(e) => { setImage(e.target.files?.[0] ?? null); e.target.value = ''; }} />
        <Button type="button" size="sm" variant="ghost" onClick={() => (image ? setImage(null) : picker.current?.click())}>{image ? `Remove ${image.name.slice(0, 24)}` : 'Add a picture'}</Button>
        <Button type="submit" size="sm" className="ml-auto" disabled={busy || !content.trim()}>{busy ? 'Posting' : 'Post'}</Button>
      </div>
    </form>
  );
}
