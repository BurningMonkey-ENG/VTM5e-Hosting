-- A chronicle can have several tables: groups that play in the same world, each with its own players,
-- invite, characters and roll log. Players reach only their own tables, the Storyteller all of them.
-- Every chronicle has at least one. Chronicles from before get one table with everything they had.
--
-- The site that was live before this migration keeps running until the new one is built, or longer if that
-- build fails. So submit_character, remove_member and reset_invite stay as they are, and characters and
-- rolls saved without a table get one.

create table public.chronicle_tables (
  id uuid primary key default gen_random_uuid(),
  chronicle_id uuid not null references public.chronicles (id) on delete cascade,
  name text not null default 'Table 1' check (char_length(btrim(name)) between 1 and 80),
  created_at timestamptz not null default now(),
  -- For the foreign keys below, which keep a table and its chronicle together.
  unique (chronicle_id, id)
);
insert into public.chronicle_tables (chronicle_id, created_at) select id, created_at from public.chronicles;

alter table public.chronicle_invites add column table_id uuid;
alter table public.chronicle_members add column table_id uuid;
alter table public.characters add column table_id uuid;
alter table public.rolls add column table_id uuid;

update public.chronicle_invites as i set table_id = t.id
from public.chronicle_tables as t where t.chronicle_id = i.chronicle_id;
update public.chronicle_members as m set table_id = t.id
from public.chronicle_tables as t where t.chronicle_id = m.chronicle_id;
update public.rolls as r set table_id = t.id
from public.chronicle_tables as t where t.chronicle_id = r.chronicle_id;
-- Without the trigger, so a sheet that is open somewhere does not count as changed.
alter table public.characters disable trigger guard_character;
update public.characters as c set table_id = t.id
from public.chronicle_tables as t where t.chronicle_id = c.chronicle_id;
alter table public.characters enable trigger guard_character;

alter table public.chronicle_invites
  drop constraint chronicle_invites_pkey,
  add primary key (table_id),
  add foreign key (chronicle_id, table_id) references public.chronicle_tables (chronicle_id, id) on delete cascade;
create index chronicle_invites_chronicle_idx on public.chronicle_invites (chronicle_id, table_id);

-- One person can play at several tables of a chronicle.
alter table public.chronicle_members
  drop constraint chronicle_members_pkey,
  add primary key (table_id, user_id),
  add foreign key (chronicle_id, table_id) references public.chronicle_tables (chronicle_id, id) on delete cascade;
create index chronicle_members_chronicle_idx on public.chronicle_members (chronicle_id, table_id);

alter table public.characters
  add constraint table_with_chronicle check ((table_id is null) = (chronicle_id is null)),
  add foreign key (chronicle_id, table_id) references public.chronicle_tables (chronicle_id, id);
drop index public.characters_chronicle_idx;
create index characters_chronicle_idx on public.characters (chronicle_id, table_id);

alter table public.rolls
  alter column table_id set not null,
  add foreign key (chronicle_id, table_id) references public.chronicle_tables (chronicle_id, id) on delete cascade;
drop index public.rolls_chronicle_idx;
create index rolls_chronicle_idx on public.rolls (chronicle_id, table_id, created_at desc);

-- New chronicles and tables ----------------------------------------------------

create function private.create_first_table() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.chronicle_tables (chronicle_id) values (new.id);
  return new;
end;
$$;
drop trigger create_invite on public.chronicles;
create trigger create_first_table after insert on public.chronicles
  for each row execute function private.create_first_table();

create or replace function private.create_invite() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.chronicle_invites (chronicle_id, table_id) values (new.chronicle_id, new.id);
  return new;
end;
$$;
create trigger create_invite after insert on public.chronicle_tables
  for each row execute function private.create_invite();

-- A character is at a table exactly while it is in a chronicle. Without a given table, it goes to one its
-- player is at, or else to the first.
create function private.place_character() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.chronicle_id is null then
    new.table_id := null;
  elsif new.table_id is null then
    select t.id into new.table_id from public.chronicle_tables as t
    left join public.chronicle_members as m on m.table_id = t.id and m.user_id = new.owner_id
    where t.chronicle_id = new.chronicle_id
    order by m.joined_at nulls last, t.created_at limit 1;
  end if;
  return new;
end;
$$;
create trigger place_character before insert or update of chronicle_id, table_id on public.characters
  for each row execute function private.place_character();

create function private.place_roll() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.table_id is null then
    select table_id into new.table_id from public.characters where id = new.character_id;
  end if;
  return new;
end;
$$;
create trigger place_roll before insert on public.rolls
  for each row execute function private.place_roll();

-- As before, but a copy stays at the table where the character was.
create or replace function private.keep_copy() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_copy uuid;
begin
  if old.status = 'approved' and new.status <> 'approved' then
    -- Only when the player did it, and not for a Storyteller's own character.
    if auth.uid() is distinct from old.owner_id or private.is_storyteller(old.chronicle_id) then return null; end if;
    insert into public.characters
      (owner_id, player_left, notice, copy_of, chronicle_id, table_id, status, name, traits, trackers, story)
    values
      (null, 'taken_back', true, old.id, old.chronicle_id, old.table_id, 'approved',
        old.name, old.traits, old.trackers, old.story)
    returning id into v_copy;
    update public.rolls set character_id = v_copy
    where character_id = old.id and chronicle_id = old.chronicle_id;
    update public.storyteller_notes set character_id = v_copy
    where character_id = old.id and chronicle_id = old.chronicle_id;
  elsif old.status <> 'approved' and new.status = 'approved' then
    -- The original is back, with what belonged to the copy.
    select id into v_copy from public.characters where copy_of = new.id and chronicle_id = new.chronicle_id;
    if v_copy is null then return null; end if;
    update public.rolls set character_id = new.id where character_id = v_copy;
    insert into public.storyteller_notes (character_id, chronicle_id, body)
    select new.id, chronicle_id, body from public.storyteller_notes where character_id = v_copy
    on conflict (character_id, chronicle_id) do update
      set body = left(excluded.body || E'\n\n' || storyteller_notes.body, 10000), updated_at = now();
    delete from public.characters where id = v_copy;
  end if;
  return null;
end;
$$;

-- Who reaches what ---------------------------------------------------------------

create function private.at_table(p_table uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.chronicle_members
    where table_id = p_table and user_id = auth.uid()
  );
$$;

-- People at the same table. The Storyteller is at every table of the chronicle.
create or replace function private.shares_chronicle(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  with people as (
    select table_id, user_id from public.chronicle_members
    union all
    select t.id, c.storyteller_id from public.chronicle_tables as t
    join public.chronicles as c on c.id = t.chronicle_id
  )
  select exists (
    select 1 from people mine join people theirs using (table_id)
    where mine.user_id = auth.uid() and theirs.user_id = p_user
  );
$$;

alter table public.chronicle_tables enable row level security;
revoke all on public.chronicle_tables from anon, authenticated;
grant all on public.chronicle_tables to service_role;
grant select, insert (chronicle_id, name), update (name) on public.chronicle_tables to authenticated;

create policy "Read my tables" on public.chronicle_tables for select to authenticated
  using (private.at_table(id) or private.is_storyteller(chronicle_id));
create policy "Storyteller adds" on public.chronicle_tables for insert to authenticated
  with check (private.is_storyteller(chronicle_id));
create policy "Storyteller renames" on public.chronicle_tables for update to authenticated
  using (private.is_storyteller(chronicle_id));

alter policy "Read who is at my table" on public.chronicle_members
  using (private.at_table(table_id) or private.is_storyteller(chronicle_id));
alter policy "Read rolls at my table" on public.rolls
  using (private.at_table(table_id) or private.is_storyteller(chronicle_id));

-- Actions for signed-in users ------------------------------------------------------

drop function public.invite_info(text);
create function public.invite_info(p_code text)
returns table (chronicle_id uuid, name text, table_id uuid, table_name text)
language sql stable security definer set search_path = '' as $$
  select c.id, c.name, t.id, t.name from public.chronicle_invites i
  join public.chronicle_tables t on t.id = i.table_id
  join public.chronicles c on c.id = t.chronicle_id
  where i.code = p_code;
$$;

create or replace function public.join_chronicle(p_code text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_chronicle uuid;
  v_table uuid;
begin
  select chronicle_id, table_id into v_chronicle, v_table from public.chronicle_invites where code = p_code;
  if v_chronicle is null then raise exception 'invite_not_found'; end if;
  if not private.is_storyteller(v_chronicle) then
    insert into public.chronicle_members (chronicle_id, table_id, user_id)
    values (v_chronicle, v_table, auth.uid()) on conflict do nothing;
  end if;
  return v_chronicle;
end;
$$;

create function public.reset_table_invite(p_table uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.chronicle_invites set code = replace(gen_random_uuid()::text, '-', '')
  where table_id = p_table and private.is_storyteller(chronicle_id);
  if not found then raise exception 'not_allowed'; end if;
end;
$$;

create function public.submit_to_table(p_character uuid, p_table uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_chronicle uuid;
begin
  select chronicle_id into v_chronicle from public.chronicle_tables where id = p_table;
  if v_chronicle is null or not (private.at_table(p_table) or private.is_storyteller(v_chronicle)) then
    raise exception 'not_allowed';
  end if;
  update public.characters set chronicle_id = v_chronicle, table_id = p_table, status = 'pending'
  where id = p_character and owner_id = auth.uid() and status = 'draft';
  if not found then raise exception 'not_allowed'; end if;
end;
$$;

-- A player leaves a table, or the Storyteller removes them. Their characters there become drafts.
create function public.leave_table(p_table uuid, p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_chronicle uuid;
begin
  select chronicle_id into v_chronicle from public.chronicle_tables where id = p_table;
  if v_chronicle is null or (auth.uid() is distinct from p_user and not private.is_storyteller(v_chronicle)) then
    raise exception 'not_allowed';
  end if;
  delete from public.chronicle_members where table_id = p_table and user_id = p_user;
  update public.characters set chronicle_id = null, status = 'draft'
  where table_id = p_table and owner_id = p_user;
end;
$$;

-- Only an unused table goes, so this never takes a roll log or a character with it.
create function public.delete_table(p_table uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_chronicle uuid;
begin
  select chronicle_id into v_chronicle from public.chronicle_tables where id = p_table;
  if v_chronicle is null or not private.is_storyteller(v_chronicle) then raise exception 'not_allowed'; end if;
  -- Two deletions take turns, and nobody joins while the table is checked.
  perform 1 from public.chronicles where id = v_chronicle for update;
  perform 1 from public.chronicle_tables where id = p_table for update;
  if (select count(*) from public.chronicle_tables where chronicle_id = v_chronicle) < 2
    or exists (select 1 from public.chronicle_members where table_id = p_table)
    or exists (select 1 from public.characters where table_id = p_table)
    or exists (select 1 from public.rolls where table_id = p_table)
  then
    raise exception 'table_in_use';
  end if;
  delete from public.chronicle_tables where id = p_table;
end;
$$;

revoke all on function private.create_first_table(), private.place_character(), private.place_roll(),
  private.at_table(uuid) from public;
grant execute on function private.at_table(uuid) to authenticated, service_role;

revoke all on function public.invite_info(text), public.reset_table_invite(uuid),
  public.submit_to_table(uuid, uuid), public.leave_table(uuid, uuid), public.delete_table(uuid)
from public, anon, authenticated;
grant execute on function public.invite_info(text), public.reset_table_invite(uuid),
  public.submit_to_table(uuid, uuid), public.leave_table(uuid, uuid), public.delete_table(uuid)
to authenticated;
