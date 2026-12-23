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
    <div className="min-h-screen bg-background flex overflow-x-hidden w-full">
      <ErrorBoundary>
        <Sidebar features={features} />
      </ErrorBoundary>
      <main className="flex-1 md:ml-[260px] transition-[margin] duration-300 min-w-0 pt-14 md:pt-0">
        <div className="w-full max-w-[1600px] mx-auto p-4 sm:p-6 md:p-10">
          <ErrorBoundary>{children}</ErrorBoundary>
        </div>
      </main>
    </div>
  );
}
