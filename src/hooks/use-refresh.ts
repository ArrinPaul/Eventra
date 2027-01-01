import { useCallback, useState } from 'react';
import { useRouter } from 'next/navigation';

/**
 * Loads the data of this page again after an action. Use it instead of `router.refresh()`: when the
 * answer arrives very fast, React can miss it and keep showing the old page, with the button still
 * disabled, until anything on the screen changes. So this changes something shortly after.
 */
export function useRefresh() {
  const router = useRouter();
  const [, nudge] = useState(0);
  return useCallback(() => {
    router.refresh();
    for (const ms of [250, 1000, 3000]) setTimeout(() => nudge((n) => n + 1), ms);
  }, [router]);
}
