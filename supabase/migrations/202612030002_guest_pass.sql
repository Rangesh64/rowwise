begin;
create function public.rowwise_guest_pass() returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'hold', (select rowwise_private.hold_json(h) from rowwise_private.holds h
             where owner_id = auth.uid() and state = 'held' and expires_at > statement_timestamp()
             order by expires_at desc limit 1),
    'receipts', coalesce((select jsonb_agg(jsonb_build_object(
      'reference', upper(left(id::text, 8)), 'seats', seat_ids) order by expires_at desc)
      from rowwise_private.holds where owner_id = auth.uid() and state = 'booked'), '[]'::jsonb)
  );
$$;
revoke execute on function public.rowwise_guest_pass() from public, anon;
grant execute on function public.rowwise_guest_pass() to authenticated;
commit;
