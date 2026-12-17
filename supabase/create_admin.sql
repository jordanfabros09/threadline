-- FIRST: In Supabase Authentication > Users, manually create an email/password
-- user (confirm the email if creating a test staff account).
-- Replace the email/name below with that exact user, then run this script.
-- This script never creates a password or public signup privilege.
do $$
declare
  target_email text := 'YOUR_ADMIN_EMAIL@example.com';
  target_name text := 'System Administrator';
  target_id uuid;
begin
  select id into target_id from auth.users where lower(email)=lower(target_email);
  if target_id is null then
    raise exception 'Auth account not found. Create the user in Authentication first and replace the email.';
  end if;
  insert into public.profiles(id,email,full_name,role,is_active)
  values(target_id,lower(target_email),target_name,'Administrator',true)
  on conflict(id) do update set full_name=excluded.full_name,email=excluded.email,role='Administrator',is_active=true;
end $$;
