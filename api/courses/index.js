// api/courses/index.js
// GET  /api/courses          -> list all courses (with students + attendance) for the logged-in user
// POST /api/courses          -> create a new course
//   Body: { code, title, department, session, level, students: [{name, matric}] }

const { sql } = require('@vercel/postgres');
const { requireAuth } = require('../../lib/auth');

module.exports = async (req, res) => {
  const user = requireAuth(req, res);
  if (!user) return;

  if (req.method === 'GET') {
    return handleList(user, res);
  }
  if (req.method === 'POST') {
    return handleCreate(user, req, res);
  }
  return res.status(405).json({ error: 'Method not allowed' });
};

async function handleList(user, res) {
  try {
    const coursesResult = await sql`
      SELECT id, code, title, department, session, level, active_weeks, current_week
      FROM courses WHERE user_id = ${user.uid} ORDER BY created_at ASC
    `;

    const courses = [];
    for (const course of coursesResult.rows) {
      const studentsResult = await sql`
        SELECT s.id, s.name, s.matric,
               COALESCE(json_agg(json_build_object('week', a.week, 'present', a.present)) FILTER (WHERE a.id IS NOT NULL), '[]') AS attendance
        FROM students s
        LEFT JOIN attendance a ON a.student_id = s.id
        WHERE s.course_id = ${course.id}
        GROUP BY s.id
        ORDER BY s.sort_order ASC, s.id ASC
      `;

      const students = studentsResult.rows.map(s => {
        const attendance = {};
        for (let w = 1; w <= 15; w++) attendance[w] = false;
        (s.attendance || []).forEach(a => { attendance[a.week] = a.present; });
        return { id: s.id, name: s.name, matric: s.matric, attendance };
      });

      courses.push({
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
    }

    return res.status(200).json({ courses });
  } catch (err) {
    console.error('List courses error:', err);
    return res.status(500).json({ error: 'Could not load courses.' });
  }
}

async function handleCreate(user, req, res) {
  const { code, title, department, session, level, students } = req.body || {};

  if (!code || !title) {
    return res.status(400).json({ error: 'Course code and title are required.' });
  }
  if (!Array.isArray(students) || students.length === 0) {
    return res.status(400).json({ error: 'At least one student is required.' });
  }

  try {
    const courseResult = await sql`
      INSERT INTO courses (user_id, code, title, department, session, level, active_weeks, current_week)
      VALUES (${user.uid}, ${code}, ${title}, ${department || null}, ${session || null}, ${level || null}, ARRAY[1], 1)
      RETURNING id
    `;
    const courseId = courseResult.rows[0].id;

    // Insert students. For large rosters, batch using multi-row INSERTs built
    // from a values list to avoid one round trip per student. Chunked at 2000
    // students per query (8000 params) — safely under Postgres's 65535 param
    // limit even for a single combined faculty class list.
    const CHUNK_SIZE = 2000;
    for (let start = 0; start < students.length; start += CHUNK_SIZE) {
      const chunk = students.slice(start, start + CHUNK_SIZE);
      const values = [];
      const params = [];
      chunk.forEach((s, i) => {
        params.push(courseId, s.name, s.matric || '', start + i);
        const base = params.length - 4;
        values.push(`($${base + 1}, $${base + 2}, $${base + 3}, $${base + 4})`);
      });

      // @vercel/postgres sql`` template doesn't support dynamic VALUES lists directly,
      // so we build the query string and use sql.query with positional params.
      const insertQuery = `
        INSERT INTO students (course_id, name, matric, sort_order)
        VALUES ${values.join(',')}
      `;
      await sql.query(insertQuery, params);
    }

    return res.status(201).json({ id: courseId, message: `Course created with ${students.length} students.` });
  } catch (err) {
    console.error('Create course error:', err);
    return res.status(500).json({ error: 'Could not create course.' });
  }
}
