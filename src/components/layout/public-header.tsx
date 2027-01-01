import Link from 'next/link';
import { Logo } from '@/components/brand/logo';
import { LEGAL_TITLES } from '@/lib/legal';

/** The bar for people who are not signed in: front page, events, certificate check. */
export function PublicHeader() {
  return (
    <header className="mx-auto flex h-16 w-full max-w-[1360px] items-center gap-6 px-4 text-notion-ink md:h-20 md:px-10 print:hidden">
      <Link href="/" aria-label="Eventra home" className="mr-auto flex items-center gap-2">
        <Logo iconClassName="h-8 w-8" />
        <span className="font-poster text-[24px] uppercase leading-none">Eventra</span>
      </Link>
      <nav aria-label="Main" className="flex items-center gap-4 text-[15px] font-medium md:gap-8">
        <Link href="/explore" className="underline-offset-4 hover:underline">Events</Link>
        <Link href="/#organizers" className="hidden underline-offset-4 hover:underline sm:inline">For organizers</Link>
        <Link href="/login" className="underline-offset-4 hover:underline">Log in</Link>
        <Link href="/register" className="inline-flex h-10 items-center rounded-md bg-primary px-4 text-primary-foreground hover:bg-primary/85">Sign up</Link>
      </nav>
    </header>
  );
}

/** The same links under every page for visitors. Children go on the right. */
export function PublicFooter({ children }: { children?: React.ReactNode }) {
  return (
    <footer className="mx-auto w-full max-w-[1360px] px-4 pb-10 text-[15px] text-notion-ink md:px-10 print:hidden">
      <div className="flex flex-col gap-6 border-t-2 border-notion-ink pt-6 md:flex-row md:items-start md:justify-between">
      <Link href="/" className="font-poster text-[24px] uppercase leading-none">Eventra</Link>
      <nav aria-label="Footer" className="grid grid-cols-2 gap-x-6 gap-y-3 font-medium sm:flex">
        <Link href="/explore" className="underline-offset-4 hover:underline">Events</Link>
        <Link href="/certificates/verify" className="underline-offset-4 hover:underline">Check a certificate</Link>
        <Link href="/#organizers" className="underline-offset-4 hover:underline">For organizers</Link>
        <Link href="/login" className="underline-offset-4 hover:underline">Log in</Link>
      </nav>
      {children}
      </div>
      <nav aria-label="Legal" className="mt-6 flex flex-wrap gap-x-6 gap-y-3 text-notion-ink-secondary">
        {Object.entries(LEGAL_TITLES).map(([slug, title]) => <Link key={slug} href={`/legal/${slug}`} className="underline-offset-4 hover:underline">{title}</Link>)}
      </nav>
    </footer>
  );
}
