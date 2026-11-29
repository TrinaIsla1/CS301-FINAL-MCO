-- =====================================================================
-- Helper functions, triggers, and RPCs
-- =====================================================================

-- ---------- role helpers (used by RLS) ----------
create or replace function public.current_user_role()
returns text language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid() and is_active
$$;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.current_user_role() = 'admin', false)
$$;

-- ---------- new auth user -> profile (ALWAYS role 'student'; never trust client metadata) ----------
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name, role)
  values (new.id, new.email, coalesce(new.raw_user_meta_data ->> 'full_name', ''), 'student');
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- updated_at ----------
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

create trigger schedules_updated_at before update on public.schedules
  for each row execute function public.set_updated_at();

-- ---------- schedule integrity (active references, room type) ----------
create or replace function public.validate_schedule()
returns trigger language plpgsql as $$
declare
  v_subject  public.subjects;
  v_room     public.rooms;
begin
  if not new.is_active then return new; end if;   -- archived rows are not validated

  if not exists (select 1 from public.instructors where id = new.instructor_id and is_active) then
    raise exception 'Instructor is inactive or does not exist' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.sections where id = new.section_id and is_active) then
    raise exception 'Section is inactive or does not exist' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.semesters where id = new.semester_id) then
    raise exception 'Semester does not exist' using errcode = 'P0001';
  end if;

  select * into v_subject from public.subjects where id = new.subject_id and is_active;
  if not found then raise exception 'Subject is inactive or does not exist' using errcode = 'P0001'; end if;

  select * into v_room from public.rooms where id = new.room_id and is_active;
  if not found then raise exception 'Room is inactive or does not exist' using errcode = 'P0001'; end if;

  if v_subject.required_room_type is not null and v_room.room_type <> v_subject.required_room_type then
    raise exception 'Subject requires a % room but % is a % room',
      v_subject.required_room_type, v_room.room_code, v_room.room_type using errcode = 'P0001';
  end if;
  return new;
end $$;

create trigger schedules_validate before insert or update on public.schedules
  for each row execute function public.validate_schedule();

-- ---------- audit trigger ----------
create or replace function public.log_audit()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_row jsonb;
begin
  v_row := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
  insert into public.audit_logs (actor_id, action, table_name, record_id, details)
  values (auth.uid(), tg_op, tg_table_name, (v_row ->> 'id')::uuid, v_row);
  return null;
end $$;

create trigger audit_schedules       after insert or update or delete on public.schedules       for each row execute function public.log_audit();
create trigger audit_student_records after insert or update or delete on public.student_records for each row execute function public.log_audit();
create trigger audit_instructors     after insert or update or delete on public.instructors     for each row execute function public.log_audit();
create trigger audit_rooms           after insert or update or delete on public.rooms           for each row execute function public.log_audit();
create trigger audit_subjects        after insert or update or delete on public.subjects        for each row execute function public.log_audit();
create trigger audit_profiles        after update or delete on public.profiles                  for each row execute function public.log_audit();

-- ---------- student linking (atomic, no public roster query) ----------
create or replace function public.link_student_record(p_student_number text)
returns boolean language plpgsql security definer set search_path = public, auth as $$
declare
  v_user   auth.users;
  v_linked uuid;
begin
  select * into v_user from auth.users where id = auth.uid();
  if v_user.id is null or v_user.email_confirmed_at is null then
    raise exception 'Unable to verify your record. Please contact the registrar.' using errcode = 'P0001';
  end if;

  -- single UPDATE = atomic claim. Fails silently (0 rows) if missing, inactive, already linked,
  -- or the roster email is missing / does not match the VERIFIED account email (stops number-guessing).
  update public.student_records sr
     set auth_user_id = v_user.id
   where sr.student_number = trim(p_student_number)
     and sr.is_active
     and sr.auth_user_id is null
     and sr.email is not null
     and lower(sr.email) = lower(v_user.email)
     and not exists (select 1 from public.student_records x where x.auth_user_id = v_user.id)
  returning sr.id into v_linked;

  if v_linked is null then
    -- identical message for every failure reason: reveals nothing about the roster
    raise exception 'Unable to verify your record. Please contact the registrar.' using errcode = 'P0001';
  end if;

  update public.profiles
     set full_name = (select full_name from public.student_records where id = v_linked)
   where id = v_user.id;
  return true;
end $$;

-- ---------- instructor linking (admin pre-creates the record; account must match verified email) ----------
create or replace function public.link_instructor_account()
returns boolean language plpgsql security definer set search_path = public, auth as $$
declare
  v_user auth.users;
  v_id   uuid;
begin
  select * into v_user from auth.users where id = auth.uid();
  if v_user.id is null or v_user.email_confirmed_at is null then return false; end if;

  update public.instructors i
     set auth_user_id = v_user.id
   where lower(i.email) = lower(v_user.email) and i.is_active and i.auth_user_id is null
     and not exists (select 1 from public.student_records s where s.auth_user_id = v_user.id)
  returning i.id into v_id;

  if v_id is null then
    return exists (select 1 from public.instructors where auth_user_id = v_user.id and is_active);
  end if;

  update public.profiles
     set role = 'instructor', full_name = (select full_name from public.instructors where id = v_id)
   where id = v_user.id and role = 'student';
  return true;
end $$;

-- ---------- schedule feed for instructors / students (joined, no extra table exposure) ----------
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
       (v_role = 'instructor' and ins.auth_user_id = auth.uid())
       or (v_role = 'student' and sc.section_id = (
             select sr.section_id from public.student_records sr
              where sr.auth_user_id = auth.uid() and sr.is_active))
     )
   order by sc.day_of_week, sc.start_time;
end $$;

-- ---------- privileges ----------
revoke all on function public.link_student_record(text)   from public, anon;
revoke all on function public.link_instructor_account()   from public, anon;
revoke all on function public.my_schedule(uuid)           from public, anon;
grant execute on function public.link_student_record(text)  to authenticated;
grant execute on function public.link_instructor_account()  to authenticated;
grant execute on function public.my_schedule(uuid)          to authenticated;
