-- Deleting an account clears rolls.roller_id. Without an index, that reads every roll.
create index rolls_roller_idx on public.rolls (roller_id);
