'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/hooks/use-auth';
import { Sidebar } from '@/components/layout/sidebar';
import { ErrorBoundary } from '@/components/shared/error-boundary';
import type { Feature } from '@/lib/settings';

export function AppShell({ children, features }: { children: React.ReactNode; features: Record<Feature, boolean> }) {
  const { user, loading, isAuthenticated } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && isAuthenticated && user && !user.onboardingCompleted) {
      router.push('/onboarding');
    }
  }, [user, loading, isAuthenticated, router]);

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-background" role="status">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-border border-t-primary" />
        <span className="sr-only">Loading</span>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex overflow-x-hidden w-full print:block print:bg-white">
      <ErrorBoundary>
        <Sidebar features={features} />
      </ErrorBoundary>
      <main className="min-w-0 flex-1 pt-14 md:ml-60 md:pt-0 print:m-0 print:p-0">
        <div className="mx-auto w-full max-w-[1280px] px-4 py-6 md:px-8 md:py-8 print:m-0 print:p-0">
          <ErrorBoundary>{children}</ErrorBoundary>
        </div>
      </main>
    </div>
  );
}
