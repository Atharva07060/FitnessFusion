# AS Fitness Fusion — Akola

A responsive gym website for AS Fitness Fusion Akola. Public membership enquiries and class booking requests are written to the connected Supabase project. The client uses a publishable key only; Row Level Security allows validated inserts and blocks public reads or edits.

## Project structure

- `index.html`, `styles.css`, `script.js` — public website and interactions.
- `supabase-config.js` — Supabase project URL and browser-safe publishable key.
- `supabase/schema.sql` — schema and RLS setup for website enquiries and class requests.
- `admin.html`, `admin.css`, `admin.js` — separate club admin screen.
- `backend/app.py` — existing Flask API and SQLAlchemy models for the admin tools.

## Run the public website

Serve the project root over HTTP, for example:

```powershell
python -m http.server 8000
```

Open `http://localhost:8000`. The contact form saves to Supabase table `enquiries`; class reservations save to `class_bookings` as pending requests. The public site does not need the Flask server for these two forms.

The active Supabase project is `FitnessFusion` (`umstyubibqvxwnwwompt`). Its schema is set up in `supabase/schema.sql`. The key in `supabase-config.js` is a browser-safe publishable key; never put a Supabase secret/service-role key there. Public access is restricted by the RLS policies in `supabase/schema.sql`.

## Admin dashboard

The separate `admin.html` dashboard still uses the Flask API and its configured database. To run it locally, configure `backend/.env` from `.env.example`, install `backend/requirements.txt`, apply Flask migrations, create the admin login, and run Flask on port 5000. The admin backend has not yet been moved to Supabase Auth or the new Supabase tables.

The public website also has a read-only **Admin access** panel in the bottom-right corner for Supabase enquiries and bookings. It uses Supabase Auth email/password sign-in. The database only returns these records to authenticated users whose server-managed `app_metadata.role` is `admin`; the website does not contain an admin password or service-role key. Create the single admin user in Supabase Authentication, then grant that user the `admin` app metadata role from a trusted server-side/admin workflow. Do not use editable `user_metadata` for this role.

## Deploying the public site

Vercel serves the static site from the repository root using `vercel.json`. Enquiries and class requests go straight to Supabase. Configure the Vercel project root as `./` if it is currently set to a subfolder.

## Reference

[AS Fitness Fusion Akola member portal](https://app2023.13designstreet.com/asff_akola/webapp/index.php?branch_id=UzN4eE9JUEUzaUltOERvTTJKVVNGUT09)
