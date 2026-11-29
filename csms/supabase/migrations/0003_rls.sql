-- =====================================================================
-- Row Level Security. Frontend route guards are UI only; this is the enforcement layer.
-- =====================================================================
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

-- profiles: read own (or admin reads all); only admins change role / status
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_admin());
create policy profiles_admin_update on public.profiles for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- reference data: any ACTIVE signed-in user may read; only admins write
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

-- student_records: student sees ONLY their own row; no student write policy exists
create policy student_records_select on public.student_records for select to authenticated
  using (auth_user_id = auth.uid() or public.is_admin());
create policy student_records_admin_write on public.student_records for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- instructors: own row or admin
create policy instructors_select on public.instructors for select to authenticated
  using (auth_user_id = auth.uid() or public.is_admin());
create policy instructors_admin_write on public.instructors for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- schedules: admin all; instructor assigned; student own section
create policy schedules_admin on public.schedules for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy schedules_instructor_read on public.schedules for select to authenticated
  using (
    public.current_user_role() = 'instructor' and instructor_id in
      (select i.id from public.instructors i where i.auth_user_id = auth.uid())
  );
create policy schedules_student_read on public.schedules for select to authenticated
  using (
    public.current_user_role() = 'student' and is_active and section_id in
      (select s.section_id from public.student_records s where s.auth_user_id = auth.uid() and s.is_active)
  );

-- audit logs: admins read; rows are written only by the security-definer trigger
create policy audit_logs_admin_read on public.audit_logs for select to authenticated
  using (public.is_admin());
