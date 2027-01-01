const MARK = 'say:';

/**
 * An error whose text is meant for the person on the screen. In production Next.js hides the message
 * of every error thrown on the server, but it passes a `digest` on unchanged, so the text travels there.
 */
export const reason = (text: string) => Object.assign(new Error(text), { digest: MARK + text });

/** What to tell the person about a failed action. Undefined when the server said nothing meant for them. */
export function reasonOf(error: unknown): string | undefined {
  if (!(error instanceof Error)) return undefined;
  const { digest } = error as { digest?: unknown };
  if (typeof digest !== 'string') return error.message || undefined; // thrown in the browser
  return digest.startsWith(MARK) ? digest.slice(MARK.length) : undefined;
}
