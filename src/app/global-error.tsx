'use client';

/** The last resort, shown when even the layout failed. It cannot rely on our styles. */
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, minHeight: '100vh', display: 'grid', placeContent: 'center', gap: 16, padding: 24, fontFamily: 'system-ui, sans-serif', background: '#F6F5F3', color: '#16120E' }}>
        <h1 style={{ margin: 0, fontSize: 28 }}>Something went wrong</h1>
        <p style={{ margin: 0 }}>It is not your fault. Try again in a moment.</p>
        <button type="button" onClick={() => reset()} style={{ justifySelf: 'start', padding: '10px 16px', border: 0, borderRadius: 8, background: '#16120E', color: '#fff', font: 'inherit', cursor: 'pointer' }}>Try again</button>
      </body>
    </html>
  );
}
