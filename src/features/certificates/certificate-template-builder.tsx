'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Trash2 } from 'lucide-react';
import { upsertCertificateTemplate } from '@/app/actions/certificates';
import { PageHeader } from '@/components/layout/page-header';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import {
  CERTIFICATE, CERTIFICATE_VARIABLES, fillCertificate, generateHtmlFromLayout, type CertificateField, type CertificateLayout, type CertificateVariable,
} from '@/core/utils/certificate-generator';
import { cn } from '@/core/utils/utils';
import { useToast } from '@/hooks/use-toast';
import { useStorage } from '@/lib/storage';
import { reasonOf } from '@/lib/reason';

const field = (id: string, value: string, y: number, fontSize: number, fontWeight = 'normal'): CertificateField => {
  const variable = value.startsWith('{') ? (value.slice(1, -1) as CertificateVariable) : undefined;
  return { id, type: variable ? 'variable' : 'text', name: variable ? CERTIFICATE_VARIABLES[variable] : 'Text', x: 50, y, fontSize, color: '#16120e', fontWeight, value, variable };
};

const START: CertificateLayout = {
  backgroundUrl: '',
  ...CERTIFICATE,
  fields: [
    field('title', 'Certificate of participation', 18, 40, 'bold'),
    field('intro', 'This is to say that', 34, 18),
    field('name', '{attendee_name}', 45, 56, 'bold'),
    field('took-part', 'took part in', 57, 18),
    field('event', '{event_title}', 67, 30, 'bold'),
    field('date', '{event_date}', 84, 16),
    field('code', '{ticket_number}', 90, 14),
  ],
};

interface BuilderProps {
  eventId: string;
  eventTitle: string;
  template?: { id: string; title: string; layout: unknown };
}

export function CertificateTemplateBuilder({ eventId, eventTitle, template }: BuilderProps) {
  const router = useRouter();
  const { toast } = useToast();
  const { uploadFile } = useStorage();
  const canvas = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.5);
  const [layout, setLayout] = useState<CertificateLayout>((template?.layout as CertificateLayout) ?? START);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [preview, setPreview] = useState(false);
  const [busy, setBusy] = useState(false);
  const selected = layout.fields.find((f) => f.id === selectedId);

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setScale(entry.contentRect.width / CERTIFICATE.width));
    observer.observe(canvas.current!);
    return () => observer.disconnect();
  }, []);

  const change = (id: string, values: Partial<CertificateField>) => setLayout((old) => ({ ...old, fields: old.fields.map((f) => (f.id === id ? { ...f, ...values } : f)) }));
  const add = (value: string) => {
    const added = field(`f-${Date.now()}`, value, 50, 20);
    setLayout((old) => ({ ...old, fields: [...old.fields, added] }));
    setSelectedId(added.id);
  };

  const move = (e: React.PointerEvent) => {
    if (!dragging || !selectedId) return;
    const box = canvas.current!.getBoundingClientRect();
    const percent = (at: number, size: number) => Math.round(Math.min(100, Math.max(0, (at / size) * 100)) * 2) / 2;
    change(selectedId, { x: percent(e.clientX - box.left, box.width), y: percent(e.clientY - box.top, box.height) });
  };

  const nudge = (e: React.KeyboardEvent, f: CertificateField) => {
    const step = { ArrowLeft: [-0.5, 0], ArrowRight: [0.5, 0], ArrowUp: [0, -0.5], ArrowDown: [0, 0.5] }[e.key];
    if (!step) return;
    e.preventDefault();
    change(f.id, { x: f.x + step[0], y: f.y + step[1] });
  };

  const setBackground = async (file?: File) => {
    if (!file) return;
    setBusy(true);
    try {
      const url = await uploadFile(file);
      setLayout((old) => ({ ...old, backgroundUrl: url }));
    } catch (error) {
      toast({ title: 'The picture was not added', description: reasonOf(error), variant: 'destructive' });
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    setBusy(true);
    try {
      await upsertCertificateTemplate({ id: template?.id, eventId, title: template?.title ?? `Certificate for ${eventTitle}`, layout, html: generateHtmlFromLayout(layout), isDefault: false });
      toast({ title: 'Design saved' });
      router.push(`/organizer/certificates?send=${eventId}`);
    } catch {
      toast({ title: 'The design was not saved', variant: 'destructive' });
      setBusy(false);
    }
  };

  const sample = (value: string) =>
    preview ? fillCertificate(value, { attendee_name: 'Ana Duarte', event_title: eventTitle, event_date: '12 March 2027', ticket_number: 'TKT-1A2B3C4D', custom_message: 'Thank you for coming.' }).replace(/&#39;|&#039;/g, "'").replace(/&amp;/g, '&') : value;

  return (
    <>
      <PageHeader title="Certificate design" description={eventTitle} back={{ href: '/organizer/certificates', label: 'Certificates' }}>
        <Button variant="outline" onClick={() => { setPreview(!preview); setSelectedId(null); }}>{preview ? 'Keep editing' : 'Preview'}</Button>
        <Button onClick={save} disabled={busy}>Save design</Button>
      </PageHeader>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_280px]">
        <div
          ref={canvas}
          onPointerMove={move}
          onPointerUp={() => setDragging(false)}
          onPointerLeave={() => setDragging(false)}
          onPointerDown={() => setSelectedId(null)}
          className="relative w-full self-start overflow-hidden rounded-lg border border-border bg-white bg-cover bg-center text-black"
          style={{ aspectRatio: `${CERTIFICATE.width}/${CERTIFICATE.height}`, backgroundImage: layout.backgroundUrl ? `url("${layout.backgroundUrl}")` : undefined }}
        >
          {layout.fields.map((f) => (
            <button
              key={f.id}
              type="button"
              disabled={preview}
              aria-label={`${f.name}: ${f.value}. Move with the arrow keys.`}
              onPointerDown={(e) => { e.stopPropagation(); setSelectedId(f.id); setDragging(true); }}
              onFocus={() => setSelectedId(f.id)}
              onKeyDown={(e) => nudge(e, f)}
              className={cn('absolute -translate-x-1/2 -translate-y-1/2 touch-none whitespace-nowrap leading-normal', !preview && 'cursor-move', selectedId === f.id && 'outline outline-2 outline-offset-4 outline-[#C8351C]')}
              style={{ left: `${f.x}%`, top: `${f.y}%`, fontSize: f.fontSize * scale, color: f.color, fontWeight: f.fontWeight === 'bold' ? 700 : 400 }}
            >
              {sample(f.value)}
            </button>
          ))}
        </div>

        <aside className="space-y-6">
          <section className="space-y-3">
            <h2 className="text-title text-notion-ink">Add</h2>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={() => add('Your text')}>Text</Button>
              {(Object.entries(CERTIFICATE_VARIABLES) as [CertificateVariable, string][]).map(([key, label]) => (
                <Button key={key} size="sm" variant="outline" onClick={() => add(`{${key}}`)}>{label}</Button>
              ))}
            </div>
          </section>

          {selected ? (
            <section className="space-y-4 border-t border-border pt-6">
              <div className="flex items-center justify-between">
                <h2 className="text-title text-notion-ink">{selected.name}</h2>
                <Button size="icon" variant="ghost" className="h-8 w-8" aria-label={`Remove ${selected.name}`} onClick={() => { setLayout({ ...layout, fields: layout.fields.filter((f) => f.id !== selected.id) }); setSelectedId(null); }}>
                  <Trash2 strokeWidth={1.5} />
                </Button>
              </div>
              {selected.variable ? (
                <Select value={selected.variable} onValueChange={(key: CertificateVariable) => change(selected.id, { variable: key, value: `{${key}}`, name: CERTIFICATE_VARIABLES[key] })}>
                  <SelectTrigger aria-label="What to show"><SelectValue /></SelectTrigger>
                  <SelectContent>{Object.entries(CERTIFICATE_VARIABLES).map(([key, label]) => <SelectItem key={key} value={key}>{label}</SelectItem>)}</SelectContent>
                </Select>
              ) : (
                <Input aria-label="Text" value={selected.value} onChange={(e) => change(selected.id, { value: e.target.value })} maxLength={200} />
              )}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="size">Size</Label>
                  <Input id="size" type="number" min={8} max={160} value={selected.fontSize} onChange={(e) => change(selected.id, { fontSize: Number(e.target.value) })} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="color">Color</Label>
                  <Input id="color" type="color" value={selected.color} onChange={(e) => change(selected.id, { color: e.target.value })} className="p-1" />
                </div>
              </div>
              <div className="flex items-center justify-between">
                <Label htmlFor="bold">Bold</Label>
                <Switch id="bold" checked={selected.fontWeight === 'bold'} onCheckedChange={(on) => change(selected.id, { fontWeight: on ? 'bold' : 'normal' })} />
              </div>
            </section>
          ) : (
            <p className="text-body-sm text-notion-ink-muted">Drag a line to move it. Select it to change it.</p>
          )}

          <section className="space-y-3 border-t border-border pt-6">
            <Label htmlFor="background">Background picture</Label>
            <Input id="background" type="file" accept="image/*" onChange={(e) => setBackground(e.target.files?.[0])} className="py-1.5" />
            {layout.backgroundUrl && <Button size="sm" variant="ghost" onClick={() => setLayout({ ...layout, backgroundUrl: '' })}>Remove the picture</Button>}
          </section>
        </aside>
      </div>
    </>
  );
}
