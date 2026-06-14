// api/auth/login.js
// POST /api/auth/login
// Body: { email, password }

const bcrypt = require('bcryptjs');
const { sql } = require('@vercel/postgres');
const { signToken } = require('../../lib/auth');

module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { email, password } = req.body || {};

  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required.' });
  }

  try {
    const normalizedEmail = email.trim().toLowerCase();

    const result = await sql`
      SELECT id, first_name, last_name, institution, email, password_hash
      FROM users WHERE email = ${normalizedEmail}
    `;

    if (result.rows.length === 0) {
      return res.status(401).json({ error: 'Email or password is incorrect.' });
    }

    const user = result.rows[0];
    const valid = await bcrypt.compare(password, user.password_hash);

    if (!valid) {
      return res.status(401).json({ error: 'Email or password is incorrect.' });
    }

    const token = signToken({ id: user.id, email: user.email });

    return res.status(200).json({
      token,
      user: {
        id: user.id,
        firstName: user.first_name,
        lastName: user.last_name,
        institution: user.institution,
        email: user.email
      }
    });
  } catch (err) {
    console.error('Login error:', err);
    return res.status(500).json({ error: 'Something went wrong. Please try again.' });
  }
};
