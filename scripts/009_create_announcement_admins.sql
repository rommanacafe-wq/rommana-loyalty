-- Who may send announcements. Separate from staff_users, so it gives no other staff access.
create table public.announcement_admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.announcement_admins enable row level security;
revoke all on public.announcement_admins from anon, authenticated;
grant select on public.announcement_admins to authenticated;
create policy "Users can check own announcement access" on public.announcement_admins
  for select to authenticated using (user_id = auth.uid());

-- Then add each person by email:
-- insert into public.announcement_admins (user_id) select id from auth.users where email = '...';
