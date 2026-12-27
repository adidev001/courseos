-- Access policy: the first 10 unique Google accounts can sign up freely.
-- Once 10 accounts exist, new sign-ups are invite-only (email must be in
-- public.allowed_emails). Existing users can always sign in.
--
-- Replaces the original "invite-only from day one" hook. Keeps the
-- allowed_emails table for the invite phase.

-- Raise the invite table cap from 5 to unlimited (no trigger needed).
drop trigger if exists allowed_emails_limit on public.allowed_emails;
drop function if exists public.enforce_allowed_email_limit();

create or replace function public.before_user_created(event jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  user_email text := lower(coalesce(event -> 'user' ->> 'email', ''));
  user_count bigint;
begin
  select count(*) into user_count from auth.users;

  -- First 10 unique accounts: allow freely.
  if user_count < 10 then
    return '{}'::jsonb;
  end if;

  -- After that: invite-only.
  if user_email <> '' and exists (
    select 1 from public.allowed_emails where email = user_email
  ) then
    return '{}'::jsonb;
  end if;

  return jsonb_build_object(
    'error', jsonb_build_object(
      'http_code', 403,
      'message', 'CourseOS is invite-only now. Ask the owner to add your email.'
    )
  );
end;
$$;

revoke all on function public.before_user_created(jsonb) from public, anon, authenticated;
grant execute on function public.before_user_created(jsonb) to supabase_auth_admin;
