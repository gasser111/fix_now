# FIX NOW — Full-stack home services booking platform

Fix Now is a responsive home-maintenance booking application built with React, Vite, Supabase Authentication, PostgreSQL and Vercel serverless API functions.

## Features
- Customer registration and login with Supabase Auth.
- Booking creation, history and cancellation.
- Provider workspace: browse unassigned pending jobs, accept jobs and mark assigned jobs complete.
- Admin dashboard: platform totals, user management, role assignment and booking overview.
- Server-side authorization for protected API actions.
- PostgreSQL constraints, indexes, profile creation trigger and Row Level Security (RLS).
- Responsive desktop and mobile design.

## Technology
- Frontend: React 18 + Vite
- Authentication/database: Supabase Auth + PostgreSQL
- Backend: Vercel serverless function in `api/[...path].js`
- Hosting: Vercel

## 1. Configure Supabase
1. Create a project at https://supabase.com/dashboard.
2. Open **SQL Editor**.
3. Copy and run the complete `supabase/schema.sql` script from this repository.
4. In **Project Settings → API** (or API Keys), copy your Project URL, Publishable/anon key, and Service Role key.
5. Never expose the Service Role key in browser code or commit it to GitHub.

The SQL creates `profiles`, `services`, and `bookings`, plus the auth profile trigger, indexes, RLS policies and four service categories.

## 2. Create your first admin
1. Register a normal account on the website.
2. In Supabase, open **Authentication → Users** and copy the account's User UID.
3. Run this in Supabase SQL Editor, replacing the placeholder:

```sql
update public.profiles
set role = 'admin'
where id = 'PASTE-YOUR-AUTH-USER-UUID-HERE';
```

4. Sign out and sign back in. The Admin link will appear.
5. Use the Admin dashboard to promote registered users to Provider.

Never allow public self-registration as admin.

## 3. Run locally
Requirements: Node.js 20+ and npm.

```bash
git clone https://github.com/gasser111/Fix_Now.git
cd Fix_Now
npm install
```

Create a local `.env` file using these values:

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_PUBLISHABLE_OR_ANON_KEY
SUPABASE_URL=https://YOUR_PROJECT.supabase.co
SUPABASE_SERVICE_ROLE_KEY=YOUR_SUPABASE_SERVICE_ROLE_KEY
```

Run `npx vercel dev` to run the Vite frontend together with the `/api` serverless functions locally. The Vercel CLI may ask you to log in and link the project. `npm run dev` starts only the Vite frontend and does not run the backend API.

## 4. Deploy to Vercel
1. Import `gasser111/Fix_Now` at https://vercel.com/new.
2. Build command: `npm run build`; output directory: `dist`.
3. In **Project Settings → Environment Variables**, add all four variables listed above.
4. Add them to Production (and Preview if needed).
5. Redeploy after adding or changing environment variables.

The API is deployed as a Vercel Node.js serverless function. It verifies the Supabase access token and checks the user's role before privileged operations.

## API routes
- `GET /api/services` — public active services.
- `GET /api/bookings` — current user's bookings; providers see assigned and unassigned pending jobs; admins see all.
- `POST /api/bookings` — create a booking as a customer.
- `PATCH /api/bookings/:id` — customer cancellation, provider acceptance/completion, or admin status management.
- `GET /api/admin/users` — admin-only user list.
- `PATCH /api/admin/users/:id/role` — admin-only role assignment.
- `GET /api/admin/summary` — admin-only dashboard totals.

## Security and launch notes
- Never commit `.env` or expose `SUPABASE_SERVICE_ROLE_KEY` in browser code.
- The service role key is used only server-side after verifying the access token and role.
- Customer/provider actions are checked by the API; profile grants prevent users changing their own role.
- Configure Supabase Auth email confirmation and production redirect URLs before launch.
- Before a public commercial launch, add rate limiting, monitoring, backups, privacy policy and terms.

## Deployment status
The source code and configuration are committed to GitHub. A live database and hosted deployment still require your own Supabase and Vercel projects and their environment variables; no credentials are included in source control.
