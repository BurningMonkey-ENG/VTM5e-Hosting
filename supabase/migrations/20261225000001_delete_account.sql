-- Deleting an account removes the login, which takes the profile, characters, memberships and
-- the chronicles that person runs with it. Their rolls stay in other people's logs, without a name.

create function private.forget_roller() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.rolls set character_name = 'Deleted character'
  where roller_id = old.id
    or character_id in (select id from public.characters where owner_id = old.id);
  return old;
end;
$$;
create trigger forget_roller before delete on public.profiles
  for each row execute function private.forget_roller();
revoke all on function private.forget_roller() from public;

-- Supabase can keep its own list of logins, with the email in it. For the server only, after the
-- account is gone: the deletion itself is on that list too.
create function public.forget_login_records(p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from auth.users where id = p_user) then raise exception 'not_allowed'; end if;
  delete from auth.audit_log_entries
  where payload ->> 'actor_id' = p_user::text or payload #>> '{traits,user_id}' = p_user::text;
end;
$$;
revoke all on function public.forget_login_records(uuid) from public, anon, authenticated;
grant execute on function public.forget_login_records(uuid) to service_role;
