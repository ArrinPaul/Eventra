import Image from 'next/image';
import Link from 'next/link';
import { Logo } from '@/components/brand/logo';
import { cn } from '@/core/utils/utils';

/** Styles for the Clerk forms, so they follow our tokens in light and dark. */
export const AUTH_APPEARANCE = {
  variables: { borderRadius: '8px', fontFamily: 'inherit' },
  elements: {
    rootBox: 'w-full',
    cardBox: 'w-full max-w-none rounded-xl border border-border bg-card shadow-none',
    card: 'bg-card shadow-none',
    footer: 'bg-none bg-card',
    // The page says it already.
    header: 'hidden',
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

const FACTS = [['Price', 'Free'], ['Printer', 'Not needed'], ['App', 'Nothing to install']];

function Home({ className }: { className: string }) {
  return <Link href="/" className={cn('w-fit items-center gap-2', className)}><Logo iconClassName="h-8 w-8" /><span className="font-poster text-[24px] uppercase leading-none text-notion-ink">Eventra</span></Link>;
}

/** Sign in and sign up: a big ticket on the left, the form on the right. On a phone the ticket is a slim strip under the logo. */
export function AuthPage({ poster, title, text, yellow, children }: { poster: string; title: string; text: string; yellow?: boolean; children: React.ReactNode }) {
  return (
    <div className="paper min-h-dvh bg-background text-foreground">
      <div className="mx-auto flex min-h-dvh max-w-[1440px] flex-col gap-5 p-4 lg:grid lg:grid-cols-[1.1fr_1fr] lg:gap-6 lg:p-6">
        <Home className="flex lg:hidden" />
        <div className={cn('auth-ticket flex flex-col overflow-hidden', yellow ? 'bg-[#EBB23C] text-[#16120E]' : 'bg-ticket text-white')}>
          <div className="relative hidden flex-1 lg:block">
            <Image src="/landing/auditorium.jpg" alt="" fill priority sizes="55vw" className={cn('object-cover', yellow ? 'object-[95%_30%]' : 'object-[30%_30%]')} />
          </div>
          <div className="auth-stub flex items-center justify-between lg:h-[46%] lg:flex-col lg:items-stretch lg:p-10">
            <p className="px-5 py-4 font-poster text-[28px] uppercase leading-none lg:p-0 lg:text-[clamp(64px,6vw,92px)]">{poster}</p>
            <p aria-hidden="true" className="flex w-24 shrink-0 items-center justify-center self-stretch border-l-2 border-dashed border-[#16120E]/40 font-poster text-[20px] uppercase leading-none lg:hidden">Free</p>
            <dl className="hidden grid-cols-3 gap-6 border-t border-current pt-4 lg:grid">
              {FACTS.map(([name, value]) => <div key={name}><dt className="text-[15px]">{name}</dt><dd className="mt-1 text-[19px] font-medium leading-tight">{value}</dd></div>)}
            </dl>
          </div>
        </div>
        <main className="mx-auto flex w-full max-w-[440px] flex-1 flex-col lg:py-4">
          <Home className="hidden lg:flex" />
          <div className="w-full py-4 lg:my-auto lg:py-8">
            <h1 className="font-poster text-[48px] uppercase leading-[1.08] text-notion-ink lg:text-[80px]">{title}</h1>
            <p className="mb-6 mt-2 text-[17px] leading-[1.5] text-notion-ink-secondary">{text}</p>
            {children}
            <p className="mt-6 text-[15px] text-notion-ink-secondary">Only looking? <Link href="/explore" className="font-medium text-notion-ink underline underline-offset-4">See the events</Link></p>
          </div>
        </main>
      </div>
    </div>
  );
}
