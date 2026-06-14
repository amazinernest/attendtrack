// lib/email.js
// Sends transactional emails via Resend (https://resend.com).
// Free tier: 3,000 emails/month, 100/day. Sign up, verify a domain (or use
// the default onboarding@resend.dev sender for testing), and set
// RESEND_API_KEY in your Vercel environment variables.

const { Resend } = require('resend');

const resend = new Resend(process.env.RESEND_API_KEY);

// Use your own verified domain in production, e.g. "AttendTrack <noreply@attendtrack.app>"
const FROM_ADDRESS = process.env.EMAIL_FROM || 'AttendTrack <onboarding@resend.dev>';

/**
 * Sends a password reset email containing a link with the reset token.
 * appUrl should be the deployed app's base URL, e.g. https://attendtrack.vercel.app
 */
async function sendPasswordResetEmail({ to, firstName, resetUrl }) {
  return resend.emails.send({
    from: FROM_ADDRESS,
    to,
    subject: 'Reset your AttendTrack password',
    html: `
      <div style="font-family:Arial,sans-serif;max-width:480px;margin:0 auto;padding:24px">
        <h2 style="color:#1A3828">AttendTrack</h2>
        <p>Hi ${escapeHtml(firstName || 'there')},</p>
        <p>We received a request to reset your AttendTrack password. Click the button below to choose a new password. This link expires in 1 hour.</p>
        <p style="margin:32px 0">
          <a href="${resetUrl}" style="background:#D4AF37;color:#0C1A14;padding:12px 28px;border-radius:8px;text-decoration:none;font-weight:600;display:inline-block">
            Reset Password
          </a>
        </p>
        <p style="font-size:13px;color:#888">If you didn't request this, you can safely ignore this email — your password will remain unchanged.</p>
        <p style="font-size:12px;color:#aaa;margin-top:32px">If the button doesn't work, copy and paste this link into your browser:<br>${resetUrl}</p>
      </div>
    `
  });
}

function escapeHtml(s) {
  return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

module.exports = { sendPasswordResetEmail };
