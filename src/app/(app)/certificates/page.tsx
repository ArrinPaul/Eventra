import type { Metadata } from 'next';
import { getUserCertificates } from '@/app/actions/certificates';
import { requireAuth } from '@/lib/auth-utils';
import { CertificatesClient } from './certificates-client';

export const metadata: Metadata = { title: 'Certificates' };

export default async function CertificatesPage() {
  const user = await requireAuth();
  return <CertificatesClient certificates={await getUserCertificates()} name={user.name ?? 'Attendee'} />;
}
