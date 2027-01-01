import nodemailer from 'nodemailer';
import { Resend } from 'resend';
import { escapeHtml as esc } from '@/core/utils/utils';

const resendApiKey = process.env.RESEND_API_KEY;
export const resend = resendApiKey ? new Resend(resendApiKey) : null;

// A Gmail account with an app password reaches everyone for free, without a domain.
// shortcut: Gmail stops at about 500 emails a day. Move to Resend with a domain when events get bigger.
// SMTP_URL is for the fake mailbox of the browser tests, or any other mail server.
const { GMAIL_USER, GMAIL_APP_PASSWORD, SMTP_URL } = process.env;
const smtp = SMTP_URL
  ? nodemailer.createTransport(SMTP_URL)
  : GMAIL_USER && GMAIL_APP_PASSWORD
  ? nodemailer.createTransport({ service: 'gmail', pool: true, auth: { user: GMAIL_USER, pass: GMAIL_APP_PASSWORD.replace(/\s/g, '') } })
  : null;

// Resend's shared address only delivers to the owner of the Resend account. Set EMAIL_FROM to an
// address on a domain verified in Resend to reach everyone.
const FROM = process.env.EMAIL_FROM || 'Eventra <onboarding@resend.dev>';

export interface EmailPayload {
  to: string;
  subject: string;
  html: string;
}

export async function sendEmail({ to, subject, html }: EmailPayload) {
  if (smtp) {
    try {
      const data = await smtp.sendMail({ from: GMAIL_USER ? { name: 'Eventra', address: GMAIL_USER } : FROM, to, subject, html });
      return { data, success: true };
    } catch (error) {
      console.error('Mail error:', error);
      return { error: 'The email was not sent', success: false };
    }
  }
  if (!resend) {
    console.warn('No email service is set up. Email dispatch skipped.');
    return { error: 'Email service not configured', success: false };
  }

  try {
    const { data, error } = await resend.emails.send({
      from: FROM,
      to: [to],
      subject: subject,
      html: html,
    });

    if (error) {
      console.error('Resend error:', error);
      return { error, success: false };
    }

    return { data, success: true };
  } catch (error) {
    console.error('Email service error:', error);
    return { error: 'Internal Server Error', success: false };
  }
}

/** Sends one email per person, 100 per request, which is Resend's limit. */
export async function sendBulkEmail(emails: EmailPayload[]): Promise<{ sent: number; failed: number }> {
  if (smtp) {
    let sent = 0;
    // Five at a time: Gmail refuses many connections at once.
    for (let i = 0; i < emails.length; i += 5) {
      sent += (await Promise.all(emails.slice(i, i + 5).map(sendEmail))).filter((result) => result.success).length;
    }
    return { sent, failed: emails.length - sent };
  }
  if (!resend) {
    console.warn('Resend API key is missing. Bulk email skipped.');
    return { sent: 0, failed: emails.length };
  }

  let sent = 0;
  for (let i = 0; i < emails.length; i += 100) {
    const batch = emails.slice(i, i + 100);
    try {
      const { error } = await resend.batch.send(batch.map((email) => ({ from: FROM, ...email })));
      if (error) console.error('Resend batch error:', error);
      else sent += batch.length;
    } catch (error) {
      console.error('Email service error:', error);
    }
  }
  return { sent, failed: emails.length - sent };
}

/**
 * Escape a URL for use in an href, refusing anything that is not http(s).
 */
function escUrl(value: string | undefined): string {
  if (!value) return '';
  try {
    const parsed = new URL(value);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return '';
  } catch {
    return '';
  }
  return esc(value);
}

/**
 * Subject lines are a header, not HTML: entities would show up literally, so
 * only strip the newlines that would let a value inject extra headers.
 */
function plain(value: unknown): string {
  return String(value ?? '').replace(/[\r\n]+/g, ' ').trim();
}

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:9002';

const paragraph = (html: string) => `<p style="margin:0 0 16px;font-size:16px;line-height:1.5;">${html}</p>`;

/** Every email looks the same. Everything that people typed must be escaped before it gets here. */
function layout({ title, body, button }: { title: string; body: string; button?: { label: string; url: string } }) {
  return `
    <div style="background:#F6F5F3;padding:24px 12px;font-family:Arial,Helvetica,sans-serif;color:#16120E;">
      <div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #E3E0DA;border-radius:12px;overflow:hidden;">
        <div style="background:#C8351C;height:8px;line-height:8px;font-size:0;">&nbsp;</div>
        <div style="padding:28px 28px 32px;">
          <p style="margin:0 0 24px;font-size:15px;font-weight:bold;">Eventra</p>
          <h1 style="margin:0 0 16px;font-size:26px;line-height:1.2;">${title}</h1>
          ${body}
          ${button ? `<p style="margin:24px 0 0;"><a href="${escUrl(button.url)}" style="display:inline-block;background:#16120E;color:#ffffff;padding:13px 20px;border-radius:8px;text-decoration:none;font-size:16px;">${button.label}</a></p>` : ''}
        </div>
      </div>
    </div>`;
}

export function constructAuthEmail(kind: 'confirm' | 'reset', url: string) {
  const reset = kind === 'reset';
  return {
    subject: reset ? 'Choose a new password for Eventra' : 'Confirm your email for Eventra',
    html: layout({
      title: reset ? 'Choose a new password' : 'Confirm your email',
      body: paragraph(reset ? 'Someone asked for a new password for this address. The link works for one hour.' : 'One click, and your account is ready. The link works for one day.')
        + paragraph(`If this was not you, do not click it. ${reset ? 'Your password stays the same.' : 'The account cannot be used until the address is confirmed.'}`),
      button: { label: reset ? 'Choose a password' : 'Confirm my email', url },
    }),
  };
}

export function constructCertificateEmail(userName: string, eventTitle: string) {
  return {
    subject: `Your certificate for ${plain(eventTitle)}`,
    html: layout({
      title: 'Your certificate is ready',
      body: paragraph(`Hello ${esc(userName || 'there')},`) + paragraph(`You took part in <strong>${esc(eventTitle)}</strong>. You can download your certificate now.`),
      button: { label: 'Download it', url: `${APP_URL}/certificates` },
    }),
  };
}

export function constructAnnouncementEmail(userName: string, eventTitle: string, content: string, type: string) {
  return {
    subject: `${type === 'urgent' ? 'Urgent: ' : ''}News about ${plain(eventTitle)}`,
    html: layout({
      title: `News about ${esc(eventTitle)}`,
      body: paragraph(`Hello ${esc(userName || 'there')},`) + paragraph('The organizer writes:')
        + `<div style="border-left:3px solid ${type === 'urgent' ? '#C8351C' : '#16120E'};padding-left:16px;font-size:16px;line-height:1.5;white-space:pre-wrap;">${esc(content)}</div>`,
      button: { label: 'Open Eventra', url: `${APP_URL}/my-events` },
    }),
  };
}

export function constructFeedbackEmail(userName: string, eventTitle: string, feedbackUrl: string) {
  return {
    subject: `How was ${plain(eventTitle)}?`,
    html: layout({
      title: `How was ${esc(eventTitle)}?`,
      body: paragraph(`Hello ${esc(userName || 'there')},`) + paragraph('The organizer would like to know what you thought. They see your answers, but not your name.'),
      button: { label: 'Answer a few questions', url: feedbackUrl },
    }),
  };
}

export function constructConfirmationEmail(userName: string, eventTitle: string, ticketNumber: string, entryCode?: string) {
  return {
    subject: `Your ticket for ${plain(eventTitle)}`,
    html: layout({
      title: `You are going to ${esc(eventTitle)}`,
      body: paragraph(`Hello ${esc(userName || 'there')},`) + paragraph('You are registered. Show this code, or the QR code in the app, at the door.') + `
          <div style="background:#C8351C;color:#ffffff;border-radius:8px;padding:20px;">
            <p style="margin:0;font-family:'Courier New',monospace;font-size:34px;font-weight:bold;letter-spacing:4px;">${esc(entryCode || ticketNumber)}</p>
            ${entryCode ? `<p style="margin:6px 0 0;font-family:'Courier New',monospace;font-size:14px;">${esc(ticketNumber)}</p>` : ''}
          </div>`,
      button: { label: 'Open your ticket', url: `${APP_URL}/tickets` },
    }),
  };
}
