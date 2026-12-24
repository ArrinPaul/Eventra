import type { Metadata } from 'next';
import { SignUp } from '@clerk/nextjs';
import { AUTH_APPEARANCE, AuthPage, ListTicket } from '@/features/auth/auth-page';

export const metadata: Metadata = { title: 'Sign up' };

export default function RegisterPage() {
  return <AuthPage ticket={<ListTicket />} title="Sign up" text="It is free. Get tickets for events, or make your first event in a few minutes."><SignUp path="/register" appearance={AUTH_APPEARANCE} /></AuthPage>;
}
