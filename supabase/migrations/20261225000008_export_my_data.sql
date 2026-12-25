-- Everything the app stores about the person who asks, for the download on the account page.
-- It names each column, so a new one is left out until someone decides that it belongs here.
-- Left out on purpose, because other people keep it private or it is about them: the text of a Storyteller's
-- notes (the player only learns that there are some), hidden difficulties, the sheet in a copy that a Storyteller kept, and the names, characters and rolls of
-- others. src/character/export/account-zip.ts tells the person so.

-- Whether a Storyteller other than the person who asks has notes on this character.
create function private.others_have_notes(p_character uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.storyteller_notes as n join public.chronicles as c on c.id = n.chronicle_id
    where n.character_id = p_character and c.storyteller_id <> auth.uid()
  );
$$;
revoke all on function private.others_have_notes(uuid) from public;

create function public.export_my_data() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'account', (
      select jsonb_build_object(
        'id', u.id, 'username', p.username, 'email', u.email, 'signedUpAt', u.created_at,
        'emailVerifiedAt', u.email_confirmed_at, 'lastLoginAt', u.last_sign_in_at,
        'deletionRequestedAt', (select requested_at from private.deletion_requests where user_id = u.id),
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
        'storytellerHasNotes', private.others_have_notes(copy.id)
      ) order by copy.created_at), '[]')
      from public.characters as copy join public.characters as mine on mine.id = copy.copy_of
      where mine.owner_id = auth.uid()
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
        'id', c.id, 'name', c.name, 'ruleset', c.ruleset, 'createdAt', c.created_at,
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
revoke all on function public.export_my_data() from public, anon, authenticated;
grant execute on function public.export_my_data() to authenticated;
