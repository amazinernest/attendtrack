// api/auth/forgot-password.js
// POST /api/auth/forgot-password
// Body: { email }
//
// Always returns a generic success message regardless of whether the email
// exists, to avoid leaking which emails are registered.

const crypto = require('crypto');
const { sql } = require('@vercel/postgres');
const { sendPasswordResetEmail } = require('../../lib/email');

const RESET_TOKEN_TTL_MS = 60 * 60 * 1000; // 1 hour

module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { email } = req.body || {};
  if (!email) {
    return res.status(400).json({ error: 'Email is required.' });
  }

  const GENERIC_MESSAGE = { message: 'If an account exists for that email, a password reset link has been sent.' };

  try {
    const normalizedEmail = email.trim().toLowerCase();

    const result = await sql`SELECT id, first_name, email FROM users WHERE email = ${normalizedEmail}`;

    if (result.rows.length === 0) {
      // Don't reveal whether the account exists.
      return res.status(200).json(GENERIC_MESSAGE);
    }

    const user = result.rows[0];
    const token = crypto.randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MS);

    await sql`
      INSERT INTO password_resets (user_id, token, expires_at)
      VALUES (${user.id}, ${token}, ${expiresAt.toISOString()})
    `;

    // Build the reset link pointing back at the deployed frontend.
    // VERCEL_URL is set automatically by Vercel; APP_URL can override it for custom domains.
    const baseUrl = process.env.APP_URL || `https://${process.env.VERCEL_URL}`;
    const resetUrl = `${baseUrl}/reset-password.html?token=${token}`;

    await sendPasswordResetEmail({ to: user.email, firstName: user.first_name, resetUrl });

    return res.status(200).json(GENERIC_MESSAGE);
  } catch (err) {
    console.error('Forgot password error:', err);
    // Still return the generic message so the frontend doesn't leak errors about email sending.
    return res.status(200).json(GENERIC_MESSAGE);
  }
};
