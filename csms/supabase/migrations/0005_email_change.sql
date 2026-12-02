-- =====================================================================
-- 0005: keep profiles.email in sync when a user changes their login email
-- (students sign up with the school email, then may switch to a personal one).
-- The roster / instructor email is NOT touched: it is only used for the one-time linking.
-- =====================================================================
create or replace function public.sync_profile_email()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.profiles set email = new.email where id = new.id;
  return new;
end $$;

drop trigger if exists on_auth_user_email_changed on auth.users;
create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row when (old.email is distinct from new.email)
  execute function public.sync_profile_email();
