-- =====================================================================
-- 0007: admin-issued initial passwords
--   Accounts for students / instructors are now created by an admin (Edge Function `admin-accounts`)
--   with a generated password. profiles.must_change_password is set to true on those accounts and the
--   app makes the person choose their own password on first sign-in.
-- Run once on top of 0001-0006.
-- =====================================================================
alter table public.profiles
  add column if not exists must_change_password boolean not null default false;

-- Called by the signed-in user right after they set a new password. Only ever touches their own row.
create or replace function public.complete_password_change()
returns void language sql security definer set search_path = public as $$
  update public.profiles set must_change_password = false where id = auth.uid();
$$;

revoke all on function public.complete_password_change() from public, anon;
grant execute on function public.complete_password_change() to authenticated;
