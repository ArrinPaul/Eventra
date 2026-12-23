import { after } from 'next/server';

/**
 * Runs slow, optional work after the response is sent. Serverless hosts stop a
 * function once it has answered, so a promise nobody waits for may never finish.
 */
export function runLater(task: () => Promise<unknown>) {
  const safely = () => task().catch((err) => console.error('Background task failed:', err));
  try {
    after(safely);
  } catch {
    void safely(); // Not inside a request, for example in a script or test.
  }
}
