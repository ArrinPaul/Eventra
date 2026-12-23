'use client';

import { LoadError } from '@/components/shared/load-error';

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return <LoadError what="this page" onRetry={reset} />;
}
