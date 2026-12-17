alter table public.user_profiles
  add column if not exists phone_number text;

alter table public.user_profiles
  add constraint user_profiles_phone_number_format_check
  check (
    phone_number is null
    or (
      length(btrim(phone_number)) between 7 and 32
      and phone_number ~ '^[+0-9(). -]+$'
    )
  );

comment on column public.user_profiles.phone_number
  is 'Optional contact phone number supplied by the account owner.';

drop policy if exists "Users can update their own profile fields" on public.user_profiles;
create policy "Users can update their own profile fields"
  on public.user_profiles
  for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

revoke update on table public.user_profiles from authenticated;
grant update (display_name, phone_number)
  on table public.user_profiles to authenticated;
