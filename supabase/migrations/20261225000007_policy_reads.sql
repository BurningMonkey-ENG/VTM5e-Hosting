-- Which version of the privacy policy and terms someone has seen, so the app can show them what changed since.
-- The versions are in src/components/legal/policy-changes.ts. No row means that they have seen none.

create table public.policy_reads (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  version integer not null check (version between 1 and 10000)
);
alter table public.policy_reads enable row level security;
revoke all on public.policy_reads from anon, authenticated;
grant all on public.policy_reads to service_role;
grant select on public.policy_reads to authenticated;

create policy "Read my own" on public.policy_reads for select to authenticated using (user_id = auth.uid());

-- Never goes back, so an old tab cannot bring a notice back.
create function public.read_policies(p_version integer) returns void
language sql security definer set search_path = '' as $$
  insert into public.policy_reads (user_id, version) values (auth.uid(), p_version)
  on conflict (user_id) do update set version = greatest(policy_reads.version, excluded.version);
$$;
revoke all on function public.read_policies(integer) from public, anon, authenticated;
grant execute on function public.read_policies(integer) to authenticated;

-- As before, and whoever signs up has just been shown the current version.
create or replace function private.create_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, username)
  values (new.id, new.raw_user_meta_data ->> 'username');
  -- The browser sends this, so anything odd counts as not seen.
  if new.raw_user_meta_data ->> 'policies' ~ '^[1-9][0-9]{0,3}$' then
    insert into public.policy_reads (user_id, version)
    values (new.id, (new.raw_user_meta_data ->> 'policies')::integer);
  end if;
  return new;
end;
$$;
