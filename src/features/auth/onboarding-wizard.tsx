'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { InterestPicker } from '@/components/shared/interest-picker';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { cn, getErrorMessage } from '@/core/utils/utils';
import { useAuth } from '@/hooks/use-auth';
import { useToast } from '@/hooks/use-toast';
import { useStorage } from '@/lib/storage';

const TYPES = {
  student: { label: 'I study', hint: 'Go to events' },
  professional: { label: 'I work', hint: 'Go to events' },
  organizer: { label: 'I run events', hint: 'Create events and go to them' },
};
type UserType = keyof typeof TYPES;

/** What we ask each kind of person. The keys are the fields of the profile. */
const FIELDS: Record<UserType, { key: string; label: string; optional?: boolean; type?: string }[]> = {
  student: [{ key: 'college', label: 'Where do you study?' }],
  professional: [{ key: 'company', label: 'Where do you work?' }, { key: 'designation', label: 'What do you do?' }, { key: 'country', label: 'Country' }],
  organizer: [{ key: 'organizationName', label: 'Organization or group' }, { key: 'designation', label: 'Your role there' }, { key: 'website', label: 'Website', optional: true, type: 'url' }],
};

export function OnboardingWizard({ name: knownName }: { name: string }) {
  const router = useRouter();
  const { toast } = useToast();
  const { updateUser } = useAuth();
  const { uploadFile } = useStorage();
  const file = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState<1 | 2>(1);
  const [name, setName] = useState(knownName);
  const [bio, setBio] = useState('');
  const [image, setImage] = useState<string | null>(null);
  const [type, setType] = useState<UserType>('student');
  const [details, setDetails] = useState<Record<string, string>>({});
  const [degree, setDegree] = useState('ug');
  const [year, setYear] = useState('1');
  const [interests, setInterests] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const upload = async (chosen?: File) => {
    if (!chosen) return;
    setBusy(true);
    try {
      setImage(await uploadFile(chosen));
    } catch (error) {
      toast({ title: 'The picture was not uploaded', description: getErrorMessage(error), variant: 'destructive' });
    }
    setBusy(false);
  };

  const finish = async () => {
    setBusy(true);
    try {
      await updateUser({
        name: name.trim(),
        bio: bio.trim(),
        ...(image ? { image } : {}),
        role: type,
        ...Object.fromEntries(FIELDS[type].map(({ key }) => [key, details[key]?.trim() ?? ''])),
        ...(type === 'student' ? { degree, year: Number(year) } : {}),
        interests: interests.join(', '),
        onboardingCompleted: true,
      } as any);
      router.push(type === 'organizer' ? '/organizer' : '/home');
    } catch (error) {
      toast({ title: 'Your profile was not saved', description: getErrorMessage(error), variant: 'destructive' });
      setBusy(false);
    }
  };

  return (
    <>
      <p className="mt-10 font-mono text-caption text-notion-ink-muted">Step {step} of 2</p>
      {step === 1 ? (
        <form onSubmit={(e) => { e.preventDefault(); setStep(2); }} className="mt-2 space-y-6">
          <h1 className="text-h1 text-notion-ink">Who are you?</h1>

          <div className="flex items-center gap-4">
            <Avatar className="h-16 w-16"><AvatarImage src={image ?? undefined} alt="" /><AvatarFallback className="text-h3">{name.trim()[0]?.toUpperCase() ?? '?'}</AvatarFallback></Avatar>
            <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => file.current?.click()}>{busy ? 'Uploading' : image ? 'Change picture' : 'Add a picture'}</Button>
            <input ref={file} type="file" accept="image/*" className="hidden" onChange={(e) => upload(e.target.files?.[0])} />
          </div>

          <div className="space-y-1.5"><Label htmlFor="name">Name</Label><Input id="name" autoComplete="name" required minLength={2} maxLength={100} value={name} onChange={(e) => setName(e.target.value)} /><p className="text-caption text-notion-ink-muted">It is printed on your badge and your certificates.</p></div>

          <fieldset>
            <legend className="mb-2 text-body-sm font-medium">What do you do?</legend>
            <div className="grid gap-2 sm:grid-cols-3">
              {Object.entries(TYPES).map(([value, { label, hint }]) => (
                <label key={value} className={cn('cursor-pointer rounded-lg border p-3 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring', type === value ? 'border-notion-ink bg-accent' : 'border-border bg-card hover:border-input')}>
                  <input type="radio" name="type" className="sr-only" checked={type === value} onChange={() => setType(value as UserType)} />
                  <span className="block text-body-sm font-medium text-notion-ink">{label}</span>
                  <span className="text-caption text-notion-ink-muted">{hint}</span>
                </label>
              ))}
            </div>
          </fieldset>

          {FIELDS[type].map((field) => (
            <div key={`${type}-${field.key}`} className="space-y-1.5">
              <Label htmlFor={field.key}>{field.label}{field.optional && <span className="font-normal text-notion-ink-muted"> (optional)</span>}</Label>
              <Input id={field.key} type={field.type} required={!field.optional} maxLength={200} placeholder={field.type === 'url' ? 'https://' : undefined} value={details[field.key] ?? ''} onChange={(e) => setDetails({ ...details, [field.key]: e.target.value })} />
            </div>
          ))}
          {type === 'student' && (
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5"><Label htmlFor="degree">Degree</Label><Select value={degree} onValueChange={setDegree}><SelectTrigger id="degree"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="ug">Undergraduate</SelectItem><SelectItem value="pg">Postgraduate</SelectItem></SelectContent></Select></div>
              <div className="space-y-1.5"><Label htmlFor="year">Year</Label><Select value={year} onValueChange={setYear}><SelectTrigger id="year"><SelectValue /></SelectTrigger><SelectContent>{['1', '2', '3', '4', '5'].map((y) => <SelectItem key={y} value={y}>{y}</SelectItem>)}</SelectContent></Select></div>
            </div>
          )}
          <div className="space-y-1.5"><Label htmlFor="bio">About you <span className="font-normal text-notion-ink-muted">(optional)</span></Label><Textarea id="bio" rows={3} maxLength={200} value={bio} onChange={(e) => setBio(e.target.value)} /></div>
          <Button type="submit" size="lg" disabled={busy || !name.trim()}>Next</Button>
        </form>
      ) : (
        <div className="mt-2 space-y-6">
          <div>
            <h1 className="text-h1 text-notion-ink">What do you like?</h1>
            <p className="mt-1 text-body-sm text-notion-ink-secondary">Choose at least one. We use it to suggest events and people.</p>
          </div>
          <InterestPicker value={interests} onChange={setInterests} />
          <div className="flex gap-2">
            <Button size="lg" onClick={finish} disabled={busy || interests.length === 0}>{busy ? 'Saving' : 'Finish'}</Button>
            <Button size="lg" variant="ghost" onClick={() => setStep(1)} disabled={busy}>Back</Button>
          </div>
        </div>
      )}
    </>
  );
}
