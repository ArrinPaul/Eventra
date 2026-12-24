import type { Metadata } from 'next';
import { SignUp } from '@clerk/nextjs';
import { AUTH_APPEARANCE, AuthPage, ListTicket } from '@/features/auth/auth-page';

export const metadata: Metadata = { title: 'Sign up' };

export default function RegisterPage() {
  return <AuthPage ticket={<ListTicket />} poster="Get on the list" yellow title="Sign up" text="Free for guests and organizers."><SignUp path="/register" appearance={AUTH_APPEARANCE} /></AuthPage>;
}
