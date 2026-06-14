// api/attendance-bulk.js
// POST /api/attendance-bulk
// Body: { courseId, week, present }
// Marks every student in a course present/absent for one week in a single
// request — used by "Mark all present" / "Mark all absent" so a 1000-student
// class doesn't trigger 1000 individual API calls.

const { sql } = require('@vercel/postgres');
const { requireAuth } = require('../lib/auth');

module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const user = requireAuth(req, res);
  if (!user) return;

  const { courseId, week, present } = req.body || {};

  if (!Number.isInteger(courseId) || !Number.isInteger(week) || week < 1 || week > 15) {
    return res.status(400).json({ error: 'courseId and week (1-15) are required.' });
  }

  try {
    const ownerCheck = await sql`SELECT id FROM courses WHERE id = ${courseId} AND user_id = ${user.uid}`;
    if (ownerCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Course not found.' });
    }

    // Insert/update attendance for every student in the course for this week in one statement.
    await sql`
      INSERT INTO attendance (student_id, week, present)
      SELECT s.id, ${week}, ${!!present}
      FROM students s WHERE s.course_id = ${courseId}
      ON CONFLICT (student_id, week) DO UPDATE SET present = ${!!present}
    `;

    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error('Bulk attendance error:', err);
    return res.status(500).json({ error: 'Could not update attendance.' });
  }
};
