-- =====================================================================
-- 0004: hardening
--   1. never lock out the last admin / self-demotion
--   2. deactivated instructors lose schedule access; archived schedules hidden from instructors
--   3. audit log: changed-fields diff, more tables covered
--   4. schedule rules: subject <-> section program/year, school hours (7:00 AM-8:30 PM), ended semesters
-- Safe to run once on top of 0001-0003.
-- =====================================================================

-- ---------- 1. admin protection ----------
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

drop trigger if exists profiles_protect_admins on public.profiles;
create trigger profiles_protect_admins before update or delete on public.profiles
  for each row execute function public.protect_admins();

-- ---------- 2. instructor access ----------
drop policy if exists schedules_instructor_read on public.schedules;
create policy schedules_instructor_read on public.schedules for select to authenticated
  using (
    public.current_user_role() = 'instructor' and is_active and instructor_id in
      (select i.id from public.instructors i where i.auth_user_id = auth.uid() and i.is_active)
  );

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

-- ---------- 3. audit: store WHAT changed, cover more tables ----------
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

drop trigger if exists audit_semesters on public.semesters;
drop trigger if exists audit_sections  on public.sections;
drop trigger if exists audit_programs  on public.programs;
create trigger audit_semesters after insert or update or delete on public.semesters for each row execute function public.log_audit();
create trigger audit_sections  after insert or update or delete on public.sections  for each row execute function public.log_audit();
create trigger audit_programs  after insert or update or delete on public.programs  for each row execute function public.log_audit();

-- ---------- 4. schedule rules ----------
-- School hours are mirrored in src/utils/timeUtils.ts (SCHOOL_START / SCHOOL_END): change both together.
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

  -- room type
  if v_subject.required_room_type is not null and v_room.room_type <> v_subject.required_room_type then
    raise exception 'Subject requires a % room but % is a % room',
      v_subject.required_room_type, v_room.room_code, v_room.room_type using errcode = 'P0001';
  end if;

  -- subject must belong to the section's program / year (null = shared subject)
  if v_subject.program_id is not null and v_subject.program_id <> v_section.program_id then
    raise exception '% is not offered for this section''s program', v_subject.subject_code using errcode = 'P0001';
  end if;
  if v_subject.year_level_id is not null and v_subject.year_level_id <> v_section.year_level_id then
    raise exception '% is not offered for this section''s year level', v_subject.subject_code using errcode = 'P0001';
  end if;

  -- school hours
  if new.start_time < time '07:00' or new.end_time > time '20:30' then
    raise exception 'Classes must be between 7:00 AM and 8:30 PM' using errcode = 'P0001';
  end if;

  -- no NEW (or restored) classes in a semester that already ended; editing history is archive-only
  v_check_sem := (tg_op = 'INSERT');
  if tg_op = 'UPDATE' then v_check_sem := not old.is_active; end if;
  if v_check_sem and v_sem.end_date < current_date then
    raise exception 'That semester has already ended' using errcode = 'P0001';
  end if;

  return new;
end $$;
