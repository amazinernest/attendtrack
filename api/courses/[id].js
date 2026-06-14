// api/courses/[id].js
// GET    /api/courses/:id  -> get one course (with students + attendance)
// PATCH  /api/courses/:id  -> update course details (and optionally activeWeeks/currentWeek)
// DELETE /api/courses/:id  -> delete a course and all its students/attendance

const { sql } = require('@vercel/postgres');
const { requireAuth } = require('../../lib/auth');

module.exports = async (req, res) => {
  const user = requireAuth(req, res);
  if (!user) return;

  const { id } = req.query;
  const courseId = parseInt(id, 10);
  if (!Number.isInteger(courseId)) {
    return res.status(400).json({ error: 'Invalid course id.' });
  }

  // Verify ownership for every operation below.
  const ownerCheck = await sql`SELECT id FROM courses WHERE id = ${courseId} AND user_id = ${user.uid}`;
  if (ownerCheck.rows.length === 0) {
    return res.status(404).json({ error: 'Course not found.' });
  }

  if (req.method === 'GET') return handleGet(courseId, res);
  if (req.method === 'PATCH') return handleUpdate(courseId, req, res);
  if (req.method === 'DELETE') return handleDelete(courseId, res);

  return res.status(405).json({ error: 'Method not allowed' });
};

async function handleGet(courseId, res) {
  try {
    const courseResult = await sql`
      SELECT id, code, title, department, session, level, active_weeks, current_week
      FROM courses WHERE id = ${courseId}
    `;
    const course = courseResult.rows[0];

    const studentsResult = await sql`
      SELECT s.id, s.name, s.matric,
             COALESCE(json_agg(json_build_object('week', a.week, 'present', a.present)) FILTER (WHERE a.id IS NOT NULL), '[]') AS attendance
      FROM students s
      LEFT JOIN attendance a ON a.student_id = s.id
      WHERE s.course_id = ${courseId}
      GROUP BY s.id
      ORDER BY s.sort_order ASC, s.id ASC
    `;

    const students = studentsResult.rows.map(s => {
      const attendance = {};
      for (let w = 1; w <= 15; w++) attendance[w] = false;
      (s.attendance || []).forEach(a => { attendance[a.week] = a.present; });
      return { id: s.id, name: s.name, matric: s.matric, attendance };
    });

    return res.status(200).json({
      id: course.id,
      code: course.code,
      title: course.title,
      department: course.department,
      session: course.session,
      level: course.level,
      activeWeeks: course.active_weeks || [1],
      currentWeek: course.current_week || 1,
      students
    });
  } catch (err) {
    console.error('Get course error:', err);
    return res.status(500).json({ error: 'Could not load course.' });
  }
}

async function handleUpdate(courseId, req, res) {
  const { code, title, department, session, level, activeWeeks, currentWeek } = req.body || {};

  try {
    // Build a partial update — only set fields the client actually sent.
    if (code !== undefined) await sql`UPDATE courses SET code = ${code} WHERE id = ${courseId}`;
    if (title !== undefined) await sql`UPDATE courses SET title = ${title} WHERE id = ${courseId}`;
    if (department !== undefined) await sql`UPDATE courses SET department = ${department} WHERE id = ${courseId}`;
    if (session !== undefined) await sql`UPDATE courses SET session = ${session} WHERE id = ${courseId}`;
    if (level !== undefined) await sql`UPDATE courses SET level = ${level} WHERE id = ${courseId}`;
    if (Array.isArray(activeWeeks)) await sql`UPDATE courses SET active_weeks = ${activeWeeks} WHERE id = ${courseId}`;
    if (currentWeek !== undefined) await sql`UPDATE courses SET current_week = ${currentWeek} WHERE id = ${courseId}`;

    await sql`UPDATE courses SET updated_at = NOW() WHERE id = ${courseId}`;

    return res.status(200).json({ message: 'Course updated.' });
  } catch (err) {
    console.error('Update course error:', err);
    return res.status(500).json({ error: 'Could not update course.' });
  }
}

async function handleDelete(courseId, res) {
  try {
    await sql`DELETE FROM courses WHERE id = ${courseId}`;
    return res.status(200).json({ message: 'Course deleted.' });
  } catch (err) {
    console.error('Delete course error:', err);
    return res.status(500).json({ error: 'Could not delete course.' });
  }
}
