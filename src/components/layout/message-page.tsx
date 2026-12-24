import Link from 'next/link';
import { Logo } from '@/components/brand/logo';

/** A full page that says one thing: not found, offline, closed. */
export function MessagePage({ title, children, actions }: { title: string; children: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col justify-between px-6 py-8">
      <Link href="/" aria-label="Eventra home" className="w-fit"><Logo showText /></Link>
      <div>
        <h1 className="text-balance font-poster text-[clamp(48px,10vw,88px)] uppercase leading-[1.05] text-notion-ink">{title}</h1>
        <div className="mt-5 max-w-md space-y-2 text-body-md text-notion-ink-secondary">{children}</div>
        {actions && <div className="mt-8 flex flex-wrap gap-2">{actions}</div>}
      </div>
      <span aria-hidden />
    </main>
  );
}
