# Class Schedule Management System (CSMS)

React + TypeScript + Vite + Tailwind CSS v4 + Supabase (Auth, PostgreSQL, RLS).
Roles: **admin**, **instructor**, **student**. Sections connect students to schedules.

## 1. Run locally
```bash
npm install
cp .env.example .env.local      # fill in your Supabase URL + publishable (anon) key
npm run dev
```

## 2. Set up Supabase
1. Create a project at supabase.com.
2. SQL Editor → run, in order: `supabase/migrations/0001_schema.sql`, `0002_functions.sql`, `0003_rls.sql`, `0004_hardening.sql`, `0005_email_change.sql`, `0006_semester_rules.sql` (existing databases: just run whichever of 0004–0006 you haven't yet), then (optional) `supabase/seed.sql`.
3. **Authentication → Email**: keep "Confirm email" ON. In **Email Templates → Confirm signup**, show the code:
   `<h2>Your verification code</h2><p>{{ .Token }}</p>` (the app's /verify page asks for this 6-digit code).
   For **changing email** (Profile → Change email): in **Authentication → Email**, turn **OFF "Secure email change"** (otherwise Supabase also demands a confirmation from the old address and the single-code flow won't work), and set the **Change Email Address** template to the same code body: `<h2>Your verification code</h2><p>{{ .Token }}</p>`.
4. **Authentication → URL Configuration**: add your site URL and `http://localhost:5173/reset-password` as redirect URLs.
5. **First admin**: sign up in the app (or the Supabase dashboard), then run
   `update public.profiles set role = 'admin' where email = 'you@example.com';`

## 3. How the key flows work
- **Students**: admin imports the roster (Students → Import CSV; template included). Student registers with student number + school email + password → enters the emailed code → `link_student_record()` claims the roster row atomically. Program/year/section come only from the roster. The roster row must have an email, and it must equal the student's *verified* account email, so knowing a student number is not enough to claim it. After signing in, a student can switch to a personal email (Profile → Change email): a code is sent to the new address and the login email only changes once it is entered. Every failure returns the same message (no roster leakage). If the roster is imported after the student registered, the "couldn't verify" screen has a **Try again** button.
- **Instructors**: admin creates the instructor record (with email). When that person signs up and verifies the same email, `link_instructor_account()` links them and sets role = instructor.
- **Profiles are always created as `student`**; only an admin can change a role (RLS). A trigger stops an admin from demoting/deactivating themselves and from removing the last active admin.
- **Conflicts**: pre-checked in the UI (`utils/scheduleValidation.ts`) and enforced by PostgreSQL exclusion constraints (instructor / room / section, per semester + day + time range; back-to-back is allowed). A trigger also rejects inactive references, subject/room type mismatches, subjects not offered for the section's program/year, classes outside 7:00 AM–8:30 PM, and new/edited classes in a semester that already ended (archiving stays allowed; "today" is Asia/Manila time, see 0006).
- **Instructor/student schedules** are read through the `my_schedule()` RPC, so those roles never need direct access to instructors/rooms tables.

## 4. Deploy (Cloudflare Pages)
Build command `npm run build`, output `dist`, set the two `VITE_` env vars. `public/_redirects` provides the SPA fallback.

## 5. Notes / deviations from the plan
- Generic `ResourcePage` + `crudService` power the simple admin modules instead of one hand-written file each.
- Postponed per the MVP list: PDF export, reports, notifications, auto-scheduling. Print works via the browser (`Print` button).
- `supabase/functions/` is empty: no Edge Function was needed for the MVP.
- Add `schedule_assignments`, `student_section_history`, `academic_years` later when needed.
