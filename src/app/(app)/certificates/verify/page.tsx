import { BadgeCheck, CircleX, Search } from 'lucide-react';
import { verifyCertificate } from '@/app/actions/certificates';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';

export const metadata = {
  title: 'Verify Certificate | Eventra',
  description: 'Verify the authenticity of a certificate',
};

export default async function VerifyCertificatePage({ searchParams }: { searchParams: Promise<{ code?: string }> }) {
  const { code } = await searchParams;
  const result = code ? await verifyCertificate(code.trim()) : null;

  return (
    <div className="container max-w-xl space-y-8 py-12">
      <div className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight">Verify a certificate</h1>
        <p className="text-muted-foreground">Enter the code printed on the certificate to check that Eventra issued it.</p>
      </div>
      <form className="flex gap-3">
        <Input name="code" aria-label="Certificate code" placeholder="TKT-1A2B3C4D" defaultValue={code} required />
        <Button type="submit"><Search className="mr-2 h-4 w-4" /> Check</Button>
      </form>
      {result && (
        <Card>
          <CardContent className="flex gap-4 p-6">
            {result.valid ? (
              <>
                <BadgeCheck className="h-8 w-8 shrink-0 text-success" />
                <div className="space-y-1">
                  <p className="text-lg font-semibold">This certificate is real</p>
                  <p>{result.userName} took part in {result.eventTitle}.</p>
                  <p className="text-sm text-muted-foreground">Code {result.certificateNumber}</p>
                </div>
              </>
            ) : (
              <>
                <CircleX className="h-8 w-8 shrink-0 text-destructive" />
                <div className="space-y-1">
                  <p className="text-lg font-semibold">No certificate has this code</p>
                  <p className="text-muted-foreground">Check the code for typing mistakes.</p>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
