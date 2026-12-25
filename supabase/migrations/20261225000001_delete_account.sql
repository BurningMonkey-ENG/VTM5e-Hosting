-- Deleting an account removes the login, which takes the profile, characters, memberships and
-- the chronicles that person runs with it. Their rolls stay in other people's logs with the
-- character's name, but no longer point to the player (rolls.roller_id becomes null).

-- Who asked to delete their account while logged in. Anyone can make Supabase send a login email
-- to any address, so the link in one deletes nothing without a request here.
create table private.deletion_requests (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  requested_at timestamptz not null default now()
);

create function public.request_deletion() returns void
language sql security definer set search_path = '' as $$
  insert into private.deletion_requests (user_id) values (auth.uid())
  on conflict (user_id) do update set requested_at = now();
$$;

-- True when that person asked in the last hour, which is also how long the link works. Uses the request up.
create function public.take_deletion_request(p_user uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  delete from private.deletion_requests
  where user_id = p_user and requested_at > now() - interval '1 hour';
  return found;
end;
$$;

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

revoke all on function public.request_deletion(), public.take_deletion_request(uuid),
  public.forget_login_records(uuid) from public, anon, authenticated;
grant execute on function public.request_deletion() to authenticated;
grant execute on function public.take_deletion_request(uuid), public.forget_login_records(uuid) to service_role;
