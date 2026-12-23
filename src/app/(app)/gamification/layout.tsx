import { notFound } from 'next/navigation';
import { isEnabled } from '@/lib/settings';

export default async function Layout({ children }: { children: React.ReactNode }) {
  if (!(await isEnabled('gamificationEnabled'))) notFound();
  return children;
}
