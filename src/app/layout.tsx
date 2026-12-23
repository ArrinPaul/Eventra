import type { Metadata, Viewport } from 'next';
import './globals.css';
import { Providers } from '@/components/providers';
import { Toaster } from '@/components/ui/toaster';
import { NotificationWatcher } from '@/features/notifications/notification-watcher';
import { Anton, Archivo, IBM_Plex_Mono } from 'next/font/google';
import { baseMetadata, viewport as seoViewport, generateOrganizationSchema } from '@/core/services/seo';
import { NextIntlClientProvider } from 'next-intl';
import { getUserLocale } from '@/core/services/locale-service';
import { getMessages } from 'next-intl/server';
import { ClerkProvider } from '@clerk/nextjs';

const fontSans = Archivo({ subsets: ['latin'], variable: '--font-sans', display: 'swap' });
const fontMono = IBM_Plex_Mono({ subsets: ['latin'], weight: ['400', '500'], variable: '--font-mono', display: 'swap' });
// Poster headlines on the public pages and ticket faces only.
const fontPoster = Anton({ subsets: ['latin'], weight: '400', variable: '--font-poster', display: 'swap' });

// Export SEO metadata
export const metadata: Metadata = {
  ...baseMetadata,
  title: {
    default: 'Eventra: campus and community events',
    template: '%s | Eventra',
  },
  description: 'Find events, get a ticket and check in with your phone. Organizers run registration, check-in, sessions and certificates in one place.',
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const locale = await getUserLocale();
  const messages = await getMessages();
  const organizationSchema = generateOrganizationSchema();
  const publishableKey = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;

  if (!publishableKey) {
    console.error('CRITICAL: NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY is missing from environment variables.');
  }

  return (
    <ClerkProvider publishableKey={publishableKey}>
      <html lang={locale} suppressHydrationWarning className={`${fontSans.variable} ${fontMono.variable} ${fontPoster.variable}`}>
        <head>
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationSchema) }}
          />
        </head>
        <body className="font-sans antialiased bg-background text-foreground">
          <NextIntlClientProvider locale={locale} messages={messages}>
            <Providers>
              {children}
              <NotificationWatcher />
              <Toaster />
            </Providers>
          </NextIntlClientProvider>
        </body>
      </html>
    </ClerkProvider>
  );
}
