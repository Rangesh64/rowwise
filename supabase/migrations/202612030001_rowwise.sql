begin;

create schema rowwise_private;
revoke all on schema rowwise_private from public, anon, authenticated;

create table public.rowwise_inventory (
  id text primary key,
  held_until timestamptz,
  booked boolean not null default false,
  check (not booked or held_until is null)
);

create table rowwise_private.holds (
  id uuid primary key,
  owner_id uuid not null,
  seat_ids text[] not null check (cardinality(seat_ids) between 1 and 8),
  expires_at timestamptz not null,
  state text not null default 'held' check (state in ('held', 'released', 'booked'))
);

create index rowwise_holds_owner_expiry on rowwise_private.holds (owner_id, expires_at);

alter table public.rowwise_inventory enable row level security;
revoke all on public.rowwise_inventory from public, anon, authenticated;
grant select on public.rowwise_inventory to anon, authenticated;
create policy rowwise_inventory_read on public.rowwise_inventory
  for select to anon, authenticated using (true);

alter publication supabase_realtime add table public.rowwise_inventory;

with layout as (
  select concat(s, '-', chr(64 + r), '-', n) as id,
         (s - 101) * 128 + (r - 1) * 16 + n - 1 as ordinal
  from generate_series(101, 108) s
  cross join generate_series(1, 8) r
  cross join generate_series(1, 16) n
)
insert into public.rowwise_inventory (id, booked)
select id, ordinal % 13 = 3 or ordinal % 19 = 5 from layout;

create function public.rowwise_snapshot() returns jsonb
language sql stable security invoker set search_path = ''
as $$
  select jsonb_build_object('now', statement_timestamp(), 'seats',
    coalesce(jsonb_agg(to_jsonb(i)), '[]'::jsonb))
  from public.rowwise_inventory i;
$$;

create function rowwise_private.hold_json(h rowwise_private.holds) returns jsonb
language sql immutable set search_path = ''
as $$
  select jsonb_build_object('id', h.id, 'seats', h.seat_ids, 'expiresAt', h.expires_at);
$$;

create function public.rowwise_hold(seat_ids text[], request_id uuid) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  viewer uuid := auth.uid();
  existing rowwise_private.holds;
  deadline timestamptz;
  seat_total integer;
  available_total integer;
  normalized text[];
begin
  if viewer is null then raise exception 'Sign in to reserve seats.'; end if;
  if request_id is null or coalesce(cardinality(seat_ids), 0) not between 1 and 8 then
    raise exception 'Select between one and eight seats.';
  end if;
  select array_agg(distinct seat order by seat) into normalized from unnest(seat_ids) as t(seat);
  if cardinality(normalized) <> cardinality(seat_ids) or array_position(normalized, null) is not null then
    raise exception 'Select distinct seats.';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(viewer::text, 9401));
  select * into existing from rowwise_private.holds where id = request_id;
  if found then
    if existing.owner_id = viewer and existing.seat_ids = normalized
       and existing.state = 'held' and existing.expires_at > clock_timestamp() then
      return rowwise_private.hold_json(existing);
    end if;
    raise exception 'This reservation request is no longer active.';
  end if;
  if exists (select 1 from rowwise_private.holds where owner_id = viewer and state = 'held' and expires_at > clock_timestamp()) then
    raise exception 'You already have an active hold.';
  end if;

  perform 1 from public.rowwise_inventory where id = any(normalized) order by id for update;
  get diagnostics seat_total = row_count;
  select count(*) into available_total
    from public.rowwise_inventory
    where id = any(normalized) and not booked and (held_until is null or held_until <= clock_timestamp());
  if seat_total <> cardinality(normalized) or available_total <> seat_total then
    raise exception 'A seat was just taken. Choose another available seat.';
  end if;
  deadline := clock_timestamp() + interval '5 minutes';
  insert into rowwise_private.holds(id, owner_id, seat_ids, expires_at)
    values(request_id, viewer, normalized, deadline) returning * into existing;
  update public.rowwise_inventory set held_until = deadline where id = any(normalized);
  return rowwise_private.hold_json(existing);
end;
$$;

create function public.rowwise_confirm(hold_id uuid) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  viewer uuid := auth.uid();
  entry rowwise_private.holds;
begin
  if viewer is null then raise exception 'Sign in to confirm your booking.'; end if;
  perform pg_advisory_xact_lock(hashtextextended(viewer::text, 9401));
  select * into entry from rowwise_private.holds where id = hold_id and owner_id = viewer;
  if not found then raise exception 'Reservation not found.'; end if;
  if entry.state <> 'booked' then
    perform 1 from public.rowwise_inventory where id = any(entry.seat_ids) order by id for update;
    if entry.state <> 'held' or entry.expires_at <= clock_timestamp() then
      raise exception 'Your seat hold expired.';
    end if;
    update public.rowwise_inventory set held_until = null, booked = true where id = any(entry.seat_ids);
    update rowwise_private.holds set state = 'booked' where id = hold_id;
  end if;
  return jsonb_build_object('reference', upper(left(hold_id::text, 8)), 'seats', entry.seat_ids);
end;
$$;

create function public.rowwise_release(hold_id uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  viewer uuid := auth.uid();
  entry rowwise_private.holds;
begin
  if viewer is null then raise exception 'Sign in to release seats.'; end if;
  perform pg_advisory_xact_lock(hashtextextended(viewer::text, 9401));
  select * into entry from rowwise_private.holds where id = hold_id and owner_id = viewer;
  if not found or entry.state <> 'held' then return; end if;
  perform 1 from public.rowwise_inventory where id = any(entry.seat_ids) order by id for update;
  if entry.expires_at > clock_timestamp() then
    update public.rowwise_inventory set held_until = null where id = any(entry.seat_ids) and held_until = entry.expires_at;
  end if;
  update rowwise_private.holds set state = 'released' where id = hold_id;
end;
$$;

revoke execute on function public.rowwise_snapshot() from public;
revoke execute on function public.rowwise_hold(text[], uuid), public.rowwise_confirm(uuid), public.rowwise_release(uuid) from public, anon, authenticated;
grant execute on function public.rowwise_snapshot() to anon, authenticated;
grant execute on function public.rowwise_hold(text[], uuid), public.rowwise_confirm(uuid), public.rowwise_release(uuid) to authenticated;

commit;
