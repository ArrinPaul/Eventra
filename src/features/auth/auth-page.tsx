import Link from 'next/link';
import { Logo } from '@/components/brand/logo';

/** Styles for the Clerk forms, so they follow our tokens in light and dark. */
export const AUTH_APPEARANCE = {
  variables: { borderRadius: '8px', fontFamily: 'inherit' },
  elements: {
    rootBox: 'w-full',
    cardBox: 'w-full max-w-none rounded-xl border border-border bg-card shadow-none',
    card: 'bg-card shadow-none',
    footer: 'bg-none bg-card',
    headerTitle: 'text-h2 font-medium text-foreground',
    headerSubtitle: 'text-body-sm text-muted-foreground',
    socialButtonsBlockButton: 'h-10 border border-input bg-card text-foreground shadow-none hover:bg-muted',
    socialButtonsBlockButtonText: 'text-body-sm font-medium text-foreground',
    dividerLine: 'bg-border',
    dividerText: 'text-caption text-muted-foreground',
    formFieldLabel: 'text-body-sm font-medium text-foreground',
    formFieldInput: 'h-10 border border-input bg-card text-body-sm text-foreground shadow-none',
    formFieldInputShowPasswordButton: 'text-muted-foreground',
    formFieldHintText: 'text-muted-foreground',
    formButtonPrimary: 'h-10 bg-primary text-body-sm font-medium normal-case text-primary-foreground shadow-none hover:bg-primary/90 after:hidden',
    footerActionText: 'text-body-sm text-muted-foreground',
    footerActionLink: 'text-body-sm font-medium text-foreground underline underline-offset-4 hover:text-brand',
    identityPreviewText: 'text-foreground',
    identityPreviewEditButton: 'text-foreground',
    formResendCodeLink: 'text-foreground underline',
    otpCodeFieldInput: 'border border-input bg-card text-foreground',
  },
};

/** Sign in and sign up: a poster on the left, the form on the right. */
export function AuthPage({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="hidden flex-col justify-between bg-ticket p-10 text-white lg:flex">
        <Link href="/" aria-label="Eventra home" className="w-fit"><Logo iconClassName="h-8 w-8 text-white" /></Link>
        <p className="max-w-[9ch] text-balance font-poster text-[clamp(72px,9vw,136px)] uppercase leading-[1.02]">{title}</p>
        <p className="max-w-sm text-body-md">Tickets, sessions, people and photos for every event you go to or run, in one place.</p>
      </div>
      <main className="flex flex-col justify-center px-4 py-10">
        <div className="mx-auto w-full max-w-[420px]">
          <Link href="/" aria-label="Eventra home" className="mb-8 inline-block lg:hidden"><Logo showText /></Link>
          {children}
          <Link href="/explore" className="mt-6 inline-block text-body-sm text-notion-ink-secondary underline decoration-input underline-offset-4 hover:text-notion-ink">Look at events first</Link>
        </div>
      </main>
    </div>
  );
}
