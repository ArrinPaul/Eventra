import Link from 'next/link';
import { MessagePage } from '@/components/layout/message-page';
import { Button } from '@/components/ui/button';

export const dynamic = 'force-dynamic';

export default function NotFound() {
  return (
    <MessagePage title="Wrong door" actions={<><Button asChild><Link href="/explore">Explore events</Link></Button><Button asChild variant="outline"><Link href="/">Home</Link></Button></>}>
      <p>This page does not exist, or you cannot open it.</p>
    </MessagePage>
  );
}
