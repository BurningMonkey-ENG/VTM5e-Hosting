-- The contact form may send 10 messages an hour, so nobody can flood the mailbox.
-- Only the times are kept, not who wrote or what.

create table private.contact_messages (sent_at timestamptz not null default now());

-- True when one more may go out, which it then counts. For the server only.
create function public.take_contact_slot() returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  lock table private.contact_messages in exclusive mode; -- Two messages at once take turns.
  delete from private.contact_messages where sent_at <= now() - interval '1 hour';
  if (select count(*) from private.contact_messages) >= 10 then return false; end if;
  insert into private.contact_messages default values;
  return true;
end;
$$;
revoke all on function public.take_contact_slot() from public, anon, authenticated;
grant execute on function public.take_contact_slot() to service_role;
