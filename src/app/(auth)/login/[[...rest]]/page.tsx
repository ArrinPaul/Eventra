import type { Metadata } from 'next';
import { SignIn } from '@clerk/nextjs';
import { AUTH_APPEARANCE, AuthPage, DoorsTicket } from '@/features/auth/auth-page';

export const metadata: Metadata = { title: 'Log in' };

export default function LoginPage() {
  return <AuthPage ticket={<DoorsTicket />} title="Log in" text="Your tickets, sessions and messages are where you left them."><SignIn path="/login" appearance={AUTH_APPEARANCE} /></AuthPage>;
}
