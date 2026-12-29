import nodemailer from 'nodemailer';
import { appUrl, env } from '../config/env.js';

function transporter() {
  if (!env.SMTP_HOST) return null;
  return nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT ?? 587,
    secure: env.SMTP_PORT === 465,
    auth: env.SMTP_USER && env.SMTP_PASS
      ? { user: env.SMTP_USER, pass: env.SMTP_PASS }
      : undefined,
  });
}

export async function sendPasswordResetEmail(to: string, token: string): Promise<void> {
  const link = `${appUrl}/reset-password?token=${encodeURIComponent(token)}`;
  const mailer = transporter();

  if (!mailer) {
    if (env.NODE_ENV === 'production') {
      throw new Error('SMTP is not configured; cannot send password reset email');
    }
    console.info(`[LifeOS] Password reset link for ${to}: ${link}`);
    return;
  }

  const from = env.SMTP_FROM ?? env.SMTP_USER ?? 'no-reply@lifeos.app';
  await mailer.sendMail({
    from,
    to,
    subject: 'Reset your LifeOS password',
    text: `Use this link to reset your LifeOS password (valid for 1 hour):\n\n${link}\n\nIf you did not request this, you can ignore this email.`,
    html: `<p>Use the link below to reset your LifeOS password. It is valid for 1 hour.</p><p><a href="${link}">Reset password</a></p><p>If you did not request this, you can ignore this email.</p>`,
  });
}
