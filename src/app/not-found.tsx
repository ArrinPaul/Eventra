export const dynamic = 'force-dynamic';

import Link from 'next/link';
import { Button } from '@/components/ui/button';

export default function NotFound() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center text-center px-4">
      <h2 className="text-h1 font-semibold mb-2 text-foreground">404</h2>
      <p className="text-xl text-muted-foreground mb-6">Page not found</p>
      <Link href="/">
        <Button variant="default">Go home</Button>
      </Link>
    </div>
  );
}
