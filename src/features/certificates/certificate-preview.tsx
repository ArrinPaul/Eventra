'use client';

import { useEffect, useRef, useState } from 'react';
import DOMPurify from 'dompurify';
import { CERTIFICATE } from '@/core/utils/certificate-generator';

/** Shows certificate HTML at the width of its container. */
export function CertificatePreview({ html }: { html: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);
  const [clean, setClean] = useState('');
  useEffect(() => setClean(DOMPurify.sanitize(html)), [html]);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setScale(entry.contentRect.width / CERTIFICATE.width));
    observer.observe(box.current!);
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={box} className="overflow-hidden rounded-lg bg-white" style={{ aspectRatio: `${CERTIFICATE.width}/${CERTIFICATE.height}` }}>
      <div style={{ width: CERTIFICATE.width, height: CERTIFICATE.height, transform: `scale(${scale})`, transformOrigin: '0 0' }} dangerouslySetInnerHTML={{ __html: clean }} />
    </div>
  );
}
