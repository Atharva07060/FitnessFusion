insert into public.enquiries (name, phone, interest, message, status, created_at)
select btrim(b.name), btrim(b.phone), 'Group classes',
       pg_catalog.format('Class reservation request: %s · %s', btrim(b.class_name), btrim(b.session_time)),
       'new', b.created_at
from public.class_bookings b
where not exists (
  select 1 from public.enquiries e
  where e.name = btrim(b.name)
    and e.phone = btrim(b.phone)
    and e.message = pg_catalog.format('Class reservation request: %s · %s', btrim(b.class_name), btrim(b.session_time))
);
