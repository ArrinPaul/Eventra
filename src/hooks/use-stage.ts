import { useCallback, useEffect, useRef, useState } from 'react';
import { syncStage } from '@/app/actions/stage';
import { MAX_STAGE_BATCH, type IncomingStageMessage, type StageMessage } from '@/lib/stage';

// shortcut: polling fits a free host up to roughly 100 viewers per stage. Move to a
// realtime service when stages get bigger or the 2-3 second delay is a problem.
const POLL_MS = 2500;

interface StageHandlers {
  onMessage: (message: IncomingStageMessage) => void | Promise<void>;
  onError: (message: string) => void;
}

/** Live stage messages. Keeps polling in a hidden tab: a host who shares their screen is in another one. */
export function useStage(eventId: string, handlers: StageHandlers) {
  const latest = useRef(handlers);
  latest.current = handlers;
  const queue = useRef<StageMessage[]>([]);
  const cursor = useRef<number | null>(null);
  const busy = useRef(false);
  const [onlineCount, setOnlineCount] = useState(1);

  const sync = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    try {
      do {
        const batch = queue.current.slice(0, MAX_STAGE_BATCH);
        const result = await syncStage(eventId, cursor.current, batch);
        // Removed only now, so a failed request is sent again on the next tick.
        queue.current = queue.current.slice(batch.length);
        cursor.current = result.cursor;
        setOnlineCount(result.onlineCount);
        if (result.error) latest.current.onError(result.error);
        for (const message of result.messages) await latest.current.onMessage(message);
      } while (queue.current.length > 0);
    } catch (err) {
      console.warn('[Stage] sync failed', err);
    } finally {
      busy.current = false;
    }
  }, [eventId]);

  useEffect(() => {
    sync();
    const id = setInterval(sync, POLL_MS);
    return () => clearInterval(id);
  }, [sync]);

  const send = useCallback(
    (message: StageMessage) => {
      queue.current.push(message);
      sync();
    },
    [sync]
  );

  return { send, onlineCount };
}
