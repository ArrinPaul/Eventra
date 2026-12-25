'use client';

import { useCallback, useEffect, useState } from 'react';
import { createSponsor, deleteSponsor, getEventSponsors, getSponsorLeads, updateSponsor } from '@/app/actions/sponsors';
import { ConfirmButton } from '@/components/shared/confirm-button';
import { EmptyState } from '@/components/shared/empty-state';
import { ExportButton } from '@/components/shared/export-button';
import { LoadError } from '@/components/shared/load-error';
import { Person } from '@/components/shared/person';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { tierLabel, tierPriority, type SponsorTier } from '@/core/utils/sponsors';
import { useToast } from '@/hooks/use-toast';

type Sponsor = Awaited<ReturnType<typeof getEventSponsors>>['sponsors'][number];
type Leads = Awaited<ReturnType<typeof getSponsorLeads>>['leads'];

const EMPTY = { name: '', tier: 'gold' as SponsorTier, boothNumber: '', description: '', promoOffer: '', logoUrl: '', bannerUrl: '', websiteUrl: '', careersUrl: '', demoVideoUrl: '' };
const LINKS = [['logoUrl', 'Logo picture'], ['bannerUrl', 'Wide picture'], ['websiteUrl', 'Website'], ['careersUrl', 'Jobs page'], ['demoVideoUrl', 'Video']] as const;

export function SponsorsManager({ eventId }: { eventId: string }) {
  const { toast } = useToast();
  const [sponsors, setSponsors] = useState<Sponsor[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Sponsor | null>(null);
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [contacts, setContacts] = useState<{ sponsor: Sponsor; leads: Leads } | null>(null);

  const load = useCallback(async () => {
    setFailed(false);
    const result = await getEventSponsors(eventId).catch(() => null);
    if (result?.success) setSponsors(result.sponsors);
    else setFailed(true);
  }, [eventId]);
  useEffect(() => { load(); }, [load]);

  const edit = (sponsor: Sponsor | null) => {
    setEditing(sponsor);
    setForm(sponsor ? (Object.fromEntries(Object.keys(EMPTY).map((key) => [key, (sponsor as any)[key] ?? ''])) as typeof EMPTY) : EMPTY);
    setOpen(true);
  };
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const fields = Object.fromEntries(Object.entries(form).map(([key, value]) => [key, value.trim()])) as typeof EMPTY;
    const result = await (editing ? updateSponsor(editing.id, fields) : createSponsor({ ...fields, eventId })).catch(() => null);
    setBusy(false);
    if (!result?.success) return toast({ title: 'The sponsor was not saved', description: result?.error, variant: 'destructive' });
    toast({ title: editing ? 'Sponsor saved' : 'Sponsor added' });
    setOpen(false);
    load();
  };
  const remove = async (id: string) => {
    const result = await deleteSponsor(id).catch(() => null);
    if (result?.success) load();
    else toast({ title: 'The sponsor was not removed', variant: 'destructive' });
  };
  const showContacts = async (sponsor: Sponsor) => {
    const result = await getSponsorLeads(sponsor.id).catch(() => null);
    if (result?.success) setContacts({ sponsor, leads: result.leads });
    else toast({ title: 'The contacts did not load', variant: 'destructive' });
  };

  if (failed) return <LoadError what="the sponsors" onRetry={load} />;
  if (!sponsors) return <Skeleton className="h-48 rounded-xl" />;

  return (
    <>
      <Button size="sm" className="mb-5" onClick={() => edit(null)}>Add a sponsor</Button>
      {sponsors.length === 0 ? <EmptyState title="No sponsors yet" description="Each one gets a card on the event page, where guests can leave their contact." /> : (
        <ul className="divide-y divide-border rounded-xl border border-border bg-card">
          {sponsors.map((sponsor) => (
            <li key={sponsor.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
              <Avatar className="h-10 w-10 rounded-md"><AvatarImage src={sponsor.logoUrl ?? undefined} alt="" className="object-contain" /><AvatarFallback className="rounded-md">{sponsor.name[0]}</AvatarFallback></Avatar>
              <div className="min-w-0 flex-1">
                <h2 className="truncate text-body-sm font-medium text-notion-ink">{sponsor.name}</h2>
                <p className="text-caption text-notion-ink-muted">{tierLabel(sponsor.tier)}{sponsor.boothNumber && `, booth ${sponsor.boothNumber}`}</p>
              </div>
              <div className="flex flex-wrap gap-1">
                <Button size="sm" variant="ghost" onClick={() => showContacts(sponsor)}>Contacts</Button>
                <Button size="sm" variant="outline" onClick={() => edit(sponsor)}>Edit</Button>
                <ConfirmButton size="sm" variant="ghost" title={`Remove ${sponsor.name}?`} description="The contacts people left for them are deleted too." action="Remove" onConfirm={() => remove(sponsor.id)}>Remove</ConfirmButton>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90dvh] max-w-lg overflow-y-auto">
          <form onSubmit={save} className="space-y-4">
            <DialogHeader><DialogTitle>{editing ? 'Edit sponsor' : 'Add a sponsor'}</DialogTitle></DialogHeader>
            <div className="space-y-1.5"><Label htmlFor="sp-name">Company</Label><Input id="sp-name" required maxLength={150} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="sp-tier">Level</Label>
                <Select value={form.tier} onValueChange={(tier) => setForm({ ...form, tier: tier as SponsorTier })}>
                  <SelectTrigger id="sp-tier"><SelectValue /></SelectTrigger>
                  <SelectContent>{Object.keys(tierPriority).map((tier) => <SelectItem key={tier} value={tier}>{tierLabel(tier)}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5"><Label htmlFor="sp-booth">Booth</Label><Input id="sp-booth" maxLength={30} value={form.boothNumber} onChange={(e) => setForm({ ...form, boothNumber: e.target.value })} /></div>
            </div>
            <div className="space-y-1.5"><Label htmlFor="sp-text">What do they do?</Label><Textarea id="sp-text" rows={3} maxLength={2000} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
            <div className="space-y-1.5"><Label htmlFor="sp-offer">Offer for guests</Label><Input id="sp-offer" maxLength={300} value={form.promoOffer} onChange={(e) => setForm({ ...form, promoOffer: e.target.value })} /></div>
            <fieldset className="space-y-3 border-t border-border pt-4">
              <legend className="text-body-sm font-medium text-notion-ink">Links (optional)</legend>
              {LINKS.map(([key, label]) => (
                <div key={key} className="grid items-center gap-1.5 sm:grid-cols-[120px_1fr]"><Label htmlFor={`sp-${key}`}>{label}</Label><Input id={`sp-${key}`} type="url" placeholder="https://" value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} /></div>
              ))}
            </fieldset>
            <DialogFooter><Button type="submit" disabled={busy}>{busy ? 'Saving' : 'Save'}</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={!!contacts} onOpenChange={(isOpen) => !isOpen && setContacts(null)}>
        <DialogContent className="max-h-[80dvh] max-w-md overflow-y-auto">
          <DialogHeader><DialogTitle>Contacts for {contacts?.sponsor.name}</DialogTitle></DialogHeader>
          {contacts?.leads.length === 0 ? <p className="text-body-sm text-notion-ink-muted">Nobody has left their contact yet.</p> : contacts && (
            <>
              <ul className="divide-y divide-border">{contacts.leads.map((lead) => <li key={lead.id} className="py-3"><Person name={lead.user?.name} image={lead.user?.image} detail={lead.user?.email} />{lead.notes && <p className="mt-2 text-body-sm text-notion-ink-secondary">{lead.notes}</p>}</li>)}</ul>
              <ExportButton data={contacts.leads.map((lead) => ({ name: lead.user?.name ?? '', email: lead.user?.email ?? '', message: lead.notes ?? '' }))} filename="sponsor-contacts" title={`Contacts for ${contacts.sponsor.name}`} />
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
