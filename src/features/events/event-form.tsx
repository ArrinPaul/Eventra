'use client';

import { useRef, useState } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useForm, type Control } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { addDays, format } from 'date-fns';
import * as z from 'zod';
import { ImagePlus, Loader2, Sparkles } from 'lucide-react';
import { createEvent, updateEvent } from '@/app/actions/events';
import { getAIEventPlan, getAISchedulingRecommendations } from '@/app/actions/event-planning';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { EVENT_CATEGORIES } from '@/lib/event-options';
import { useStorage } from '@/lib/storage';
import type { EventraEvent } from '@/types';

const formSchema = z.object({
  title: z.string().trim().min(3, 'Use at least 3 characters').max(100, 'Use at most 100 characters'),
  description: z.string().trim().min(10, 'Use at least 10 characters'),
  date: z.string().min(1, 'Pick a start date'),
  time: z.string().min(1, 'Pick a start time'),
  endDate: z.string().min(1, 'Pick an end date'),
  endTime: z.string().min(1, 'Pick an end time'),
  type: z.enum(['physical', 'virtual', 'hybrid']),
  location: z.string().trim().min(2, 'Say where it takes place'),
  category: z.string().min(1, 'Pick a category'),
  targetAudience: z.enum(['Student', 'Professional', 'Both']),
  capacity: z.coerce.number().int('Use a whole number').min(1, 'At least 1 person').max(100000),
  waitlistEnabled: z.boolean(),
  visibility: z.enum(['public', 'unlisted', 'private']),
  status: z.enum(['draft', 'published']),
});

type FormValues = z.infer<typeof formSchema>;

const VISIBILITY = [
  { value: 'public', label: 'Public: listed on explore' },
  { value: 'unlisted', label: 'Unlisted: anyone with the link' },
  { value: 'private', label: 'Private: guest list only' },
];

function getDefaults(event: EventraEvent | null): FormValues {
  if (!event) {
    return {
      title: '', description: '', date: '', time: '', endDate: '', endTime: '', type: 'physical', location: '', category: '',
      targetAudience: 'Both', capacity: 50, waitlistEnabled: false, visibility: 'public', status: 'draft',
    };
  }
  const venue: unknown = typeof event.location === 'string' ? event.location : event.location?.venue;
  return {
    title: event.title,
    description: event.description,
    date: format(event.startDate, 'yyyy-MM-dd'),
    time: format(event.startDate, 'HH:mm'),
    endDate: format(event.endDate, 'yyyy-MM-dd'),
    endTime: format(event.endDate, 'HH:mm'),
    type: event.type as FormValues['type'],
    location: typeof venue === 'string' ? venue : (venue as { name?: string } | undefined)?.name ?? '',
    category: event.category,
    targetAudience: (event.targetAudience as FormValues['targetAudience']) ?? 'Both',
    capacity: event.capacity,
    waitlistEnabled: event.waitlistEnabled ?? false,
    visibility: event.visibility ?? 'public',
    status: event.status === 'draft' ? 'draft' : 'published',
  };
}

/** Creates an event, or edits the one it is given. */
export function EventForm({ event }: { event: EventraEvent | null }) {
  const router = useRouter();
  const { toast } = useToast();
  const { uploadFile } = useStorage();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [imageUrl, setImageUrl] = useState(event?.imageUrl || '');
  const [uploading, setUploading] = useState(false);
  const [thinking, setThinking] = useState<'plan' | 'time' | null>(null);
  const [timeAdvice, setTimeAdvice] = useState('');

  const form = useForm<FormValues>({ resolver: zodResolver(formSchema), defaultValues: getDefaults(event) });
  // Running, finished, cancelled and suspended events keep their status.
  const canChangeStatus = !event || event.status === 'draft' || event.status === 'published';
  const type = form.watch('type');

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    try {
      setImageUrl(await uploadFile(file));
    } catch (err) {
      toast({ title: 'Image upload failed', description: err instanceof Error ? err.message : undefined, variant: 'destructive' });
    } finally {
      setUploading(false);
    }
  };

  const askAI = async (kind: 'plan' | 'time') => {
    if (!(await form.trigger(['title', 'category']))) return;
    const { title, category, description, targetAudience } = form.getValues();
    setThinking(kind);
    try {
      if (kind === 'plan') {
        const plan: any = await getAIEventPlan({ title, category, description: description || undefined });
        if (!plan.success || !plan.description) throw new Error();
        const agenda = (plan.agenda ?? []).map((item: any) => `${item.time}: ${item.title}`).join('\n');
        form.setValue('description', agenda ? `${plan.description}\n\nAgenda\n${agenda}` : plan.description, { shouldValidate: true });
      } else {
        const advice = await getAISchedulingRecommendations({ title, category, targetAudience });
        if (!advice.bestDays?.length) throw new Error();
        setTimeAdvice(`Good days: ${advice.bestDays.join(', ')}. Good times: ${advice.bestTimeSlots.join(', ')}. ${advice.reasoning}`);
      }
    } catch {
      toast({ title: 'AI is not available right now', description: 'You can fill this in yourself.', variant: 'destructive' });
    } finally {
      setThinking(null);
    }
  };

  const onSubmit = async ({ date, time, endDate, endTime, location, status, ...values }: FormValues) => {
    const start = new Date(`${date}T${time}`);
    let end = new Date(`${endDate}T${endTime}`);
    // An end time before the start on the same date means the event runs past midnight.
    if (endDate === date && end <= start) end = addDays(end, 1);
    if (end <= start) {
      form.setError('endDate', { message: 'The event must end after it starts' });
      return;
    }

    const data = {
      ...values,
      startDate: start.toISOString(),
      endDate: end.toISOString(),
      location: { ...(typeof event?.location === 'object' ? event.location : {}), venue: location },
      imageUrl,
      ...(canChangeStatus ? { status } : {}),
    };
    try {
      const result = event ? await updateEvent(event.id, data) : await createEvent(data);
      if (!result.success) throw new Error(result.error);
      toast({ title: event ? 'Changes saved' : status === 'draft' ? 'Draft saved' : 'Event published' });
      router.push(`/events/${result.data.id}`);
    } catch (err) {
      toast({ title: 'The event was not saved', description: err instanceof Error ? err.message : undefined, variant: 'destructive' });
    }
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
        <div className="space-y-2">
          <p className="text-sm font-medium">Cover image</p>
          {imageUrl ? (
            <div className="space-y-3">
              <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-border bg-muted">
                <Image src={imageUrl} alt="Event cover" fill className="object-cover" />
              </div>
              <Button type="button" variant="outline" onClick={() => setImageUrl('')}>Remove image</Button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
              className="flex aspect-video w-full flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed border-border bg-muted/20 hover:border-primary/40"
            >
              {uploading ? <Loader2 className="h-8 w-8 animate-spin text-primary" /> : <ImagePlus className="h-8 w-8 text-muted-foreground" />}
              <span className="font-medium">Upload an image</span>
              <span className="text-sm text-muted-foreground">PNG, JPG, WebP or GIF, up to 10 MB</span>
            </button>
          )}
          <input ref={fileInputRef} type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="hidden" onChange={handleImageUpload} />
        </div>

        <TextField control={form.control} name="title" label="Title" />

        <div className="grid gap-6 md:grid-cols-2">
          <SelectField
            control={form.control}
            name="category"
            label="Category"
            options={[...new Set([...EVENT_CATEGORIES, ...(event ? [event.category] : [])])].map((value) => ({ value, label: value }))}
          />
          <SelectField
            control={form.control}
            name="targetAudience"
            label="Who is it for?"
            options={[
              { value: 'Both', label: 'Everyone' },
              { value: 'Student', label: 'Students' },
              { value: 'Professional', label: 'Professionals' },
            ]}
          />
        </div>

        <FormField control={form.control} name="description" render={({ field }) => (
          <FormItem>
            <div className="flex items-center justify-between gap-4">
              <FormLabel>Description</FormLabel>
              <Button type="button" variant="outline" size="sm" onClick={() => askAI('plan')} disabled={thinking !== null}>
                {thinking === 'plan' ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}
                Write with AI
              </Button>
            </div>
            <FormControl><Textarea rows={8} {...field} /></FormControl>
            <FormMessage />
          </FormItem>
        )} />

        <div className="space-y-4">
          <div className="grid gap-6 sm:grid-cols-2">
            <TextField control={form.control} name="date" label="Start date" type="date" />
            <TextField control={form.control} name="time" label="Start time" type="time" />
            <TextField control={form.control} name="endDate" label="End date" type="date" />
            <TextField control={form.control} name="endTime" label="End time" type="time" />
          </div>
          <Button type="button" variant="outline" size="sm" onClick={() => askAI('time')} disabled={thinking !== null}>
            {thinking === 'time' ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}
            Suggest a good time
          </Button>
          {timeAdvice && <p className="text-sm text-muted-foreground">{timeAdvice}</p>}
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          <SelectField
            control={form.control}
            name="type"
            label="Format"
            options={[
              { value: 'physical', label: 'In person' },
              { value: 'virtual', label: 'Online' },
              { value: 'hybrid', label: 'In person and online' },
            ]}
          />
          <TextField
            control={form.control}
            name="location"
            label={type === 'virtual' ? 'Where online?' : 'Venue'}
            description={type === 'physical' ? undefined : 'Everyone can see this, so do not put a private meeting link here. Eventra includes a live stage.'}
          />
          <TextField control={form.control} name="capacity" label="Capacity" type="number" />
          <SelectField control={form.control} name="visibility" label="Who can see it?" options={VISIBILITY} />
        </div>

        <FormField control={form.control} name="waitlistEnabled" render={({ field }) => (
          <FormItem className="flex items-center gap-3 space-y-0">
            <FormControl><Checkbox checked={field.value} onCheckedChange={(checked) => field.onChange(checked === true)} /></FormControl>
            <FormLabel>Offer a waitlist when the event is full</FormLabel>
          </FormItem>
        )} />

        {canChangeStatus ? (
          <SelectField
            control={form.control}
            name="status"
            label="Status"
            options={[
              { value: 'draft', label: 'Draft: only your team can see it' },
              { value: 'published', label: 'Published: people can register' },
            ]}
          />
        ) : (
          <p className="text-sm text-muted-foreground">This event is {event.status}, so its status cannot be changed here.</p>
        )}

        <Button type="submit" size="lg" className="w-full" disabled={form.formState.isSubmitting || uploading}>
          {form.formState.isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {event ? 'Save changes' : 'Create event'}
        </Button>
      </form>
    </Form>
  );
}

type FieldProps = { control: Control<FormValues>; name: keyof FormValues; label: string };

function TextField({ control, name, label, type = 'text', description }: FieldProps & { type?: string; description?: string }) {
  return (
    <FormField control={control} name={name} render={({ field }) => (
      <FormItem>
        <FormLabel>{label}</FormLabel>
        <FormControl><Input type={type} {...field} value={field.value as string | number} /></FormControl>
        {description && <FormDescription>{description}</FormDescription>}
        <FormMessage />
      </FormItem>
    )} />
  );
}

function SelectField({ control, name, label, options }: FieldProps & { options: { value: string; label: string }[] }) {
  return (
    <FormField control={control} name={name} render={({ field }) => (
      <FormItem>
        <FormLabel>{label}</FormLabel>
        <Select value={field.value as string} onValueChange={field.onChange}>
          <FormControl><SelectTrigger><SelectValue placeholder="Choose one" /></SelectTrigger></FormControl>
          <SelectContent>
            {options.map((option) => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}
          </SelectContent>
        </Select>
        <FormMessage />
      </FormItem>
    )} />
  );
}
