// api/auth/reset-password.js
// POST /api/auth/reset-password
// Body: { token, password }

const bcrypt = require('bcryptjs');
const { sql } = require('@vercel/postgres');

module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { token, password } = req.body || {};

  if (!token || !password) {
    return res.status(400).json({ error: 'Token and new password are required.' });
  }
  if (password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters.' });
  }

  try {
    const result = await sql`
      SELECT id, user_id, expires_at, used FROM password_resets WHERE token = ${token}
    `;

    if (result.rows.length === 0) {
      return res.status(400).json({ error: 'This reset link is invalid. Please request a new one.' });
    }

    const reset = result.rows[0];

    if (reset.used) {
      return res.status(400).json({ error: 'This reset link has already been used. Please request a new one.' });
    }
    if (new Date(reset.expires_at) < new Date()) {
      return res.status(400).json({ error: 'This reset link has expired. Please request a new one.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    await sql`UPDATE users SET password_hash = ${passwordHash} WHERE id = ${reset.user_id}`;
    await sql`UPDATE password_resets SET used = TRUE WHERE id = ${reset.id}`;

    return res.status(200).json({ message: 'Your password has been reset. You can now sign in.' });
  } catch (err) {
    console.error('Reset password error:', err);
    return res.status(500).json({ error: 'Something went wrong. Please try again.' });
  }
};
