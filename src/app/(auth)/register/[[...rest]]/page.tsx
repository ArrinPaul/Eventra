import type { Metadata } from 'next';
import { SignUp } from '@clerk/nextjs';
import { AUTH_APPEARANCE, AuthPage } from '@/features/auth/auth-page';

export const metadata: Metadata = { title: 'Sign up' };

export default function RegisterPage() {
  return <AuthPage title="Get on the list"><SignUp path="/register" appearance={AUTH_APPEARANCE} /></AuthPage>;
}
