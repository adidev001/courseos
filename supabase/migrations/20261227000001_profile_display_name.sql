-- Editable display name on profiles (Settings profile card).
alter table public.profiles
  add column if not exists display_name text;

-- Keep the same owner-only access; existing RLS policies cover the new column.
