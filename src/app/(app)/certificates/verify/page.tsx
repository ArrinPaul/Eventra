import type { Metadata } from 'next';
import { verifyCertificate } from '@/app/actions/certificates';
import { PageHeader } from '@/components/layout/page-header';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/core/utils/utils';

export const metadata: Metadata = { title: 'Check a certificate', description: 'Check that a certificate is real.' };

export default async function VerifyCertificatePage({ searchParams }: { searchParams: Promise<{ code?: string }> }) {
  const { code } = await searchParams;
  const result = code ? await verifyCertificate(code.trim()) : null;

  return (
    <div className="mx-auto max-w-xl">
      <PageHeader title="Check a certificate" description="See if it really comes from Eventra" />
      <form className="space-y-1.5">
        <Label htmlFor="code">Code printed on the certificate</Label>
        <div className="flex gap-2"><Input id="code" name="code" placeholder="TKT-1A2B3C4D" defaultValue={code} required className="font-mono" /><Button type="submit">Check</Button></div>
      </form>
      {result && (
        <div role="status" className={cn('mt-6 rounded-xl border p-5', result.valid ? 'border-data-positive bg-data-positive-soft' : 'border-data-negative bg-data-negative-soft')}>
          <h2 className="text-h3 text-notion-ink">{result.valid ? 'This certificate is real' : 'No certificate has this code'}</h2>
          <p className="mt-1 text-body-sm text-notion-ink">{result.valid ? `${result.userName} took part in ${result.eventTitle}.` : 'Check the code for typing mistakes.'}</p>
          {result.valid && <p className="mt-2 font-mono text-caption text-notion-ink-secondary">{result.certificateNumber}</p>}
        </div>
      )}
    </div>
  );
}
