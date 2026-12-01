# Class Schedule Management System (CSMS)

React + TypeScript + Vite + Tailwind + Supabase. Roles: **admin**, **instructor**, **student**.
Nothing to deploy besides the SQL file: there are no Edge Functions.

## Set up (once)

1. **Database.** Supabase dashboard → *SQL Editor* → paste all of `supabase/setup.sql` → *Run*.
   ⚠ This **deletes everything** (all tables, all data, all login accounts) and rebuilds it empty.
2. **Turn off public sign-up.** *Authentication → Sign In / Providers* → switch **Allow new users to sign up** OFF.
   (Important: any account that isn't a student/instructor becomes an admin.)
3. **Create your admin.** *Authentication → Users → Add user → Create new user*, tick **Auto Confirm User**.
   That person is an admin and can sign in right away.
4. **Run the app.** The Supabase URL and key go in `.env` (see `.env.example`), then:
   ```bash
   npm install
   npm run dev
   ```
5. In the app, as admin: *Programs & Years* → add a program and the year levels (1, 2, 3, 4…), then *Sections*, then add students / instructors.

## How people sign in

| Who | Email | Password |
|---|---|---|
| Student | `surname-firstname@nwssu.com` | `CSMS@12345` |
| Instructor | `surname-firstname@nwssu.com` | `Csms@nwssu` |
| Admin | whatever you entered in step 3 | what you set in step 3 |

- The login is created the moment you add the student / instructor (or import the CSV). Nothing else to click.
- The email is lower case with spaces and symbols removed: *Juan Dela Cruz* → `delacruz-juan@nwssu.com`. If two people would get the same email, the second gets a number (`delacruz-juan2@…`). The Students / Instructors tables show each person's login email.
- Everyone can change their own **password** and **email** after signing in (*My Profile*; admins: *My Account*).
- Forgot a password? Admin → Students / Instructors → the key icon puts it back to the default.
- Archiving a student / instructor also blocks their login; restoring turns it back on.

To change the email domain or the default passwords, edit `make_login_email()` and `default_password()` near the top of the "LOGINS" section in `supabase/setup.sql` and run the file again (which wipes the data again), or change the functions only by running just those two `create or replace function` blocks.

## Student CSV import

Columns: `student_number,surname,first_name,program_code,year_number,section_name` (use the *Template* button).
The program, year and section must already exist. The import is all-or-nothing.

## Behind a tunnel (Cloudflare etc.)

`vite.config.ts` already allows `*.trycloudflare.com`. Add other hosts to `server.allowedHosts`.
