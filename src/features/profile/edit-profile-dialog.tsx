'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { InterestPicker } from '@/components/shared/interest-picker';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useAuth } from '@/hooks/use-auth';
import { useToast } from '@/hooks/use-toast';
import { reasonOf } from '@/lib/reason';

export interface EditableProfile { name: string | null; bio: string | null; phone: string | null; interests: string | null }

export function EditProfileDialog({ profile }: { profile: EditableProfile }) {
  const router = useRouter();
  const { updateUser } = useAuth();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [interests, setInterests] = useState(() => (profile.interests ?? '').split(',').map((i) => i.trim()).filter(Boolean));

  const save = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const text = (key: string) => String(form.get(key) ?? '').trim();
    setSaving(true);
    try {
      await updateUser({ name: text('name'), bio: text('bio'), phone: text('phone'), interests: interests.join(', ') } as any);
      setOpen(false);
      router.refresh();
    } catch (error) {
      toast({ title: 'Your profile was not saved', description: reasonOf(error), variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button>Edit profile</Button></DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit profile</DialogTitle>
          <DialogDescription>Everyone signed in can see your name and bio. Your phone number stays private.</DialogDescription>
        </DialogHeader>
        <form id="edit-profile" onSubmit={save} className="space-y-4">
          <div className="space-y-1.5"><Label htmlFor="name">Name</Label><Input id="name" name="name" defaultValue={profile.name ?? ''} required maxLength={100} /></div>
          <div className="space-y-1.5"><Label htmlFor="bio">Bio</Label><Textarea id="bio" name="bio" defaultValue={profile.bio ?? ''} maxLength={500} placeholder="A sentence or two about you" /></div>
          <div className="space-y-1.5"><Label htmlFor="phone">Phone (optional)</Label><Input id="phone" name="phone" type="tel" defaultValue={profile.phone ?? ''} maxLength={30} /></div>
          <div className="space-y-2">
            <p className="text-body-sm font-medium">Interests</p>
            <InterestPicker value={interests} onChange={setInterests} />
          </div>
        </form>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
          <Button type="submit" form="edit-profile" disabled={saving}>{saving ? 'Saving' : 'Save'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
