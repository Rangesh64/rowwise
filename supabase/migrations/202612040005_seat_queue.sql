begin;

create table rowwise_private.seat_queue (
  seat_id text not null references public.rowwise_inventory(id),
  owner_id uuid not null references auth.users(id) on delete cascade,
  ticket bigint generated always as identity,
  slot smallint not null check (slot between 1 and 3),
  hold_id uuid not null default gen_random_uuid(),
  primary key (seat_id, owner_id),
  unique (seat_id, slot)
);
create index seat_queue_owner on rowwise_private.seat_queue(owner_id);
alter table rowwise_private.seat_queue enable row level security;
revoke all on rowwise_private.seat_queue from public, anon, authenticated;

create table public.rowwise_queue_counts (
  seat_id text primary key references public.rowwise_inventory(id),
  event_id text not null references public.rowwise_events(slug),
  queue_count smallint not null check (queue_count between 0 and 3)
);
alter table public.rowwise_queue_counts enable row level security;
revoke all on public.rowwise_queue_counts from public, anon, authenticated;
grant select on public.rowwise_queue_counts to anon, authenticated;
create policy queue_counts_read on public.rowwise_queue_counts
  for select to anon, authenticated using (true);
alter publication supabase_realtime add table public.rowwise_queue_counts;

create function rowwise_private.refresh_queue_count() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  target text := coalesce(new.seat_id, old.seat_id);
begin
  insert into public.rowwise_queue_counts (seat_id, event_id, queue_count)
    select i.id, i.event_id, count(q.owner_id)
    from public.rowwise_inventory i
    left join rowwise_private.seat_queue q on q.seat_id = i.id
    where i.id = target group by i.id, i.event_id
  on conflict (seat_id) do update set queue_count = excluded.queue_count;
  return null;
end;
$$;
create trigger refresh_queue_count after insert or delete on rowwise_private.seat_queue
  for each row execute function rowwise_private.refresh_queue_count();

create function public.seat_queue_status(seat_id text) returns jsonb
language sql stable security definer set search_path = '' as $$
  with queue as (
    select owner_id, row_number() over (order by ticket) as position
    from rowwise_private.seat_queue q where q.seat_id = $1
  )
  select jsonb_build_object(
    'count', (select count(*) from queue),
    'position', (select position from queue where owner_id = auth.uid()),
    'hold', (select rowwise_private.hold_json(h) from rowwise_private.holds h
      where h.owner_id = auth.uid() and h.state = 'held' and h.expires_at > statement_timestamp()
        and $1 = any(h.seat_ids) limit 1)
  );
$$;

create function public.seat_queue_membership(event_slug text) returns jsonb
language sql stable security definer set search_path = '' as $$
  with ranked as (
    select q.seat_id, q.owner_id, row_number() over (partition by q.seat_id order by q.ticket) as position
    from rowwise_private.seat_queue q join public.rowwise_inventory i on i.id = q.seat_id
    where i.event_id = $1
  )
  select coalesce(jsonb_agg(jsonb_build_object('seatId', seat_id, 'position', position)), '[]'::jsonb)
  from ranked where owner_id = auth.uid();
$$;

-- Existing hold requests already lock every selected inventory row before inserting.
-- Between expiry and the scheduler tick, only the next ticket may acquire that seat.
create function rowwise_private.respect_seat_queue() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (
    select 1 from unnest(new.seat_ids) s(id) cross join lateral (
      select q.hold_id, q.owner_id from rowwise_private.seat_queue q
      where q.seat_id = s.id order by ticket limit 1
    ) first_in_line
    where first_in_line.hold_id <> new.id or first_in_line.owner_id <> new.owner_id
  ) then raise exception 'Someone is next in line for this seat.'; end if;
  return new;
end;
$$;
create trigger respect_seat_queue before insert on rowwise_private.holds
  for each row execute function rowwise_private.respect_seat_queue();

create function rowwise_private.advance_seat_queue(target text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  seat public.rowwise_inventory;
  candidate rowwise_private.seat_queue;
  deadline timestamptz;
begin
  select * into seat from public.rowwise_inventory where id = target for update;
  if not found then return; end if;
  if seat.booked or seat.locked then
    delete from rowwise_private.seat_queue where seat_id = target;
    return;
  end if;
  if seat.held_until > clock_timestamp() then return; end if;

  loop
    select * into candidate from rowwise_private.seat_queue where seat_id = target order by ticket limit 1 for update;
    if not found then return; end if;
    -- Normal checkout locks owner first and seat second. Defer a busy owner
    -- to the next tick rather than inverting that lock order or skipping them.
    if not pg_try_advisory_xact_lock(hashtextextended(candidate.owner_id::text, 9401)) then return; end if;
    if not exists (select from rowwise_private.holds where owner_id = candidate.owner_id
      and state = 'held' and expires_at > clock_timestamp()) then
      deadline := clock_timestamp() + interval '5 minutes';
      insert into rowwise_private.holds (id, owner_id, seat_ids, expires_at, event_id, total)
        values (candidate.hold_id, candidate.owner_id, array[target], deadline, seat.event_id, seat.price);
      insert into rowwise_private.hold_items (hold_id, inventory_id, price)
        values (candidate.hold_id, target, seat.price);
      update public.rowwise_inventory set held_until = deadline where id = target;
      delete from rowwise_private.seat_queue where seat_id = target and owner_id = candidate.owner_id;
      return;
    end if;
    -- A fan who already holds another checkout cannot receive a second hold.
    delete from rowwise_private.seat_queue where seat_id = target and owner_id = candidate.owner_id;
  end loop;
end;
$$;

create function rowwise_private.queue_on_inventory_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select from rowwise_private.seat_queue q where q.seat_id = new.id) then
    perform rowwise_private.advance_seat_queue(new.id);
  end if;
  return null;
end;
$$;
create trigger queue_on_inventory_change after update of held_until, booked, locked on public.rowwise_inventory
  for each row when (new.held_until is null or new.booked or new.locked)
  execute function rowwise_private.queue_on_inventory_change();

create function public.join_seat_queue(seat_id text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  viewer uuid := auth.uid();
  seat public.rowwise_inventory;
  free_slot integer;
begin
  if viewer is null then raise exception 'Sign in to join the queue.'; end if;
  perform pg_advisory_xact_lock(hashtextextended(viewer::text, 9401));
  select * into seat from public.rowwise_inventory where id = $1 for update;
  if not found or seat.booked or seat.locked then raise exception 'This seat is unavailable.'; end if;
  if exists (select from rowwise_private.seat_queue q where q.seat_id = $1 and q.owner_id = viewer) then
    return public.seat_queue_status($1);
  end if;
  if seat.held_until is null or seat.held_until <= clock_timestamp() then
    raise exception 'The hold ended. Refresh the seat map.';
  end if;
  if exists (select from rowwise_private.holds h where h.owner_id = viewer
      and h.state = 'held' and h.expires_at > clock_timestamp()) then
    raise exception 'Finish or release your current hold before joining.';
  end if;
  select s.n into free_slot from generate_series(1, 3) s(n)
    where not exists (select from rowwise_private.seat_queue q where q.seat_id = $1 and q.slot = s.n)
    order by s.n limit 1;
  if free_slot is null then raise exception 'This queue is full.'; end if;
  insert into rowwise_private.seat_queue (seat_id, owner_id, slot) values ($1, viewer, free_slot);
  return public.seat_queue_status($1);
end;
$$;

create function public.leave_seat_queue(seat_id text) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.rowwise_inventory where id = $1 for update;
  delete from rowwise_private.seat_queue q where q.seat_id = $1 and q.owner_id = auth.uid();
  return public.seat_queue_status($1);
end;
$$;

create function public.promote_next_in_queue(seat_id text) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform rowwise_private.advance_seat_queue($1);
  return public.seat_queue_status($1);
end;
$$;

create function rowwise_private.advance_due_queues() returns void
language plpgsql security definer set search_path = '' as $$
declare target text;
begin
  for target in
    select i.id from public.rowwise_inventory i
    join (select distinct seat_id from rowwise_private.seat_queue) q on q.seat_id = i.id
    where i.held_until is null or i.held_until <= clock_timestamp()
    order by i.id limit 250 for update of i skip locked
  loop
    perform rowwise_private.advance_seat_queue(target);
  end loop;
end;
$$;

revoke all on function rowwise_private.advance_due_queues(), rowwise_private.advance_seat_queue(text),
  rowwise_private.queue_on_inventory_change(), rowwise_private.refresh_queue_count(),
  rowwise_private.respect_seat_queue() from public, anon, authenticated;
revoke all on function public.seat_queue_status(text), public.seat_queue_membership(text),
  public.join_seat_queue(text), public.leave_seat_queue(text), public.promote_next_in_queue(text)
  from public, anon, authenticated;
grant execute on function public.seat_queue_status(text) to anon, authenticated;
grant execute on function public.seat_queue_membership(text), public.join_seat_queue(text),
  public.leave_seat_queue(text), public.promote_next_in_queue(text) to authenticated;

create extension if not exists pg_cron;
select cron.schedule('rowwise-advance-seat-queues', '1 second', 'select rowwise_private.advance_due_queues()');
select cron.schedule('rowwise-prune-queue-job-history', '17 * * * *', $job$
  delete from cron.job_run_details where jobid = (
    select jobid from cron.job where jobname = 'rowwise-advance-seat-queues'
  ) and end_time < now() - interval '24 hours'
$job$);

commit;
