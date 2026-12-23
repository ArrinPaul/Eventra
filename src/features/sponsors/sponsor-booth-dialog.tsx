'use client';

import { useState } from 'react';
import { captureSponsorLead } from '@/app/actions/sponsors';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { tierLabel } from '@/core/utils/sponsors';
import { useToast } from '@/hooks/use-toast';

export interface SponsorBoothData {
  id: string;
  eventId: string;
  name: string;
  tier: string;
  logoUrl?: string | null;
  bannerUrl?: string | null;
  websiteUrl?: string | null;
  careersUrl?: string | null;
  description?: string | null;
  demoVideoUrl?: string | null;
  promoOffer?: string | null;
  boothNumber?: string | null;
  leadCount?: number;
}

export function SponsorBoothDialog({ sponsor, trigger }: { sponsor: SponsorBoothData; trigger: React.ReactNode }) {
  const { toast } = useToast();
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle');

  const leaveCard = async () => {
    setState('sending');
    const result = await captureSponsorLead(sponsor.id).catch(() => null);
    setState(result?.success ? 'sent' : 'idle');
    if (result?.success) toast({ title: 'Card left', description: `${sponsor.name} can now see your name and email.` });
    else toast({ title: 'Your card was not sent', description: result?.error, variant: 'destructive' });
  };

  const link = (href: string | null | undefined, label: string) =>
    href && <a href={href} target="_blank" rel="noopener noreferrer" className="underline decoration-input underline-offset-4 hover:decoration-notion-ink">{label}</a>;

  return (
    <Dialog>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{sponsor.name}</DialogTitle>
          <DialogDescription>{tierLabel(sponsor.tier)}{sponsor.boothNumber ? `, booth ${sponsor.boothNumber}` : ''}</DialogDescription>
        </DialogHeader>
        {/* eslint-disable-next-line @next/next/no-img-element -- the link can point at any website */}
        {sponsor.bannerUrl && <img src={sponsor.bannerUrl} alt="" className="max-h-40 w-full rounded-lg object-cover" />}
        {sponsor.description && <p className="whitespace-pre-wrap text-body-sm text-notion-ink-secondary">{sponsor.description}</p>}
        {sponsor.promoOffer && <p className="border-l-2 border-brand pl-3 text-body-sm text-notion-ink">{sponsor.promoOffer}</p>}
        {sponsor.demoVideoUrl && (
          <iframe src={sponsor.demoVideoUrl} title={`Video from ${sponsor.name}`} className="aspect-video w-full rounded-lg" allow="encrypted-media; picture-in-picture" allowFullScreen />
        )}
        <p className="flex flex-wrap gap-x-4 text-body-sm">{link(sponsor.websiteUrl, 'Website')}{link(sponsor.careersUrl, 'Open jobs')}</p>
        <DialogFooter className="items-center sm:justify-between">
          <p className="text-caption text-notion-ink-muted">Your card is your name and email.</p>
          <Button onClick={leaveCard} disabled={state !== 'idle'}>{state === 'sent' ? 'Card left' : 'Leave your card'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
