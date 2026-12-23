import { escapeHtml } from './utils';

/** A4 landscape at 96 dpi. */
export const CERTIFICATE = { width: 1123, height: 794 };

export interface CertificateField {
  id: string;
  type: 'text' | 'variable';
  name: string;
  /** Centre of the text, in percent of the page. */
  x: number;
  y: number;
  fontSize: number;
  color: string;
  fontWeight: string;
  value: string;
  variable?: CertificateVariable;
}

export interface CertificateLayout {
  backgroundUrl: string;
  width: number;
  height: number;
  fields: CertificateField[];
}

export const CERTIFICATE_VARIABLES = {
  attendee_name: 'Name',
  event_title: 'Event',
  event_date: 'Date',
  ticket_number: 'Code',
  custom_message: 'Personal message',
} as const;
export type CertificateVariable = keyof typeof CERTIFICATE_VARIABLES;

/** Used until an organizer designs their own. Drawn like a large ticket. */
export const DEFAULT_CERTIFICATE_HTML = `
  <div style="display:flex;width:1123px;height:794px;background:#F0E6D2;color:#16120E;font-family:var(--font-sans),Arial,sans-serif;">
    <div style="flex:1;padding:72px 64px;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;">
      <div style="font-size:22px;">Certificate of participation</div>
      <div>
        <div style="font-family:var(--font-poster),Impact,sans-serif;font-size:84px;line-height:1.05;text-transform:uppercase;">{attendee_name}</div>
        <div style="margin-top:28px;font-size:22px;">took part in</div>
        <div style="margin-top:8px;font-size:34px;font-weight:600;line-height:1.2;">{event_title}</div>
        <div style="margin-top:28px;font-size:18px;line-height:1.5;max-width:640px;">{custom_message}</div>
      </div>
      <div style="font-size:20px;">{event_date}</div>
    </div>
    <div style="width:260px;background:#C8351C;color:#fff;border-left:4px dashed #F0E6D2;padding:72px 28px;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;">
      <div style="font-family:var(--font-poster),Impact,sans-serif;font-size:40px;">EVENTRA</div>
      <div>
        <div style="font-size:15px;line-height:1.5;">Check this certificate on Eventra with the code</div>
        <div style="margin-top:12px;font-family:var(--font-mono),monospace;font-size:19px;word-break:break-all;">{ticket_number}</div>
      </div>
    </div>
  </div>`;

/** Turns a design from the certificate editor into HTML with {placeholders}. */
export function generateHtmlFromLayout(layout: CertificateLayout) {
  const number = (value: unknown) => Number(value) || 0;
  const fields = layout.fields
    .map(
      (field) =>
        `<div style="position:absolute;left:${number(field.x)}%;top:${number(field.y)}%;transform:translate(-50%,-50%);font-size:${number(field.fontSize)}px;color:${escapeHtml(field.color)};font-weight:${field.fontWeight === 'bold' ? 700 : 400};text-align:center;white-space:nowrap;">${escapeHtml(field.value)}</div>`
    )
    .join('');
  const background = layout.backgroundUrl ? `background-image:url('${encodeURI(layout.backgroundUrl).replace(/'/g, '%27')}');` : '';
  return `<div style="position:relative;overflow:hidden;width:${CERTIFICATE.width}px;height:${CERTIFICATE.height}px;background-color:#fff;background-size:cover;background-position:center;font-family:var(--font-sans),Arial,sans-serif;${escapeHtml(background)}">${fields}</div>`;
}

/** Fills the {placeholders}. Names and titles are written by users, so they are escaped. */
export function fillCertificate(html: string, values: Record<CertificateVariable, string>) {
  return html.replace(/\{(\w+)\}/g, (match, key: string) => (key in values ? escapeHtml(values[key as CertificateVariable]) : match));
}
