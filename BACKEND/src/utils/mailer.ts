import nodemailer from 'nodemailer';
import { env } from '../config/env.js';

export function isSmtpConfigured(): boolean {
  return Boolean(env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS);
}

export function createTransporter() {
  if (!isSmtpConfigured()) return null;

  return nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_SECURE,
    auth: {
      user: env.SMTP_USER,
      pass: env.SMTP_PASS,
    },
  });
}

export function renderEmailTemplate(
  template: string,
  vars: {
    contactName: string;
    companyName: string;
    country: string;
    city: string;
    category: string;
    myCompany: string;
    senderName: string;
    signature: string;
  }
): string {
  const map: Record<string, string> = {
    '{{ContactName}}': vars.contactName || 'Procurement Team',
    '{{CompanyName}}': vars.companyName || 'Valued Partner',
    '{{Country}}': vars.country || 'your market',
    '{{City}}': vars.city || 'your port',
    '{{Category}}': vars.category || 'our export line',
    '{{MyCompany}}': vars.myCompany,
    '{{SenderName}}': vars.senderName,
    '{{Signature}}': vars.signature,
  };

  let output = template;
  for (const [token, value] of Object.entries(map)) {
    output = output.split(token).join(value);
  }
  return output;
}
