-- A player can ask the Storyteller to remove a character that stayed behind. The Storyteller chooses to keep
-- or remove it. The app removes it when there is no answer in 30 days.
--  * For a copy of a character they took back: ask_removal, from the player's own character.
--  * With their account: take_deletion_request notes it, and leave_characters puts it on what stays. Their email
--    is kept until they are told the answer.

alter table public.characters
  -- Asked, or answered with keep. Null without a request. Removing it is the other answer.
  add column removal text check (removal in ('asked', 'kept')),
  add column removal_asked_at timestamptz,
  add constraint removal_without_player check (removal is null or owner_id is null),
  add constraint removal_has_time check ((removal is null) = (removal_asked_at is null));
create index characters_removal_idx on public.characters (removal_asked_at) where removal = 'asked';

-- What became of the player's request, from their own character: 'none' while they can still ask for a copy,
-- 'asked', or 'kept'. Null when no Storyteller has a copy. The copy itself is not theirs to see.
create function public.removal_request(p_character uuid) returns text
language sql stable security definer set search_path = '' as $$
  select case
    when count(*) = 0 then null
    when bool_or(copy.removal is null) then 'none'
    when bool_or(copy.removal = 'asked') then 'asked'
    else 'kept'
  end
  from public.characters as copy join public.characters as mine on mine.id = copy.copy_of
  where mine.id = p_character and mine.owner_id = auth.uid();
$$;

-- Asks for every copy, or takes that back. An answer stands, so nobody can ask for the same copy again.
create function public.ask_removal(p_character uuid, p_ask boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if public.removal_request(p_character) is null then raise exception 'not_allowed'; end if;
  if p_ask then
    update public.characters set removal = 'asked', removal_asked_at = now()
    where copy_of = p_character and removal is null;
  else
    update public.characters set removal = null, removal_asked_at = null
    where copy_of = p_character and removal = 'asked';
  end if;
end;
$$;

-- Where to send the answer when the account is gone. Only the server reads it, so a Storyteller cannot see who the
-- player was. A row goes once its email is sent, and after 31 days in any case.
create table public.removal_contacts (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  -- Null once the character is gone.
  character_id uuid references public.characters (id) on delete set null,
  name text not null,
  -- The Storyteller kept or removed it, or did not answer. Null while waiting.
  outcome text check (outcome in ('kept', 'removed', 'unanswered')),
  created_at timestamptz not null default now(),
  -- When the server last took it to send the email, so that two calls do not both send one.
  taken_at timestamptz
);
create index removal_contacts_character_idx on public.removal_contacts (character_id);
alter table public.removal_contacts enable row level security;
revoke all on public.removal_contacts from anon, authenticated;
grant all on public.removal_contacts to service_role;

create function private.contact_removed() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.removal_contacts set outcome = 'removed' where character_id = old.id and outcome is null;
  return old;
end;
$$;
create trigger contact_removed before delete on public.characters
  for each row when (old.removal = 'asked') execute function private.contact_removed();
revoke all on function private.contact_removed() from public;

-- For the server: the answers to send now. One that could not be sent comes back an hour later.
create function public.take_removal_contacts() returns setof public.removal_contacts
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.removal_contacts where created_at < now() - interval '31 days';
  return query update public.removal_contacts set taken_at = now()
  where outcome is not null and (taken_at is null or taken_at < now() - interval '1 hour')
  returning *;
end;
$$;

-- The Storyteller keeps the character. To remove it, they use release_character.
create function public.keep_character(p_character uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.characters set removal = 'kept', notice = false
  where id = p_character and removal = 'asked' and private.is_storyteller(chronicle_id);
  if not found then raise exception 'not_allowed'; end if;
  update public.removal_contacts set outcome = 'kept' where character_id = p_character and outcome is null;
end;
$$;

-- Says that the app removed a character because nobody answered. One for the Storyteller, and one for the player
-- while they still have their own character. Reading it deletes it.
create table public.removal_notices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  -- For the Storyteller: where it was.
  chronicle_id uuid references public.chronicles (id) on delete cascade,
  -- For the player: their own character.
  character_id uuid references public.characters (id) on delete cascade,
  name text not null,
  removed_at timestamptz not null default now(),
  constraint for_storyteller_or_player check ((chronicle_id is null) <> (character_id is null))
);
create index removal_notices_user_idx on public.removal_notices (user_id);
create index removal_notices_chronicle_idx on public.removal_notices (chronicle_id);
create index removal_notices_character_idx on public.removal_notices (character_id);
alter table public.removal_notices enable row level security;
revoke all on public.removal_notices from anon, authenticated;
grant all on public.removal_notices to service_role;
grant select, delete on public.removal_notices to authenticated;
create policy "Read own" on public.removal_notices for select to authenticated using (user_id = (select auth.uid()));
create policy "Dismiss own" on public.removal_notices for delete to authenticated using (user_id = (select auth.uid()));

-- For the server, which calls it every day. Returns how many characters it removed. Their rolls stay in the log.
create function public.remove_unanswered() returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_count integer;
begin
  update public.removal_contacts set outcome = 'unanswered'
  where outcome is null and character_id in (
    select id from public.characters where removal = 'asked' and removal_asked_at < now() - interval '30 days'
  );
  with removed as (
    delete from public.characters where removal = 'asked' and removal_asked_at < now() - interval '30 days'
    returning name, chronicle_id, copy_of
  ), storytellers as (
    insert into public.removal_notices (user_id, chronicle_id, name)
    select c.storyteller_id, c.id, removed.name
    from removed join public.chronicles as c on c.id = removed.chronicle_id
  ), players as (
    -- With the name of the player's own character, because the Storyteller can change the copy.
    insert into public.removal_notices (user_id, character_id, name)
    select mine.owner_id, mine.id, mine.name
    from removed join public.characters as mine on mine.id = removed.copy_of
    where mine.owner_id is not null
  )
  select count(*) into v_count from removed;
  return v_count;
end;
$$;

-- With the account ------------------------------------------------------------------------

alter table private.deletion_requests 
  add column ask_removal boolean not null default false,
  -- Only when they asked, to tell them the answer.
  add column email text;

-- As before, but the row stays until the account goes, so that leave_characters can read it.
drop function public.take_deletion_request(uuid);
create function public.take_deletion_request(p_user uuid, p_ask_removal boolean default false) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  update private.deletion_requests set requested_at = '-infinity', ask_removal = p_ask_removal,
    email = case when p_ask_removal then (select email from auth.users where id = p_user) end
  where user_id = p_user and requested_at > now() - interval '1 hour';
  return found;
end;
$$;

create or replace function private.leave_characters() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_ask boolean := exists (select 1 from private.deletion_requests where user_id = old.id and ask_removal);
begin
  if v_ask then
    -- Before the link to the player goes. A copy that the Storyteller chose to keep has its answer already.
    insert into public.removal_contacts (email, character_id, name)
    select r.email, stays.id, coalesce(mine.name, stays.name)
    from public.characters as stays
    join public.chronicles as c on c.id = stays.chronicle_id
    left join public.characters as mine on mine.id = stays.copy_of
    join private.deletion_requests as r on r.user_id = old.id
    where r.email is not null and stays.removal is distinct from 'kept'
      and (mine.owner_id = old.id or stays.owner_id = old.id and c.storyteller_id <> old.id);
  end if;
  update public.characters
  set player_left = 'account', notice = true, copy_of = null,
    removal = case when v_ask then coalesce(removal, 'asked') else removal end,
    removal_asked_at = case when v_ask then coalesce(removal_asked_at, now()) else removal_asked_at end
  where copy_of in (select id from public.characters where owner_id = old.id);
  -- Characters left out here, such as drafts, go through the foreign key's cascade.
  update public.characters
  set owner_id = null, player_left = 'account', notice = true,
    removal = case when v_ask then 'asked' end, removal_asked_at = case when v_ask then now() end,
    approved_traits = null, approved_story = null, approved_in = null
  where owner_id = old.id
    and chronicle_id in (select id from public.chronicles where storyteller_id <> old.id);
  return old;
end;
$$;

revoke all on function public.removal_request(uuid), public.ask_removal(uuid, boolean), public.keep_character(uuid),
  public.remove_unanswered(), public.take_removal_contacts(), public.take_deletion_request(uuid, boolean) from public, anon, authenticated;
grant execute on function public.removal_request(uuid), public.ask_removal(uuid, boolean),
  public.keep_character(uuid) to authenticated;
grant execute on function public.remove_unanswered(), public.take_removal_contacts(), public.take_deletion_request(uuid, boolean) to service_role;

-- Downloading account data ------------------------------------------------------------------

-- As in 20261225000011_xp.sql, with the request to remove a kept copy, and unread notices of a removal.
create or replace function public.export_my_data() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'account', (
      select jsonb_build_object(
        'id', u.id, 'username', p.username, 'email', u.email, 'signedUpAt', u.created_at,
        'emailVerifiedAt', u.email_confirmed_at, 'lastLoginAt', u.last_sign_in_at,
        'deletionRequestedAt', (select nullif(requested_at, '-infinity') from private.deletion_requests where user_id = u.id),
        'policyVersionSeen', (select version from public.policy_reads where user_id = u.id)
      )
      from auth.users as u join public.profiles as p on p.id = u.id where u.id = auth.uid()
    ),
    'openLogins', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'startedAt', created_at, 'lastUsedAt', updated_at, 'ipAddress', host(ip), 'browser', user_agent
      ) order by created_at), '[]')
      from auth.sessions where user_id = auth.uid()
    ),
    'loginHistory', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'at', created_at, 'action', payload ->> 'action', 'ipAddress', nullif(ip_address, '')
      ) order by created_at), '[]')
      from auth.audit_log_entries where payload ->> 'actor_id' = auth.uid()::text
    ),
    'characters', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', id, 'name', name, 'status', status, 'chronicleId', chronicle_id, 'tableId', table_id,
        'createdAt', created_at, 'updatedAt', updated_at, 'traits', traits, 'trackers', trackers, 'story', story,
        'storytellerHasNotes', private.others_have_notes(id),
        'xpSaved', xp_saved,
        'xpLog', (
          select coalesce(jsonb_agg(jsonb_build_object(
            'at', e.created_at, 'kind', e.kind, 'amount', e.amount, 'reason', e.reason, 'item', e.item, 'status', e.status
          ) order by e.id), '[]')
          from public.xp_log as e where e.character_id = characters.id
        ),
        'lastApproved', case when approved_in is not null then jsonb_build_object(
          'chronicleId', approved_in, 'traits', approved_traits, 'story', approved_story
        ) end
      ) order by created_at, id), '[]')
      from public.characters where owner_id = auth.uid()
    ),
    -- With the name of the player's own character, because the Storyteller can change the copy.
    'keptCopies', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'characterId', mine.id, 'name', mine.name, 'chronicleId', copy.chronicle_id, 'keptSince', copy.created_at,
        'removalRequest', copy.removal, 'removalAskedAt', copy.removal_asked_at,
        'storytellerHasNotes', private.others_have_notes(copy.id)
      ) order by copy.created_at), '[]')
      from public.characters as copy join public.characters as mine on mine.id = copy.copy_of
      where mine.owner_id = auth.uid()
    ),
    'removalNotices', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'name', name, 'chronicleId', chronicle_id, 'characterId', character_id, 'removedAt', removed_at
      ) order by removed_at), '[]')
      from public.removal_notices where user_id = auth.uid()
    ),
    'tablesJoined', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'chronicleId', c.id, 'chronicle', c.name, 'tableId', t.id, 'table', t.name, 'joinedAt', m.joined_at
      ) order by m.joined_at), '[]')
      from public.chronicle_members as m
      join public.chronicle_tables as t on t.id = m.table_id
      join public.chronicles as c on c.id = m.chronicle_id
      where m.user_id = auth.uid()
    ),
    'chroniclesRun', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', c.id, 'name', c.name, 'ruleset', c.ruleset, 'approveSpends', c.approve_spends, 'createdAt', c.created_at,
        'tables', (
          select coalesce(jsonb_agg(jsonb_build_object(
            'id', t.id, 'name', t.name, 'createdAt', t.created_at,
            'inviteCode', (select code from public.chronicle_invites where table_id = t.id)
          ) order by t.created_at), '[]')
          from public.chronicle_tables as t where t.chronicle_id = c.id
        ),
        'myNotes', (
          select coalesce(jsonb_agg(jsonb_build_object(
            'characterId', n.character_id, 'text', n.body, 'updatedAt', n.updated_at
          ) order by n.updated_at), '[]')
          from public.storyteller_notes as n where n.chronicle_id = c.id
        )
      ) order by c.created_at), '[]')
      from public.chronicles as c where c.storyteller_id = auth.uid()
    ),
    -- The number of a hidden difficulty is in another table, so `difficulty` is empty then.
    'rolls', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', id, 'at', created_at, 'chronicleId', chronicle_id, 'tableId', table_id, 'characterId', character_id,
        'characterName', character_name, 'pool', pool, 'roll', roll, 'difficulty', difficulty,
        'difficultyHidden', difficulty_hidden
      ) order by created_at, id), '[]')
      from public.rolls where roller_id = auth.uid()
    )
  );
$$;
