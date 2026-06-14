# AttendTrack — Full-Stack Setup Guide

AttendTrack now has a real backend: lecturers can register, sign in, recover
forgotten passwords by email, and their courses/students/attendance are
stored in a database instead of the browser — so the same account works
across devices.

## Stack

| Part | Technology |
|---|---|
| Frontend | Single `index.html` (HTML/CSS/JS, no build step) |
| API | Vercel Serverless Functions (Node.js) |
| Database | Vercel Postgres (Neon) |
| Auth | JWT + bcrypt password hashing |
| Email | Resend (password reset links) |

Everything deploys together as **one Vercel project** — one dashboard, one URL.

---

## 1. Create accounts (all free)

1. **GitHub** — github.com (to host the code)
2. **Vercel** — vercel.com (sign up with GitHub)
3. **Resend** — resend.com (for password reset emails — 3,000 free emails/month)

---

## 2. Push the code to GitHub

1. Create a new repository on GitHub, e.g. `attendtrack`
2. Upload **all files in this folder** (keeping the folder structure):
   - `index.html`
   - `vercel.json`
   - `package.json`
   - `schema.sql`
   - `.env.example`
   - `api/` folder (with `auth/`, `courses/` subfolders and all `.js` files)
   - `lib/` folder
   - `public/reset-password.html`

   On GitHub's web UI: **Add file → Upload files**, then drag the entire folder contents in (GitHub preserves subfolder structure when you drag folders).

---

## 3. Import into Vercel

1. Go to vercel.com/dashboard → **Add New → Project**
2. Import your `attendtrack` repository
3. Framework Preset: **Other**
4. Click **Deploy** (it will deploy successfully but the app won't work yet — no database or secrets configured)

---

## 4. Add a database

1. In your Vercel project, go to the **Storage** tab
2. Click **Create Database → Postgres**
3. Follow the prompts to create and connect it to your project (this automatically sets `POSTGRES_URL` and related env vars)
4. Once created, open the **Query** tab in the database dashboard
5. Copy the entire contents of `schema.sql` from this folder, paste it into the query editor, and run it — this creates all the tables

---

## 5. Set environment variables

In your Vercel project → **Settings → Environment Variables**, add:

| Name | Value |
|---|---|
| `JWT_SECRET` | A long random string. Generate one by running this on your computer (requires Node.js): `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
| `RESEND_API_KEY` | From your Resend dashboard → API Keys |
| `EMAIL_FROM` | `AttendTrack <onboarding@resend.dev>` (use this for testing — see step 6 for production) |

`POSTGRES_URL` should already be set automatically from step 4.

After adding these, go to **Deployments** and click **Redeploy** on the latest deployment so the new environment variables take effect.

---

## 6. (Optional) Use your own domain for emails

By default, password reset emails are sent from Resend's shared `onboarding@resend.dev` address, which works fine for testing but may land in spam for real users.

To use your own domain:
1. In Resend, go to **Domains → Add Domain**
2. Add the DNS records Resend gives you (at your domain registrar)
3. Once verified, change `EMAIL_FROM` to e.g. `AttendTrack <noreply@yourdomain.com>`

---

## 7. Test it

Visit your Vercel URL (e.g. `https://attendtrack.vercel.app`):

1. Click **Get started** → register a new account
2. You should land on the dashboard — try **New course** and upload a class list
3. Sign out, sign back in — your course should still be there
4. Try **Forgot password** — check the email inbox for the reset link (check spam folder if using the test sender)
5. Open the app on a different browser/device and sign in with the same account — your courses should appear there too

---

## How data flows

- **Sign up / sign in** → `/api/auth/register` and `/api/auth/login` return a JWT, stored in the browser's `localStorage` as `at2_token`
- **Every API request** sends `Authorization: Bearer <token>` — the server verifies it and looks up `user_id` from the token, never trusting a user ID sent by the client
- **Courses, students, attendance** all live in Postgres, scoped to `user_id` — one lecturer can never see another's data
- **Forgot password** generates a random token stored in `password_resets` with a 1-hour expiry, emailed as a link to `/reset-password.html?token=...`
- Ticking a single attendance box calls `/api/attendance` (one row update); "Mark all present/absent" calls `/api/attendance-bulk` (one query for the whole class, even at 1000 students)

---

## Local development (optional)

If you have Node.js installed:

```bash
npm install -g vercel
npm install
vercel link        # link to your Vercel project
vercel env pull .env.local   # pull environment variables
vercel dev          # starts local dev server with API routes working
```

---

## Troubleshooting

- **"Could not load courses" after login** → check `POSTGRES_URL` is set and `schema.sql` has been run
- **Register/login fails with 500 error** → check `JWT_SECRET` is set, then redeploy
- **Password reset email never arrives** → check `RESEND_API_KEY` is correct, check spam folder, check Resend dashboard's **Logs** tab for delivery status
- **"Unauthorized" errors after working fine before** → the JWT expired (30 days) or `JWT_SECRET` was changed — sign in again
