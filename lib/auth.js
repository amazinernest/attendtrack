// lib/auth.js
// Shared authentication helpers used by every API route.

const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET;
const TOKEN_EXPIRY = '30d';

if (!JWT_SECRET) {
  // Fail loudly at runtime rather than silently signing tokens with "undefined".
  console.error('JWT_SECRET environment variable is not set.');
}

/**
 * Signs a JWT for the given user id + email.
 */
function signToken(user) {
  return jwt.sign(
    { uid: user.id, email: user.email },
    JWT_SECRET,
    { expiresIn: TOKEN_EXPIRY }
  );
}

/**
 * Verifies the Authorization: Bearer <token> header on a request.
 * Returns the decoded payload ({ uid, email }) or null if invalid/missing.
 */
function getUserFromRequest(req) {
  const header = req.headers.authorization || req.headers.Authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice(7);
  try {
    return jwt.verify(token, JWT_SECRET);
  } catch (e) {
    return null;
  }
}

/**
 * Express/Vercel-style helper: responds with 401 if no valid user, otherwise
 * returns the decoded user payload.
 */
function requireAuth(req, res) {
  const user = getUserFromRequest(req);
  if (!user) {
    res.status(401).json({ error: 'Unauthorized. Please sign in again.' });
    return null;
  }
  return user;
}

module.exports = { signToken, getUserFromRequest, requireAuth };
