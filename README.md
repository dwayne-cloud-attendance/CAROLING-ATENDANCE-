# Caroling Attendance & Earnings

This project provides:
- Host email/password login.
- Student list and private attendance links (no student login).
- Attendance sessions, including multiple sessions on the same date.
- Earnings records by date.
- Monthly calculation: 50% savings, 50% student distribution.
- Student share = attendance count / all attendance units × student fund.
- Student pages show only that student's attendance history; they do not show money or other students.

## Setup

### 1. Create Supabase project
Create a project at https://supabase.com. In **SQL Editor**, run the complete `supabase/schema.sql`.

### 2. Create the host account
In Supabase **Authentication → Users**, add the host's email and password. Copy the user's UUID. In SQL Editor run:
```sql
insert into public.host_users(user_id) values ('PASTE-HOST-USER-UUID-HERE');
```
Only UUIDs in `host_users` can access the host dashboard. Do not enable public signups.

### 3. Configure the website
Copy `.env.example` to `.env` and fill in the Supabase Project URL and anon/public key from Project Settings → API.
Never put the Supabase service-role key in this website.

### 4. Run locally
```bash
npm install
npm run dev
```

### 5. Publish
Import this repository into Vercel, add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` as environment variables, then deploy.

## Important notes
- The selected month controls both earnings and attendance used in the estimate.
- If a student has no attendance in the month, they receive no share for that month.
- The host should review the estimate and confirm payments manually.
- Student links are bearer links: anyone who receives a link can view that student's attendance. Share privately and regenerate/disable links if exposed.
- This is a starter implementation. Before using it for real student records or money, test with sample data, review privacy requirements, and arrange a trusted adult/administrator to review the database setup and access.
- To disable a student's link, set `active = false` for that student in Supabase. To create a replacement link, update `public_token` with a new random token generated securely.
