import type { Metadata } from 'next';
import { ForgotForm } from '@/features/auth/auth-forms';
import { AuthPage, DoorsTicket } from '@/features/auth/auth-page';

export const metadata: Metadata = { title: 'Forgot password' };

export default function ForgotPasswordPage() {
  return <AuthPage ticket={<DoorsTicket />} poster="Lost the key" title="New password" text="We email you a link to choose a new one."><ForgotForm /></AuthPage>;
}
