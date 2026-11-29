-- =====================================================================
-- 0006: schedule rules for ended semesters
--   1. "today" is evaluated in Asia/Manila instead of the database's UTC clock
--      (change the zone below if your school is elsewhere).
--   2. History is archive-only: in a semester that has ended you can archive a class,
--      but you can no longer change an active class's subject/instructor/section/room/day/time.
-- Run once on top of 0001-0005. Only validate_schedule() is replaced.
-- =====================================================================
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
