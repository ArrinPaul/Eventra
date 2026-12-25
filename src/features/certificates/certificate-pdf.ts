import type { jsPDF } from 'jspdf';
import DOMPurify from 'dompurify';
import { CERTIFICATE } from '@/core/utils/certificate-generator';

/** Draws certificate HTML off screen and returns it as an A4 PDF. */
export async function certificatePdf(html: string): Promise<jsPDF> {
  const [{ jsPDF }, { default: html2canvas }] = await Promise.all([import('jspdf'), import('html2canvas')]);
  const page = document.createElement('div');
  page.style.cssText = `position:fixed;left:-9999px;top:0;width:${CERTIFICATE.width}px`;
  page.innerHTML = DOMPurify.sanitize(html);
  document.body.appendChild(page);
  try {
    await document.fonts.ready;
    const canvas = await html2canvas(page, { scale: 2, useCORS: true, logging: false, backgroundColor: '#ffffff' });
    const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    pdf.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, pdf.internal.pageSize.getWidth(), pdf.internal.pageSize.getHeight());
    return pdf;
  } finally {
    page.remove();
  }
}
