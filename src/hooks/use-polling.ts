import { useEffect, useRef } from 'react';

/**
 * Runs `fn` every `ms` while the tab is visible, and again when it becomes visible.
 *
 * Live data goes through server actions, which check permissions. The browser
 * must not read tables with Supabase's public key.
 */
export function usePolling(fn: () => void, ms: number, enabled = true) {
  const latest = useRef(fn);
  latest.current = fn;

  useEffect(() => {
    if (!enabled) return;
    const tick = () => {
      if (document.visibilityState === 'visible') latest.current();
    };
    const id = setInterval(tick, ms);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [ms, enabled]);
}
