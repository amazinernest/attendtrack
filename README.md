# AttendTrack

An attendance register for university lecturers. Lecturers sign in, manage their courses and students, and mark attendance from any device.

## What it does

- Lecturer accounts with password reset by email
- Courses and student lists stored in a database, so the same account works on every device
- Single and bulk attendance marking

## Built with

| Part | Technology |
| --- | --- |
| Interface | One `index.html` file, with no build step |
| API | Vercel serverless functions in `api/` |
| Database | PostgreSQL, with tables in `schema.sql` |
| Sign in | JSON Web Tokens and bcrypt password hashing |
| Email | Resend |

## Set it up

Follow [SETUP.md](SETUP.md). It covers the database, the environment variables and the first deployment.
