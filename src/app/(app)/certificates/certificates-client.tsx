'use client';

import { useState } from 'react';
import Link from 'next/link';
import { format } from 'date-fns';
import type { getUserCertificates } from '@/app/actions/certificates';
import { PageHeader } from '@/components/layout/page-header';
import { EmptyState } from '@/components/shared/empty-state';
import { Button } from '@/components/ui/button';
import { DEFAULT_CERTIFICATE_HTML, fillCertificate } from '@/core/utils/certificate-generator';
import { certificatePdf } from '@/features/certificates/certificate-pdf';
import { CertificatePreview } from '@/features/certificates/certificate-preview';
import { useToast } from '@/hooks/use-toast';

type Certificate = Awaited<ReturnType<typeof getUserCertificates>>[number];

export function CertificatesClient({ certificates, name }: { certificates: Certificate[]; name: string }) {
  const { toast } = useToast();
  const [busy, setBusy] = useState<string | null>(null);

  const htmlOf = (certificate: Certificate) =>
    fillCertificate(certificate.templateHtml ?? DEFAULT_CERTIFICATE_HTML, {
      attendee_name: name,
      event_title: certificate.event.title,
      event_date: format(certificate.event.startDate, 'd MMMM yyyy'),
      ticket_number: certificate.certificateNumber,
      custom_message: certificate.personalizedMessage ?? '',
    });

  const download = async (certificate: Certificate) => {
    setBusy(certificate.id);
    try {
      (await certificatePdf(htmlOf(certificate))).save(`certificate-${certificate.certificateNumber}.pdf`);
    } catch {
      toast({ title: 'The PDF was not made', description: 'Try again in a moment.', variant: 'destructive' });
    } finally {
      setBusy(null);
    }
  };

  const share = async (certificate: Certificate) => {
    const url = `${window.location.origin}/certificates/verify?code=${encodeURIComponent(certificate.certificateNumber)}`;
    if (navigator.share) {
      await navigator.share({ title: `Certificate for ${certificate.event.title}`, url }).catch(() => {});
      return;
    }
    await navigator.clipboard.writeText(url);
    toast({ title: 'Link copied', description: 'Anyone with it can check that the certificate is real.' });
  };

  return (
    <>
      <PageHeader title="Certificates" description="For events you took part in. Anyone can check them with the code.">
        <Button asChild variant="outline"><Link href="/certificates/verify">Check a certificate</Link></Button>
      </PageHeader>
      {certificates.length === 0 ? (
        <EmptyState title="No certificates yet" description="They show up here after you check in at an event and the organizer sends them." actionLabel="Explore events" actionHref="/explore" />
      ) : (
        <ul className="grid gap-6 md:grid-cols-2">
          {certificates.map((certificate) => (
            <li key={certificate.id} className="rounded-xl border border-border bg-card p-4">
              <CertificatePreview html={htmlOf(certificate)} />
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="truncate text-title text-notion-ink">{certificate.event.title}</h2>
                  <p className="font-mono text-xs text-notion-ink-muted">{certificate.certificateNumber}</p>
                </div>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={() => share(certificate)}>Share</Button>
                  <Button size="sm" onClick={() => download(certificate)} disabled={busy === certificate.id}>{busy === certificate.id ? 'Making the PDF' : 'Download PDF'}</Button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
