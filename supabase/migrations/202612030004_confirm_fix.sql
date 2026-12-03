begin;
create or replace function public.rowwise_confirm(hold_id uuid) returns jsonb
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
    if exists(select 1 from public.rowwise_inventory where id=any(entry.seat_ids) and (booked or held_until is distinct from entry.expires_at)) then raise exception 'Your reservation is no longer valid.'; end if;
    insert into rowwise_private.booking_items select rowwise_confirm.hold_id,inventory_id,price from rowwise_private.hold_items where rowwise_private.hold_items.hold_id=rowwise_confirm.hold_id;
    update public.rowwise_inventory set held_until = null, booked = true where id = any(entry.seat_ids);
    update rowwise_private.holds set state = 'booked' where id = hold_id;
  end if;
  return jsonb_build_object('reference', upper(left(hold_id::text, 8)), 'seats', entry.seat_ids,'eventId',entry.event_id,'total',entry.total);
end;
$$;

commit;
