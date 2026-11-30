-- =====================================================================
-- Sample data for development. Safe to re-run.
-- =====================================================================
insert into public.programs (program_code, program_name) values
  ('BSCS', 'Bachelor of Science in Computer Science'),
  ('BSIT', 'Bachelor of Science in Information Technology')
on conflict do nothing;

insert into public.year_levels (year_number, year_name) values
  (1,'1st Year'),(2,'2nd Year'),(3,'3rd Year'),(4,'4th Year')
on conflict do nothing;

insert into public.sections (program_id, year_level_id, section_name)
select p.id, y.id, s.name
from public.programs p cross join public.year_levels y cross join (values ('A'),('B')) as s(name)
on conflict do nothing;

insert into public.rooms (room_code, room_name, building, capacity, room_type) values
  ('R101','Room 101','Main Building',40,'lecture'),
  ('R102','Room 102','Main Building',40,'lecture'),
  ('LAB1','Computer Lab 1','IT Building',35,'laboratory')
on conflict do nothing;

-- dates are relative to today so the sample semester is always current (editing/adding classes is blocked after end_date)
insert into public.semesters (academic_year, semester_name, start_date, end_date, is_active) values
  ('2026-2027','1st Semester', current_date - 30, current_date + 120, true)
on conflict do nothing;

insert into public.subjects (subject_code, subject_name, units, lecture_hours, lab_hours, required_room_type) values
  ('CS101','Introduction to Computing',3,2,3,'laboratory'),
  ('GE101','Understanding the Self',3,3,0,'lecture')
on conflict do nothing;

-- ---------------------------------------------------------------------
-- FIRST ADMIN: 1) sign up / invite a user in Supabase Auth,
--              2) then run (replace the email):
--
--   update public.profiles set role = 'admin' where email = 'you@example.com';
--
-- Students / instructors: the admin adds the roster rows / instructor records (with their emails) in the
-- app, then clicks "Create accounts" on the Students / Instructors page. Each person receives their email
-- + a generated initial password and must choose their own password at first sign-in.
-- (Needs the `admin-accounts` Edge Function deployed, see README.)
-- ---------------------------------------------------------------------
