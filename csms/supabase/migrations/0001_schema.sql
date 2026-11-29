-- =====================================================================
-- CSMS schema: tables, constraints, indexes
-- Run migrations in order (0001 -> 0006) in the Supabase SQL Editor,
-- or with `supabase db push`.
-- =====================================================================
create extension if not exists btree_gist;

-- ---------- profiles (id = auth.users.id) ----------
create table public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  full_name   text not null default '',
  role        text not null default 'student' check (role in ('admin','instructor','student')),
  email       text,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now()
);

-- ---------- academic structure ----------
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
  academic_year  text not null,                 -- e.g. 2026-2027
  semester_name  text not null,                 -- e.g. 1st Semester
  start_date     date not null,
  end_date       date not null,
  is_active      boolean not null default false,
  unique (academic_year, semester_name),
  check (end_date >= start_date)
);
-- only one active semester at a time
create unique index one_active_semester on public.semesters (is_active) where is_active;

-- ---------- people records ----------
create table public.student_records (
  id             uuid primary key default gen_random_uuid(),
  student_number text not null unique,
  full_name      text not null,
  program_id     uuid not null references public.programs(id) on delete restrict,
  year_level_id  uuid not null references public.year_levels(id) on delete restrict,
  section_id     uuid not null references public.sections(id) on delete restrict,
  email          text,
  auth_user_id   uuid unique references auth.users(id) on delete set null,  -- one account per record
  is_active      boolean not null default true,
  created_at     timestamptz not null default now()
);

create table public.instructors (
  id               uuid primary key default gen_random_uuid(),
  instructor_code  text not null unique,
  full_name        text not null,
  email            text,
  auth_user_id     uuid unique references auth.users(id) on delete set null,
  department       text,
  is_active        boolean not null default true,
  created_at       timestamptz not null default now()
);

-- ---------- schedules ----------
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
  -- minutes-of-day range used by the exclusion constraints below ([) = back-to-back classes are OK)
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

-- ---------- audit ----------
create table public.audit_logs (
  id          bigint generated always as identity primary key,
  actor_id    uuid,
  action      text not null,
  table_name  text not null,
  record_id   uuid,
  details     jsonb,
  created_at  timestamptz not null default now()
);

-- ---------- indexes on foreign keys / lookups ----------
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
