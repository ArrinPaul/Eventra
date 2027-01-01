import type { Metadata } from 'next';
import { MessagePage } from '@/components/layout/message-page';
import { Button } from '@/components/ui/button';

export const metadata: Metadata = { title: 'No internet' };

/* eslint-disable @next/next/no-html-link-for-pages -- a plain link loads the page again; Link would ask the app, which needs a connection */
export default function OfflinePage() {
  return (
    <MessagePage title="No internet" actions={<><Button asChild><a href="/">Try again</a></Button><Button asChild variant="outline"><a href="/tickets">Your tickets</a></Button></>}>
      <p>Your entry code is also in the email we sent when you registered.</p>
    </MessagePage>
  );
}
