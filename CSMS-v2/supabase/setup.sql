-- =====================================================================
-- CSMS: COMPLETE DATABASE SETUP  (reset + create, one file)
--
--   !! RUNNING THIS DELETES EVERYTHING: all tables and data, AND every login
--   !! account in Authentication -> Users (including your admin). Start from zero.
--
-- How to use: Supabase dashboard -> SQL Editor -> paste this whole file -> Run.
-- Then add your admin: Authentication -> Users -> Add user (tick "Auto Confirm User").
--
-- How people get in (nothing to deploy, no Edge Function):
--   Student     adding a student creates the login automatically
--                 email    surname-firstname@nwssu.com   (lower case, spaces/symbols removed)
--                 password CSMS@12345
--   Instructor  same email format, password Csms@nwssu
--   Admin       any user you add yourself in Authentication -> Users
--   Everyone can change their own password and email after signing in.
--
-- To change the email domain or the default passwords, edit make_login_email()
-- and default_password() below, then run the file again.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 0. WIPE
-- ---------------------------------------------------------------------
drop trigger if exists on_auth_user_created       on auth.users;
drop trigger if exists on_auth_user_email_changed on auth.users;

drop table if exists public.audit_logs, public.schedules, public.student_records, public.instructors,
  public.subjects, public.rooms, public.semesters, public.sections, public.year_levels,
  public.programs, public.profiles cascade;

do $$
declare r record;
begin
  for r in
    select p.oid::regprocedure as sig
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.prokind in ('f', 'p')
       and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')  -- skip extension functions
  loop
    execute format('drop function if exists %s cascade', r.sig);
  end loop;
end $$;

delete from auth.users;     -- every login account (identities and sessions go with them)

create extension if not exists btree_gist;
create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------
-- 1. TABLES
-- ---------------------------------------------------------------------
create table public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  full_name   text not null default '',
  role        text not null default 'student' check (role in ('admin','instructor','student')),
  email       text,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now()
);

create table public.programs (
  id            uuid primary key default gen_random_uuid(),
  program_code  text not null unique,
  program_name  text not null,
  is_active     boolean not null default true
);

create table public.year_levels (
  id           uuid primary key default gen_random_uuid(),
  year_number  integer not null unique check (year_number between 1 and 8),
  year_name    text not null
);

create table public.sections (
  id             uuid primary key default gen_random_uuid(),
  program_id     uuid not null references public.programs(id) on delete restrict,
  year_level_id  uuid not null references public.year_levels(id) on delete restrict,
  section_name   text not null,
  is_active      boolean not null default true,
  unique (program_id, year_level_id, section_name)
);

create table public.subjects (
  id                  uuid primary key default gen_random_uuid(),
  subject_code        text not null unique,
  subject_name        text not null,
  units               numeric(3,1) not null default 3 check (units >= 0),
  lecture_hours       numeric(4,1) not null default 0 check (lecture_hours >= 0),
  lab_hours           numeric(4,1) not null default 0 check (lab_hours >= 0),
  required_room_type  text check (required_room_type in ('lecture','laboratory','other')),
  program_id          uuid references public.programs(id) on delete set null,   -- null = shared subject
  year_level_id       uuid references public.year_levels(id) on delete set null,
  is_active           boolean not null default true
);

create table public.rooms (
  id         uuid primary key default gen_random_uuid(),
  room_code  text not null unique,
  room_name  text not null,
  building   text,
  capacity   integer check (capacity > 0),
  room_type  text not null default 'lecture' check (room_type in ('lecture','laboratory','other')),
  is_active  boolean not null default true
);

create table public.semesters (
  id             uuid primary key default gen_random_uuid(),
  academic_year  text not null,
  semester_name  text not null,
  start_date     date not null,
  end_date       date not null,
  is_active      boolean not null default false,
  unique (academic_year, semester_name),
  check (end_date >= start_date)
);
create unique index one_active_semester on public.semesters (is_active) where is_active;

-- People. The login (auth user + email) is created automatically when a row is added.
create table public.student_records (
  id             uuid primary key default gen_random_uuid(),
  student_number text not null unique,
  surname        text not null check (btrim(surname) <> ''),
  first_name     text not null check (btrim(first_name) <> ''),
  full_name      text generated always as (first_name || ' ' || surname) stored,
  program_id     uuid not null references public.programs(id) on delete restrict,
  year_level_id  uuid not null references public.year_levels(id) on delete restrict,
  section_id     uuid not null references public.sections(id) on delete restrict,
  email          text,                                   -- current login email (filled in automatically)
  auth_user_id   uuid unique references auth.users(id) on delete set null,
  is_active      boolean not null default true,
  created_at     timestamptz not null default now()
);

create table public.instructors (
  id               uuid primary key default gen_random_uuid(),
  instructor_code  text not null unique,
  surname          text not null check (btrim(surname) <> ''),
  first_name       text not null check (btrim(first_name) <> ''),
  full_name        text generated always as (first_name || ' ' || surname) stored,
  email            text,                                 -- current login email (filled in automatically)
  auth_user_id     uuid unique references auth.users(id) on delete set null,
  department       text,
  is_active        boolean not null default true,
  created_at       timestamptz not null default now()
);

create table public.schedules (
  id             uuid primary key default gen_random_uuid(),
  subject_id     uuid not null references public.subjects(id)    on delete restrict,
  instructor_id  uuid not null references public.instructors(id) on delete restrict,
  section_id     uuid not null references public.sections(id)    on delete restrict,
  room_id        uuid not null references public.rooms(id)       on delete restrict,
  semester_id    uuid not null references public.semesters(id)   on delete restrict,
  day_of_week    integer not null check (day_of_week between 1 and 7),  -- 1 = Monday
  start_time     time not null,
  end_time       time not null,
  is_active      boolean not null default true,
  created_by     uuid references auth.users(id) on delete set null default auth.uid(),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  check (end_time > start_time),
  time_range     int4range generated always as (
    int4range(
      (extract(hour from start_time) * 60 + extract(minute from start_time))::int,
      (extract(hour from end_time)   * 60 + extract(minute from end_time))::int,
      '[)'
    )
  ) stored,
  constraint no_instructor_overlap exclude using gist
    (instructor_id with =, semester_id with =, day_of_week with =, time_range with &&) where (is_active),
  constraint no_room_overlap exclude using gist
    (room_id with =, semester_id with =, day_of_week with =, time_range with &&) where (is_active),
  constraint no_section_overlap exclude using gist
    (section_id with =, semester_id with =, day_of_week with =, time_range with &&) where (is_active)
);

create table public.audit_logs (
  id          bigint generated always as identity primary key,
  actor_id    uuid,
  action      text not null,
  table_name  text not null,
  record_id   uuid,
  details     jsonb,
  created_at  timestamptz not null default now()
);

create index on public.sections (program_id);
create index on public.sections (year_level_id);
create index on public.student_records (section_id);
create index on public.student_records (program_id);
create index on public.schedules (semester_id);
create index on public.schedules (section_id);
create index on public.schedules (instructor_id);
create index on public.schedules (room_id);
create index on public.schedules (subject_id);
create index on public.audit_logs (created_at desc);

-- ---------------------------------------------------------------------
-- 2. ROLE HELPERS (used by row level security)
-- ---------------------------------------------------------------------
create or replace function public.current_user_role()
returns text language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid() and is_active
$$;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.current_user_role() = 'admin', false)
$$;

-- ---------------------------------------------------------------------
-- 3. LOGINS: default email / password, account creation
-- ---------------------------------------------------------------------
-- >>> default passwords: change here if you like <<<
create or replace function public.default_password(p_role text)
returns text language sql immutable as $$
  select case p_role when 'instructor' then 'Csms@nwssu' else 'CSMS@12345' end
$$;

-- surname + first name -> surname-firstname@nwssu.com  (a number is added if that email is taken)
create or replace function public.make_login_email(p_surname text, p_first text)
returns text language plpgsql security definer set search_path = public, auth as $$
declare
  c_domain constant text := 'nwssu.com';                     -- >>> email domain: change here <<<
  c_from   constant text := 'áàâäãåéèêëíìîïóòôöõúùûüñçý';
  c_to     constant text := 'aaaaaaeeeeiiiiooooouuuuncy';
  v_s text; v_f text; v_base text; v_email text; v_n int := 1;
begin
  v_s := regexp_replace(translate(lower(coalesce(p_surname, '')), c_from, c_to), '[^a-z0-9]', '', 'g');
  v_f := regexp_replace(translate(lower(coalesce(p_first,   '')), c_from, c_to), '[^a-z0-9]', '', 'g');
  if v_s = '' or v_f = '' then
    raise exception 'Surname and first name must contain letters or numbers.' using errcode = 'P0001';
  end if;
  v_base  := v_s || '-' || v_f;
  v_email := v_base || '@' || c_domain;
  while exists (select 1 from auth.users u where lower(u.email) = v_email) loop
    v_n := v_n + 1;
    v_email := v_base || v_n || '@' || c_domain;
  end loop;
  return v_email;
end $$;

-- Creates a ready-to-use login (confirmed email + default password). Only called by the triggers below.
create or replace function public.provision_account(p_role text, p_surname text, p_first text, out o_user_id uuid, out o_email text)
language plpgsql security definer set search_path = public, auth, extensions as $$
declare
  v_id    uuid := gen_random_uuid();
  v_email text := public.make_login_email(p_surname, p_first);
begin
  perform set_config('csms.new_role', p_role, true);          -- read by handle_new_user() below

  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change_token_new, email_change
  ) values (
    '00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated', v_email,
    extensions.crypt(public.default_password(p_role), extensions.gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    jsonb_build_object('full_name', p_first || ' ' || p_surname, 'email_verified', true),
    now(), now(), '', '', '', ''
  );

  insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (
    gen_random_uuid(), v_id, v_id::text,
    jsonb_build_object('sub', v_id::text, 'email', v_email, 'email_verified', true, 'phone_verified', false),
    'email', now(), now(), now()
  );

  perform set_config('csms.new_role', '', true);
  o_user_id := v_id;
  o_email   := v_email;
end $$;

-- New auth user -> profile.
--   created by provision_account()  -> 'student' / 'instructor'
--   anyone else (you, in Authentication -> Users -> Add user) -> 'admin'
--   !! keep "Allow new users to sign up" OFF (Authentication -> Sign In / Providers), otherwise a stranger could sign up as admin.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_role text := nullif(current_setting('csms.new_role', true), '');
begin
  insert into public.profiles (id, email, full_name, role)
  values (new.id, new.email, coalesce(new.raw_user_meta_data ->> 'full_name', ''),
          case when v_role in ('student', 'instructor') then v_role else 'admin' end);
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Adding a student / instructor creates their login.
create or replace function public.person_create_login()
returns trigger language plpgsql security definer set search_path = public, auth, extensions as $$
declare r record;
begin
  if auth.uid() is not null and not public.is_admin() then
    raise exception 'Only administrators can add people.' using errcode = 'P0001';
  end if;
  if new.auth_user_id is null then
    select * into r from public.provision_account(
      case tg_table_name when 'instructors' then 'instructor' else 'student' end, new.surname, new.first_name);
    new.auth_user_id := r.o_user_id;
    new.email        := r.o_email;
  end if;
  return new;
end $$;

create trigger student_create_login    before insert on public.student_records for each row execute function public.person_create_login();
create trigger instructor_create_login before insert on public.instructors     for each row execute function public.person_create_login();

-- Keep the profile (name, active flag) in step with the student / instructor record.
create or replace function public.person_sync_profile()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.auth_user_id is not null then
    update public.profiles set full_name = new.full_name, is_active = new.is_active where id = new.auth_user_id;
  end if;
  return null;
end $$;

create trigger student_sync_profile
  after insert or update of surname, first_name, is_active on public.student_records
  for each row execute function public.person_sync_profile();
create trigger instructor_sync_profile
  after insert or update of surname, first_name, is_active on public.instructors
  for each row execute function public.person_sync_profile();

-- When someone changes their login email, show it everywhere.
create or replace function public.sync_profile_email()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.profiles       set email = new.email where id = new.id;
  update public.student_records set email = new.email where auth_user_id = new.id;
  update public.instructors     set email = new.email where auth_user_id = new.id;
  return new;
end $$;

create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row when (old.email is distinct from new.email)
  execute function public.sync_profile_email();

-- Signed-in person changes their own login email.
create or replace function public.change_my_email(p_email text)
returns void language plpgsql security definer set search_path = public, auth as $$
declare v_email text := lower(btrim(coalesce(p_email, '')));
begin
  if auth.uid() is null then raise exception 'Please sign in again.' using errcode = 'P0001'; end if;
  if v_email !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' then
    raise exception 'Enter a valid email address.' using errcode = 'P0001';
  end if;
  if exists (select 1 from auth.users u where lower(u.email) = v_email and u.id <> auth.uid()) then
    raise exception 'That email is already used by another account.' using errcode = 'P0001';
  end if;
  update auth.users set email = v_email, updated_at = now() where id = auth.uid();
  update auth.identities
     set identity_data = identity_data || jsonb_build_object('email', v_email), updated_at = now()
   where user_id = auth.uid() and provider = 'email';
end $$;

-- Admin puts a student's / instructor's password back to the default.
create or replace function public.admin_reset_password(p_kind text, p_id uuid)
returns void language plpgsql security definer set search_path = public, auth, extensions as $$
declare v_uid uuid;
begin
  if not public.is_admin() then raise exception 'Only administrators can do that.' using errcode = 'P0001'; end if;
  if p_kind = 'student' then
    select auth_user_id into v_uid from public.student_records where id = p_id;
  elsif p_kind = 'instructor' then
    select auth_user_id into v_uid from public.instructors where id = p_id;
  else
    raise exception 'Invalid request.' using errcode = 'P0001';
  end if;
  if v_uid is null then raise exception 'This person has no login.' using errcode = 'P0001'; end if;

  update auth.users
     set encrypted_password = extensions.crypt(public.default_password(p_kind), extensions.gen_salt('bf')), updated_at = now()
   where id = v_uid;
  delete from auth.sessions where user_id = v_uid;            -- sign them out everywhere
end $$;

-- ---------------------------------------------------------------------
-- 4. RULES: admins, schedules, audit
-- ---------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

create trigger schedules_updated_at before update on public.schedules
  for each row execute function public.set_updated_at();

create or replace function public.protect_admins()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' then
    if old.role = 'admin' and old.is_active and (new.role <> 'admin' or not new.is_active) then
      if old.id = auth.uid() then
        raise exception 'You cannot demote or deactivate your own admin account.' using errcode = 'P0001';
      end if;
      if not exists (select 1 from public.profiles p where p.role = 'admin' and p.is_active and p.id <> old.id) then
        raise exception 'At least one active admin is required.' using errcode = 'P0001';
      end if;
    end if;
    return new;
  else  -- DELETE (e.g. cascade from auth.users)
    if old.role = 'admin' and old.is_active
       and not exists (select 1 from public.profiles p where p.role = 'admin' and p.is_active and p.id <> old.id) then
      raise exception 'At least one active admin is required.' using errcode = 'P0001';
    end if;
    return old;
  end if;
end $$;

create trigger profiles_protect_admins before update or delete on public.profiles
  for each row execute function public.protect_admins();

-- school hours here are mirrored in src/utils/timeUtils.ts (SCHOOL_START / SCHOOL_END)
create or replace function public.validate_schedule()
returns trigger language plpgsql as $$
declare
  v_subject  public.subjects;
  v_room     public.rooms;
  v_section  public.sections;
  v_sem      public.semesters;
  v_check_sem boolean;
begin
  if not new.is_active then return new; end if;   -- archived rows are not validated

  if not exists (select 1 from public.instructors where id = new.instructor_id and is_active) then
    raise exception 'Instructor is inactive or does not exist' using errcode = 'P0001';
  end if;

  select * into v_section from public.sections where id = new.section_id and is_active;
  if not found then raise exception 'Section is inactive or does not exist' using errcode = 'P0001'; end if;

  select * into v_sem from public.semesters where id = new.semester_id;
  if not found then raise exception 'Semester does not exist' using errcode = 'P0001'; end if;

  select * into v_subject from public.subjects where id = new.subject_id and is_active;
  if not found then raise exception 'Subject is inactive or does not exist' using errcode = 'P0001'; end if;

  select * into v_room from public.rooms where id = new.room_id and is_active;
  if not found then raise exception 'Room is inactive or does not exist' using errcode = 'P0001'; end if;

  if v_subject.required_room_type is not null and v_room.room_type <> v_subject.required_room_type then
    raise exception 'Subject requires a % room but % is a % room',
      v_subject.required_room_type, v_room.room_code, v_room.room_type using errcode = 'P0001';
  end if;

  if v_subject.program_id is not null and v_subject.program_id <> v_section.program_id then
    raise exception '% is not offered for this section''s program', v_subject.subject_code using errcode = 'P0001';
  end if;
  if v_subject.year_level_id is not null and v_subject.year_level_id <> v_section.year_level_id then
    raise exception '% is not offered for this section''s year level', v_subject.subject_code using errcode = 'P0001';
  end if;

  -- keep in sync with SCHOOL_START / SCHOOL_END in src/utils/timeUtils.ts
  if new.start_time < time '07:00' or new.end_time > time '20:30' then
    raise exception 'Classes must be between 7:00 AM and 8:30 PM' using errcode = 'P0001';
  end if;

  -- ended semester: no new classes, no restoring archived ones, no editing active ones
  v_check_sem := (tg_op = 'INSERT');
  if tg_op = 'UPDATE' then
    v_check_sem := not old.is_active
      or (new.subject_id, new.instructor_id, new.section_id, new.room_id, new.semester_id,
          new.day_of_week, new.start_time, new.end_time)
         is distinct from
         (old.subject_id, old.instructor_id, old.section_id, old.room_id, old.semester_id,
          old.day_of_week, old.start_time, old.end_time);
  end if;
  if v_check_sem and v_sem.end_date < (now() at time zone 'Asia/Manila')::date then
    raise exception 'That semester has already ended' using errcode = 'P0001';
  end if;

  return new;
end $$;

create trigger schedules_validate before insert or update on public.schedules
  for each row execute function public.validate_schedule();

create or replace function public.log_audit()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_details jsonb;
  v_row     jsonb;
begin
  if tg_op = 'UPDATE' then
    -- only the fields that actually changed: {"field": {"from": old, "to": new}}
    select coalesce(jsonb_object_agg(n.key, jsonb_build_object('from', o.value, 'to', n.value)), '{}'::jsonb)
      into v_details
      from jsonb_each(to_jsonb(new)) n
      join jsonb_each(to_jsonb(old)) o on o.key = n.key
     where n.value is distinct from o.value and n.key <> 'updated_at';
    if v_details = '{}'::jsonb then return null; end if;   -- no real change, nothing to log
    v_row := to_jsonb(new);
  elsif tg_op = 'DELETE' then
    v_row := to_jsonb(old); v_details := v_row;
  else
    v_row := to_jsonb(new); v_details := v_row;
  end if;

  insert into public.audit_logs (actor_id, action, table_name, record_id, details)
  values (auth.uid(), tg_op, tg_table_name, (v_row ->> 'id')::uuid, v_details);
  return null;
end $$;

create trigger audit_schedules       after insert or update or delete on public.schedules       for each row execute function public.log_audit();
create trigger audit_student_records after insert or update or delete on public.student_records for each row execute function public.log_audit();
create trigger audit_instructors     after insert or update or delete on public.instructors     for each row execute function public.log_audit();
create trigger audit_rooms           after insert or update or delete on public.rooms           for each row execute function public.log_audit();
create trigger audit_subjects        after insert or update or delete on public.subjects        for each row execute function public.log_audit();
create trigger audit_profiles        after update or delete on public.profiles                  for each row execute function public.log_audit();
create trigger audit_semesters       after insert or update or delete on public.semesters       for each row execute function public.log_audit();
create trigger audit_sections        after insert or update or delete on public.sections        for each row execute function public.log_audit();
create trigger audit_programs        after insert or update or delete on public.programs        for each row execute function public.log_audit();

-- schedule feed for instructors / students
create or replace function public.my_schedule(p_semester uuid default null)
returns table (
  id uuid, semester_id uuid, day_of_week int, start_time time, end_time time,
  subject_code text, subject_name text, units numeric,
  instructor_name text, room_code text, room_name text, building text,
  section_id uuid, section_name text, program_code text, year_number int
) language plpgsql stable security definer set search_path = public as $$
declare
  v_role text := public.current_user_role();
  v_sem  uuid := coalesce(p_semester, (select s.id from public.semesters s where s.is_active limit 1));
begin
  return query
  select sc.id, sc.semester_id, sc.day_of_week, sc.start_time, sc.end_time,
         su.subject_code, su.subject_name, su.units,
         ins.full_name, rm.room_code, rm.room_name, rm.building,
         se.id, se.section_name, pr.program_code, yl.year_number
    from public.schedules sc
    join public.subjects     su  on su.id  = sc.subject_id
    join public.instructors  ins on ins.id = sc.instructor_id
    join public.rooms        rm  on rm.id  = sc.room_id
    join public.sections     se  on se.id  = sc.section_id
    join public.programs     pr  on pr.id  = se.program_id
    join public.year_levels  yl  on yl.id  = se.year_level_id
   where sc.is_active
     and sc.semester_id = v_sem
     and (
       (v_role = 'instructor' and ins.is_active and ins.auth_user_id = auth.uid())
       or (v_role = 'student' and sc.section_id = (
             select sr.section_id from public.student_records sr
              where sr.auth_user_id = auth.uid() and sr.is_active))
     )
   order by sc.day_of_week, sc.start_time;
end $$;


-- ---------------------------------------------------------------------
-- 5. ROW LEVEL SECURITY
-- ---------------------------------------------------------------------
alter table public.profiles         enable row level security;
alter table public.programs         enable row level security;
alter table public.year_levels      enable row level security;
alter table public.sections         enable row level security;
alter table public.subjects         enable row level security;
alter table public.rooms            enable row level security;
alter table public.semesters        enable row level security;
alter table public.student_records  enable row level security;
alter table public.instructors      enable row level security;
alter table public.schedules        enable row level security;
alter table public.audit_logs       enable row level security;

create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_admin());
create policy profiles_admin_update on public.profiles for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

do $$
declare t text;
begin
  foreach t in array array['programs','year_levels','sections','subjects','rooms','semesters'] loop
    execute format($f$create policy %I on public.%I for select to authenticated
                      using (public.current_user_role() is not null)$f$, t || '_read', t);
    execute format($f$create policy %I on public.%I for all to authenticated
                      using (public.is_admin()) with check (public.is_admin())$f$, t || '_admin_write', t);
  end loop;
end $$;

create policy student_records_select on public.student_records for select to authenticated
  using (auth_user_id = auth.uid() or public.is_admin());
create policy student_records_admin_write on public.student_records for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy instructors_select on public.instructors for select to authenticated
  using (auth_user_id = auth.uid() or public.is_admin());
create policy instructors_admin_write on public.instructors for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy schedules_admin on public.schedules for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy schedules_instructor_read on public.schedules for select to authenticated
  using (
    public.current_user_role() = 'instructor' and is_active and instructor_id in
      (select i.id from public.instructors i where i.auth_user_id = auth.uid() and i.is_active)
  );
create policy schedules_student_read on public.schedules for select to authenticated
  using (
    public.current_user_role() = 'student' and is_active and section_id in
      (select s.section_id from public.student_records s where s.auth_user_id = auth.uid() and s.is_active)
  );

create policy audit_logs_admin_read on public.audit_logs for select to authenticated
  using (public.is_admin());

-- ---------------------------------------------------------------------
-- 6. WHO MAY CALL WHAT
-- ---------------------------------------------------------------------
revoke all on function public.default_password(text)                         from public, anon, authenticated;
revoke all on function public.make_login_email(text, text)                   from public, anon, authenticated;
revoke all on function public.provision_account(text, text, text)            from public, anon, authenticated;
revoke all on function public.my_schedule(uuid)                              from public, anon;
revoke all on function public.change_my_email(text)                          from public, anon;
revoke all on function public.admin_reset_password(text, uuid)               from public, anon;
grant execute on function public.my_schedule(uuid)                           to authenticated;
grant execute on function public.change_my_email(text)                       to authenticated;
grant execute on function public.admin_reset_password(text, uuid)            to authenticated;
