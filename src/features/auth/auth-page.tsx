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

function Home({ className }: { className: string }) {
  return <Link href="/" className={cn('w-fit items-center gap-2', className)}><Logo iconClassName="h-8 w-8" /><span className="font-poster text-[24px] uppercase leading-none text-notion-ink">Eventra</span></Link>;
}

const slogan = 'font-poster text-[clamp(96px,11.6vw,176px)] uppercase leading-[1.02]';

/** Log in: the hall, and an open door. */
export function DoorsTicket() {
  return (
    <div className="auth-ticket flex h-full flex-col overflow-hidden bg-ticket text-white">
      <div className="relative flex-1">
        <Image src="/landing/auditorium.jpg" alt="" fill priority sizes="55vw" className="object-cover object-[62%_30%]" />
        <p className="absolute bottom-4 left-10 text-[13px] text-white/85">Photo: <a className="underline underline-offset-2" href="https://commons.wikimedia.org/w/index.php?curid=196456101">Jorge Jaramillo</a>, <a className="underline underline-offset-2" href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a></p>
      </div>
      <p className={cn('auth-stub flex h-[46%] items-center px-10', slogan)}>Doors are open</p>
    </div>
  );
}

/** Sign up: a guest list with one line left. */
export function ListTicket() {
  return (
    <div className="auth-ticket flex h-full flex-col overflow-hidden bg-[#EBB23C] text-[#16120E]">
      <p className={cn('flex flex-1 items-center px-10', slogan)}>Get on the list</p>
      <ul aria-hidden="true" className="auth-stub flex h-[46%] flex-col justify-center bg-[#FBF6EA] px-10 text-[22px] font-medium">
        {['Noor Haddad', 'Sam Whitlock', 'Ines Prado'].map((name) => (
          <li key={name} className="flex flex-1 items-center justify-between border-b border-[#16120E]/20"><span>{name}</span><span className="text-[16px] font-normal text-[#4A4238]">On the list</span></li>
        ))}
        <li className="flex flex-1 items-center justify-between"><span className="font-poster text-[44px] uppercase leading-none text-[#C8351C]">Your name</span><span className="text-[16px] font-normal text-[#4A4238]">One minute</span></li>
      </ul>
    </div>
  );
}

/** Log in and sign up: a big ticket on the left, the form on the right. On a phone the ticket is the title. */
export function AuthPage({ ticket, title, text, children }: { ticket: React.ReactNode; title: string; text: string; children: React.ReactNode }) {
  return (
    <div className="paper min-h-dvh bg-background text-foreground">
      <div className="mx-auto flex min-h-dvh max-w-[1440px] flex-col gap-5 p-4 lg:grid lg:grid-cols-[1.1fr_1fr] lg:gap-6 lg:p-6">
        <div className="hidden lg:block">{ticket}</div>
        <main className="mx-auto flex w-full max-w-[400px] flex-1 flex-col lg:py-4">
          <Home className="flex" />
          <div className="w-full py-5 lg:my-auto lg:py-8">
            <h1 className="auth-title font-poster text-[52px] uppercase leading-none lg:text-[48px]">{title}</h1>
            <p className="mb-6 mt-4 text-pretty text-[17px] leading-[1.5] text-notion-ink-secondary lg:mt-3">{text}</p>
            {children}
            <p className="mt-6 text-[15px] text-notion-ink-secondary">Only looking? <Link href="/explore" className="font-medium text-notion-ink underline underline-offset-4">See the events</Link></p>
          </div>
        </main>
      </div>
    </div>
  );
}
