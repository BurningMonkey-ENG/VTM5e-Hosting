-- Accounts, chronicles, characters and rolls.
-- Permissions live here: row-level security decides which rows a signed-in user reaches,
-- and column grants decide which fields they may write. Everything else goes through a function.

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated, service_role;

-- Tables ---------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null check (username ~ '^[A-Za-z0-9_-]{3,20}$'),
  created_at timestamptz not null default now()
);
create unique index profiles_username_key on public.profiles (lower(username));

create table public.chronicles (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 80),
  storyteller_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  ruleset text not null default 'homebrew' check (ruleset in ('homebrew', 'default')),
  created_at timestamptz not null default now()
);
create index chronicles_storyteller_idx on public.chronicles (storyteller_id);

-- Apart from chronicles, because only the Storyteller may read the code.
create table public.chronicle_invites (
  chronicle_id uuid primary key references public.chronicles (id) on delete cascade,
  code text not null unique default replace(gen_random_uuid()::text, '-', '')
);

create table public.chronicle_members (
  chronicle_id uuid not null references public.chronicles (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (chronicle_id, user_id)
);
create index chronicle_members_user_idx on public.chronicle_members (user_id);

create table public.characters (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  chronicle_id uuid references public.chronicles (id),
  status text not null default 'draft' check (status in ('draft', 'pending', 'approved')),
  name text not null check (char_length(btrim(name)) between 1 and 60),
  traits jsonb not null,
  trackers jsonb not null,
  story jsonb not null,
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint draft_has_no_chronicle check ((status = 'draft') = (chronicle_id is null)),
  constraint sheet_size check (
    octet_length(traits::text) + octet_length(trackers::text) + octet_length(story::text) <= 60000
  )
);
create index characters_owner_idx on public.characters (owner_id);
create index characters_chronicle_idx on public.characters (chronicle_id);

create table public.rolls (
  id uuid primary key default gen_random_uuid(),
  chronicle_id uuid not null references public.chronicles (id) on delete cascade,
  character_id uuid references public.characters (id) on delete set null,
  roller_id uuid references public.profiles (id) on delete set null,
  character_name text not null,
  pool jsonb not null,
  roll jsonb not null,
  difficulty integer check (difficulty between 1 and 20),
  version integer not null default 1,
  created_at timestamptz not null default now()
);
create index rolls_chronicle_idx on public.rolls (chronicle_id, created_at desc);
create index rolls_character_idx on public.rolls (character_id, created_at desc);

-- Permission helpers. Security definer, so policies do not recurse. ----------

create function private.is_storyteller(p_chronicle uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.chronicles
    where id = p_chronicle and storyteller_id = auth.uid()
  );
$$;

create function private.is_member(p_chronicle uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.chronicle_members
    where chronicle_id = p_chronicle and user_id = auth.uid()
  );
$$;

create function private.shares_chronicle(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  with people as (
    select chronicle_id, user_id from public.chronicle_members
    union all
    select id, storyteller_id from public.chronicles
  )
  select exists (
    select 1 from people mine join people theirs using (chronicle_id)
    where mine.user_id = auth.uid() and theirs.user_id = p_user
  );
$$;

-- Triggers -------------------------------------------------------------------

create function private.create_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, username)
  values (new.id, new.raw_user_meta_data ->> 'username');
  return new;
end;
$$;
create trigger create_profile after insert on auth.users
  for each row execute function private.create_profile();

create function private.create_invite() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.chronicle_invites (chronicle_id) values (new.id);
  return new;
end;
$$;
create trigger create_invite after insert on public.chronicles
  for each row execute function private.create_invite();

-- Characters outlive their chronicle, as drafts.
create function private.release_characters() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.characters set chronicle_id = null, status = 'draft'
  where chronicle_id = old.id;
  return old;
end;
$$;
create trigger release_characters before delete on public.chronicles
  for each row execute function private.release_characters();

-- After approval only the Storyteller changes dots. The server (no auth.uid()) is trusted.
create function private.guard_character() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.status = 'approved'
    and new.traits is distinct from old.traits
    and auth.uid() is not null
    and not private.is_storyteller(old.chronicle_id)
  then
    raise exception 'dots_locked' using errcode = 'P0001';
  end if;
  new.version := old.version + 1;
  new.updated_at := now();
  return new;
end;
$$;
create trigger guard_character before update on public.characters
  for each row execute function private.guard_character();

-- Row-level security -----------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.chronicles enable row level security;
alter table public.chronicle_invites enable row level security;
alter table public.chronicle_members enable row level security;
alter table public.characters enable row level security;
alter table public.rolls enable row level security;

revoke all on public.profiles, public.chronicles, public.chronicle_invites,
  public.chronicle_members, public.characters, public.rolls from anon, authenticated;
grant all on public.profiles, public.chronicles, public.chronicle_invites,
  public.chronicle_members, public.characters, public.rolls to service_role;

grant select on public.profiles, public.chronicles, public.chronicle_invites,
  public.chronicle_members, public.characters, public.rolls to authenticated;
grant insert (name, ruleset), update (name, ruleset), delete on public.chronicles to authenticated;
grant insert (name, traits, trackers, story), update (name, traits, trackers, story), delete
  on public.characters to authenticated;

create policy "Read people at my tables" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or private.shares_chronicle(id));

create policy "Read my chronicles" on public.chronicles for select to authenticated
  using (storyteller_id = (select auth.uid()) or private.is_member(id));
create policy "Create a chronicle" on public.chronicles for insert to authenticated
  with check (storyteller_id = (select auth.uid()));
create policy "Storyteller edits" on public.chronicles for update to authenticated
  using (storyteller_id = (select auth.uid()));
create policy "Storyteller deletes" on public.chronicles for delete to authenticated
  using (storyteller_id = (select auth.uid()));

create policy "Storyteller reads the invite" on public.chronicle_invites for select to authenticated
  using (private.is_storyteller(chronicle_id));

create policy "Read who is at my table" on public.chronicle_members for select to authenticated
  using (private.is_member(chronicle_id) or private.is_storyteller(chronicle_id));

create policy "Read own or as Storyteller" on public.characters for select to authenticated
  using (owner_id = (select auth.uid()) or private.is_storyteller(chronicle_id));
create policy "Create own" on public.characters for insert to authenticated
  with check (owner_id = (select auth.uid()));
create policy "Edit own or as Storyteller" on public.characters for update to authenticated
  using (owner_id = (select auth.uid()) or private.is_storyteller(chronicle_id));
create policy "Delete own drafts" on public.characters for delete to authenticated
  using (owner_id = (select auth.uid()) and status = 'draft');

-- No insert, update or delete on rolls: only the server writes them.
create policy "Read rolls at my table" on public.rolls for select to authenticated
  using (private.is_member(chronicle_id) or private.is_storyteller(chronicle_id));

-- Actions for signed-in users --------------------------------------------------

create function public.invite_info(p_code text) returns table (chronicle_id uuid, name text)
language sql stable security definer set search_path = '' as $$
  select c.id, c.name from public.chronicle_invites i
  join public.chronicles c on c.id = i.chronicle_id
  where i.code = p_code;
$$;

create function public.join_chronicle(p_code text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_chronicle uuid;
begin
  select chronicle_id into v_chronicle from public.chronicle_invites where code = p_code;
  if v_chronicle is null then raise exception 'invite_not_found'; end if;
  if not private.is_storyteller(v_chronicle) then
    insert into public.chronicle_members (chronicle_id, user_id)
    values (v_chronicle, auth.uid()) on conflict do nothing;
  end if;
  return v_chronicle;
end;
$$;

create function public.reset_invite(p_chronicle uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_storyteller(p_chronicle) then raise exception 'not_allowed'; end if;
  update public.chronicle_invites set code = replace(gen_random_uuid()::text, '-', '')
  where chronicle_id = p_chronicle;
end;
$$;

-- A member leaves, or the Storyteller removes them. Their characters become drafts.
create function public.remove_member(p_chronicle uuid, p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is distinct from p_user and not private.is_storyteller(p_chronicle) then
    raise exception 'not_allowed';
  end if;
  delete from public.chronicle_members where chronicle_id = p_chronicle and user_id = p_user;
  update public.characters set chronicle_id = null, status = 'draft'
  where chronicle_id = p_chronicle and owner_id = p_user;
end;
$$;

create function public.submit_character(p_character uuid, p_chronicle uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not (private.is_member(p_chronicle) or private.is_storyteller(p_chronicle)) then
    raise exception 'not_allowed';
  end if;
  update public.characters set chronicle_id = p_chronicle, status = 'pending'
  where id = p_character and owner_id = auth.uid() and status = 'draft';
  if not found then raise exception 'not_allowed'; end if;
end;
$$;

-- p_version is the sheet the Storyteller looked at, so a late edit cannot slip through.
create function public.approve_character(p_character uuid, p_version integer) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.characters set status = 'approved'
  where id = p_character and status = 'pending' and version = p_version
    and private.is_storyteller(chronicle_id);
  if not found then raise exception 'sheet_changed'; end if;
end;
$$;

-- The Storyteller sends a character back, or the owner withdraws it.
create function public.release_character(p_character uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.characters set chronicle_id = null, status = 'draft'
  where id = p_character and status <> 'draft'
    and (owner_id = auth.uid() or private.is_storyteller(chronicle_id));
  if not found then raise exception 'not_allowed'; end if;
end;
$$;

create function public.username_available(p_username text) returns boolean
language sql stable security definer set search_path = '' as $$
  select not exists (select 1 from public.profiles where lower(username) = lower(p_username));
$$;

-- Actions for the server only -----------------------------------------------------

create function public.email_for_username(p_username text) returns text
language sql stable security definer set search_path = '' as $$
  select u.email from public.profiles p join auth.users u on u.id = p.id
  where lower(p.username) = lower(p_username);
$$;

-- Saves a bonus die or a Willpower reroll. Spending Willpower marks 1 superficial damage
-- on the sheet in the same transaction, and fails when no undamaged Willpower is left.
create function public.save_roll_step(
  p_roll_id uuid, p_user uuid, p_version integer, p_roll jsonb, p_spend_willpower boolean
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_roll public.rolls;
  v_character public.characters;
  v_left integer;
begin
  select * into v_roll from public.rolls where id = p_roll_id for update;
  if not found or v_roll.roller_id is distinct from p_user then raise exception 'not_allowed'; end if;
  if v_roll.version <> p_version then raise exception 'roll_changed'; end if;

  select * into v_character from public.characters where id = v_roll.character_id for update;
  if not found or v_character.status <> 'approved'
    or v_character.chronicle_id is distinct from v_roll.chronicle_id
  then raise exception 'not_allowed'; end if;
  if exists (
    select 1 from public.rolls
    where character_id = v_character.id and created_at > v_roll.created_at
  ) then raise exception 'roll_finished'; end if;

  if p_spend_willpower then
    v_left :=
      least(5, greatest(1, (v_character.traits #>> '{attributes,composure}')::integer))
      + least(5, greatest(1, (v_character.traits #>> '{attributes,resolve}')::integer))
      - (v_character.trackers #>> '{willpower,superficial}')::integer
      - (v_character.trackers #>> '{willpower,aggravated}')::integer;
    if v_left is null or v_left < 1 then raise exception 'no_willpower'; end if;
    update public.characters set trackers = jsonb_set(
      trackers, '{willpower,superficial}',
      to_jsonb((trackers #>> '{willpower,superficial}')::integer + 1)
    ) where id = v_character.id returning * into v_character;
  end if;

  update public.rolls set roll = p_roll, version = version + 1 where id = p_roll_id;
  return jsonb_build_object(
    'rollVersion', p_version + 1,
    'characterVersion', v_character.version,
    'trackers', v_character.trackers
  );
end;
$$;

revoke all on all functions in schema private from public, anon;
grant execute on function private.is_storyteller(uuid), private.is_member(uuid),
  private.shares_chronicle(uuid) to authenticated, service_role;

revoke all on function
  public.invite_info(text), public.join_chronicle(text), public.reset_invite(uuid),
  public.remove_member(uuid, uuid), public.submit_character(uuid, uuid),
  public.approve_character(uuid, integer), public.release_character(uuid),
  public.username_available(text), public.email_for_username(text),
  public.save_roll_step(uuid, uuid, integer, jsonb, boolean)
from public, anon, authenticated;
grant execute on function
  public.invite_info(text), public.join_chronicle(text), public.reset_invite(uuid),
  public.remove_member(uuid, uuid), public.submit_character(uuid, uuid),
  public.approve_character(uuid, integer), public.release_character(uuid)
to authenticated;
grant execute on function public.username_available(text) to anon, authenticated;
grant execute on function public.email_for_username(text),
  public.save_roll_step(uuid, uuid, integer, jsonb, boolean) to service_role;

-- Live roll log. Row-level security also filters what each listener receives.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.rolls;
  end if;
end;
$$;
