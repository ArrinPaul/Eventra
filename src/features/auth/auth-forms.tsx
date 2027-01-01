'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { authClient } from '@/lib/auth-client';

const MIN_PASSWORD = 10;
const link = 'font-medium text-notion-ink underline underline-offset-4';

/** What the library reports, in our words. Anything else gets a general message. */
const PROBLEMS: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: 'The email or the password is wrong.',
  EMAIL_NOT_VERIFIED: 'Confirm your email first. We just sent you a new link.',
  PASSWORD_TOO_SHORT: `Use at least ${MIN_PASSWORD} characters.`,
  PASSWORD_TOO_LONG: 'This password is too long.',
  INVALID_EMAIL: 'This is not an email address.',
  INVALID_TOKEN: 'This link no longer works. Ask for a new one.',
};
type AuthError = { code?: string; status?: number; message?: string };
const problemOf = (error: AuthError) =>
  error.status === 429 ? 'Too many tries. Please wait a few minutes.' : PROBLEMS[error.code ?? ''] ?? 'That did not work. Please try again.';

function useForm() {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  /** Runs the request, shows what went wrong, and tells whether it worked. */
  const run = async (request: () => Promise<{ error: AuthError | null }>) => {
    setBusy(true);
    setProblem(null);
    const { error } = await request().catch(() => ({ error: {} as AuthError }));
    if (error) {
      setProblem(problemOf(error));
      setBusy(false);
    }
    return !error;
  };
  return { busy, problem, run };
}

const valuesOf = (event: React.FormEvent<HTMLFormElement>) => {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  return (key: string) => String(form.get(key) ?? '');
};

function Field({ label, name, hint, ...input }: { label: string; name: string; hint?: string } & React.ComponentProps<'input'>) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={name}>{label}</Label>
      <Input id={name} name={name} required className="h-11" aria-describedby={hint ? `${name}-hint` : undefined} {...input} />
      {hint && <p id={`${name}-hint`} className="text-caption text-notion-ink-muted">{hint}</p>}
    </div>
  );
}

const Problem = ({ text }: { text: string | null | undefined }) => (text ? <p role="alert" className="text-body-sm font-medium text-destructive">{text}</p> : null);
const Submit = ({ busy, children }: { busy: boolean; children: React.ReactNode }) => <Button type="submit" disabled={busy} className="h-11 w-full">{busy ? 'One moment' : children}</Button>;
const Card = ({ children }: { children: React.ReactNode }) => <div className="space-y-5 rounded-xl border border-border bg-card p-5">{children}</div>;
const Sent = ({ children }: { children: React.ReactNode }) => <Card><p role="status" className="text-body-md">{children}</p></Card>;

function Google({ next }: { next: string }) {
  const { busy, problem, run } = useForm();
  return (
    <>
      <Button variant="outline" className="h-11 w-full gap-3" disabled={busy}
        onClick={() => run(() => authClient.signIn.social({ provider: 'google', callbackURL: next, newUserCallbackURL: '/onboarding', errorCallbackURL: '/login' }))}>
        <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4 w-4">
          <path fill="#4285F4" d="M23 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.2a5.3 5.3 0 0 1-2.3 3.5v2.9h3.7c2.2-2 3.4-5 3.4-8.6Z" />
          <path fill="#34A853" d="M12 23.5c3.1 0 5.7-1 7.6-2.8l-3.7-2.9a7 7 0 0 1-10.4-3.6H1.7v3A11.5 11.5 0 0 0 12 23.5Z" />
          <path fill="#FBBC05" d="M5.5 14.2a6.9 6.9 0 0 1 0-4.4v-3H1.7a11.5 11.5 0 0 0 0 10.3l3.8-2.9Z" />
          <path fill="#EA4335" d="M12 5.1c1.7 0 3.2.6 4.4 1.7l3.3-3.3A11.5 11.5 0 0 0 1.7 6.8l3.8 3A6.9 6.9 0 0 1 12 5.1Z" />
        </svg>
        Continue with Google
      </Button>
      <Problem text={problem} />
      <p className="flex items-center gap-3 text-caption text-notion-ink-muted before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border">or</p>
    </>
  );
}

export function LoginForm({ next, google, notice }: { next: string; google: boolean; notice?: string }) {
  const { busy, problem, run } = useForm();
  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    const value = valuesOf(event);
    // A full page load, so the server and the browser agree on who is signed in.
    if (await run(() => authClient.signIn.email({ email: value('email'), password: value('password'), callbackURL: '/onboarding' }))) window.location.assign(next);
  };
  return (
    <Card>
      <Problem text={problem ? null : notice} />
      {google && <Google next={next} />}
      <form onSubmit={submit} className="space-y-4">
        <Field label="Email" name="email" type="email" autoComplete="email" />
        <Field label="Password" name="password" type="password" autoComplete="current-password" />
        <Problem text={problem} />
        <Submit busy={busy}>Log in</Submit>
      </form>
      <p className="flex flex-wrap justify-between gap-2 text-body-sm">
        <Link href="/forgot-password" className={link}>Forgot password</Link>
        <Link href={`/register?redirect_url=${encodeURIComponent(next)}`} className={link}>Make an account</Link>
      </p>
    </Card>
  );
}

export function RegisterForm({ next, google }: { next: string; google: boolean }) {
  const { busy, problem, run } = useForm();
  const [sentTo, setSentTo] = useState<string | null>(null);
  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    const value = valuesOf(event);
    const email = value('email');
    if (await run(() => authClient.signUp.email({ name: value('name').trim(), email, password: value('password'), callbackURL: '/onboarding' }))) setSentTo(email);
  };
  // The same answer whether or not the address already has an account, so nobody can test addresses here.
  if (sentTo) return <Sent>Check your email. We sent a link to <strong>{sentTo}</strong>. Click it to finish. Nothing there? Look in spam, or <Link href="/forgot-password" className={link}>choose a new password</Link> if you already have an account.</Sent>;
  return (
    <Card>
      {google && <Google next={next} />}
      <form onSubmit={submit} className="space-y-4">
        <Field label="Name" name="name" autoComplete="name" maxLength={100} />
        <Field label="Email" name="email" type="email" autoComplete="email" />
        <Field label="Password" name="password" type="password" autoComplete="new-password" minLength={MIN_PASSWORD} hint={`At least ${MIN_PASSWORD} characters`} />
        <Problem text={problem} />
        <Submit busy={busy}>Sign up</Submit>
      </form>
      <p className="text-caption text-notion-ink-secondary">After this we ask you to agree to the <Link href="/legal/terms" className={link}>terms</Link> and <Link href="/legal/privacy" className={link}>privacy policy</Link>.</p>
      <p className="text-body-sm">Already have an account? <Link href={`/login?redirect_url=${encodeURIComponent(next)}`} className={link}>Log in</Link></p>
    </Card>
  );
}

export function ForgotForm() {
  const { busy, problem, run } = useForm();
  const [sent, setSent] = useState(false);
  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    const email = valuesOf(event)('email');
    if (await run(() => authClient.requestPasswordReset({ email, redirectTo: '/reset-password' }))) setSent(true);
  };
  if (sent) return <Sent>If this address has an account, a link is on its way. It works for one hour.</Sent>;
  return (
    <Card>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Email" name="email" type="email" autoComplete="email" />
        <Problem text={problem} />
        <Submit busy={busy}>Send me a link</Submit>
      </form>
      <Link href="/login" className={`${link} text-body-sm`}>Back to log in</Link>
    </Card>
  );
}

export function ResetForm({ token }: { token: string }) {
  const { busy, problem, run } = useForm();
  const [done, setDone] = useState(false);
  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    const newPassword = valuesOf(event)('password');
    if (await run(() => authClient.resetPassword({ newPassword, token }))) setDone(true);
  };
  if (done) return <Sent>Your new password is saved, and every other device is signed out. <Link href="/login" className={link}>Log in</Link></Sent>;
  return (
    <Card>
      <form onSubmit={submit} className="space-y-4">
        <Field label="New password" name="password" type="password" autoComplete="new-password" minLength={MIN_PASSWORD} hint={`At least ${MIN_PASSWORD} characters`} />
        <Problem text={problem} />
        <Submit busy={busy}>Save</Submit>
      </form>
    </Card>
  );
}
