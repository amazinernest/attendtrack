// api/attendance.js
// POST /api/attendance
// Body: { studentId, week, present }
// Upserts a single attendance record. Designed to be called on every tick
// in the register UI, so it stays as small and fast as possible.

const { sql } = require('@vercel/postgres');
const { requireAuth } = require('../lib/auth');

module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const user = requireAuth(req, res);
  if (!user) return;

  const { studentId, week, present } = req.body || {};

  if (!Number.isInteger(studentId) || !Number.isInteger(week) || week < 1 || week > 15) {
    return res.status(400).json({ error: 'studentId and week (1-15) are required.' });
  }

  try {
    // Verify the student belongs to a course owned by this user before writing.
    const ownerCheck = await sql`
      SELECT s.id FROM students s
      JOIN courses c ON c.id = s.course_id
      WHERE s.id = ${studentId} AND c.user_id = ${user.uid}
    `;
    if (ownerCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Student not found.' });
    }

    await sql`
      INSERT INTO attendance (student_id, week, present)
      VALUES (${studentId}, ${week}, ${!!present})
      ON CONFLICT (student_id, week) DO UPDATE SET present = ${!!present}
    `;

    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error('Attendance update error:', err);
    return res.status(500).json({ error: 'Could not save attendance.' });
  }
};
