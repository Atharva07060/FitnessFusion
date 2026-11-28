-- Atomically save a class reservation in both the booking queue and the Enquiries view.
create or replace function public.submit_class_booking(
  p_name text,
  p_phone text,
  p_class_name text,
  p_session_time text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_name is null or char_length(btrim(p_name)) not between 2 and 120 then
    raise exception 'Please enter a name between 2 and 120 characters.';
  end if;
  if p_phone is null or char_length(p_phone) not between 10 and 24
     or p_phone !~ '^[+0-9 ()-]{10,24}$'
     or length(regexp_replace(p_phone, '[^0-9]', '', 'g')) not between 10 and 16 then
    raise exception 'Please enter a valid mobile number.';
  end if;
  if p_class_name is null or char_length(btrim(p_class_name)) not between 2 and 120 then
    raise exception 'Please choose a valid class.';
  end if;
  if p_session_time is null or char_length(btrim(p_session_time)) not between 3 and 120 then
    raise exception 'Please choose a valid session time.';
  end if;

  insert into public.class_bookings (name, phone, class_name, session_time)
    values (btrim(p_name), btrim(p_phone), btrim(p_class_name), btrim(p_session_time));

  insert into public.enquiries (name, phone, interest, message)
    values (
      btrim(p_name),
      btrim(p_phone),
      'Group classes',
      pg_catalog.format('Class reservation request: %s · %s', btrim(p_class_name), btrim(p_session_time))
    );
end;
$$;

revoke all on function public.submit_class_booking(text, text, text, text) from public, anon, authenticated;
grant execute on function public.submit_class_booking(text, text, text, text) to anon;
