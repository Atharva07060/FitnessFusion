-- AS Fitness Fusion public website intake tables.
-- Anonymous visitors can submit a request, but cannot read, edit, or delete rows.

create table public.enquiries (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 2 and 120),
  phone text not null check (char_length(phone) between 10 and 24),
  email text,
  interest text not null default 'Membership'
    check (interest in ('Membership', 'Personal training', 'Group classes', 'Gym tour')),
  message text not null default '' check (char_length(message) <= 3000),
  status text not null default 'new' check (status in ('new', 'contacted', 'closed')),
  created_at timestamptz not null default now(),
  constraint enquiries_email_format check (
    email is null or (char_length(email) <= 254 and email ~* '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$')
  )
);

create table public.class_bookings (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 2 and 120),
  phone text not null check (char_length(phone) between 10 and 24),
  class_name text not null check (char_length(btrim(class_name)) between 2 and 120),
  session_time text not null check (char_length(btrim(session_time)) between 3 and 120),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'cancelled')),
  created_at timestamptz not null default now()
);

create index enquiries_created_at_idx on public.enquiries (created_at desc);
create index class_bookings_created_at_idx on public.class_bookings (created_at desc);

alter table public.enquiries enable row level security;
alter table public.class_bookings enable row level security;

revoke all on table public.enquiries, public.class_bookings from public, anon, authenticated;
grant usage on schema public to anon;
grant insert on table public.enquiries, public.class_bookings to anon;
grant select on table public.enquiries, public.class_bookings to authenticated;

create policy "Visitors may submit valid enquiries"
  on public.enquiries for insert to anon
  with check (
    status = 'new'
    and char_length(btrim(name)) between 2 and 120
    and length(regexp_replace(phone, '[^0-9]', '', 'g')) between 10 and 16
    and (email is null or (char_length(email) <= 254 and email ~* '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'))
  );

create policy "Visitors may submit pending class requests"
  on public.class_bookings for insert to anon
  with check (
    status = 'pending'
    and char_length(btrim(name)) between 2 and 120
    and length(regexp_replace(phone, '[^0-9]', '', 'g')) between 10 and 16
    and char_length(btrim(class_name)) between 2 and 120
    and char_length(btrim(session_time)) between 3 and 120
  );

-- Only users with a server-managed admin app_metadata claim can read private submissions.
create policy "Admins can view enquiries"
  on public.enquiries for select to authenticated
  using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');

create policy "Admins can view class bookings"
  on public.class_bookings for select to authenticated
  using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');

-- Atomically save a class reservation in both the booking queue and the Enquiries view.
create or replace function public.submit_class_booking(
  p_name text,
  p_phone text,
  p_class_name text,
  p_session_time text
)
returns void
language plpgsql
security invoker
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
