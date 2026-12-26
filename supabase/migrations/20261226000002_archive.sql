-- A Storyteller can archive a chronicle, or one table in it, and restore it later. Everyone who could read it
-- still can, and nothing is deleted. Until it is restored, nobody can join, send or approve a character, roll,
-- or get or spend XP there. Players can still leave and take their characters back.

alter table public.chronicles add column archived_at timestamptz;
alter table public.chronicle_tables add column archived_at timestamptz;
-- The policies "Storyteller edits" and "Storyteller renames" say who may.
grant update (archived_at) on public.chronicles, public.chronicle_tables to authenticated;

create function private.refuse_archived() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_table uuid;
begin
  if tg_table_name = 'xp_log' then
    -- A copy takes the log along when a player takes a character back, so it is left out.
    select table_id into v_table from public.characters where id = new.character_id and copy_of is null;
  else
    v_table := new.table_id;
  end if;
  if exists (
    select 1 from public.chronicle_tables as t join public.chronicles as c on c.id = t.chronicle_id
    where t.id = v_table and (t.archived_at is not null or c.archived_at is not null)
  ) then
    raise exception 'archived' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke all on function private.refuse_archived() from public;

-- Triggers run in the order of their names, so place_character and place_roll have filled in the table by now.
create trigger refuse_archived before insert on public.chronicle_members
  for each row execute function private.refuse_archived();
create trigger refuse_archived before update of status on public.characters
  for each row when (new.status <> 'draft' and new.status <> old.status) execute function private.refuse_archived();
create trigger refuse_archived before insert on public.rolls
  for each row execute function private.refuse_archived();
create trigger refuse_archived before insert on public.xp_log
  for each row execute function private.refuse_archived();

-- As in 20261226000001_ask_removal.sql, with when a chronicle or table was archived.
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
        'archivedAt', c.archived_at,
        'tables', (
          select coalesce(jsonb_agg(jsonb_build_object(
            'id', t.id, 'name', t.name, 'createdAt', t.created_at, 'archivedAt', t.archived_at,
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
