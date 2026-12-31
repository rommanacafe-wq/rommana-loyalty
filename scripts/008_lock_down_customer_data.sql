-- Customers see only their own profile. Staff see everyone.
create policy "Staff can view all profiles" on public.profiles for select to authenticated
  using (exists (select 1 from public.staff_users s where s.user_id = auth.uid()));
drop policy "Allow all reads" on public.profiles;
drop policy "Allow all reads (temporary)" on public.profiles;
drop policy "Authenticated users can update profiles" on public.profiles;
drop policy "profiles_insert_own" on public.profiles;
drop policy "profiles_delete_own" on public.profiles;
-- People may change only these details, never points, codes or staff status.
revoke insert, update, delete, truncate on public.profiles from anon, authenticated;
grant update (first_name, last_name, phone, birthday) on public.profiles to authenticated;

-- Purchases and points are written only by the server.
drop policy "Authenticated users can read transactions" on public.transactions;
drop policy "Authenticated users can insert transactions" on public.transactions;
drop policy "Users can insert own transactions" on public.transactions;
drop policy "transactions_insert_own" on public.transactions;
revoke insert, update, delete, truncate on public.transactions from anon, authenticated;

-- A customer can redeem only a real reward at its real price, and can't un-use it.
drop policy "Users can create own redemptions" on public.redemptions;
drop policy "Users can insert own redemptions" on public.redemptions;
drop policy "redemptions_insert_own" on public.redemptions;
drop policy "Users can update own redemptions" on public.redemptions;
drop policy "redemptions_update_own" on public.redemptions;
create policy "Customers can redeem real rewards" on public.redemptions for insert to authenticated
  with check (
    user_id = auth.uid() and status = 'pending' and redeemed_at is null and used_at is null
    and points_spent > 0
    and exists (
      select 1 from public.rewards r
      where r.id = redemptions.reward_id and r.is_active
        and r.points_required = redemptions.points_spent
        and r.title = redemptions.reward_name
        and coalesce(r.description, '') = coalesce(redemptions.reward_description, '')
    )
  );
revoke delete, truncate on public.redemptions from anon, authenticated;

-- The only reward a customer can claim directly is the birthday drink, on the day, once a year.
drop policy "Users can insert own rewards" on public.user_rewards;
drop policy "Users can update own rewards" on public.user_rewards;
create unique index user_rewards_one_birthday_drink_a_year
  on public.user_rewards (user_id, reward_year) where reward_type = 'birthday_drink';
create policy "Customers can claim their birthday drink" on public.user_rewards for insert to authenticated
  with check (
    user_id = auth.uid() and reward_type = 'birthday_drink' and redeemed_at is null
    and title = 'Free Birthday Drink'
    and description = 'Enjoy a free drink on us for your birthday.'
    and reward_year = extract(year from now() at time zone 'America/Toronto')::int
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid()
        and to_char(p.birthday, 'MM-DD') = to_char(now() at time zone 'America/Toronto', 'MM-DD')
    )
  );
revoke delete, truncate on public.user_rewards from anon, authenticated;

-- The anniversary giveaway is over.
drop policy "Anyone can update anniversary inventory" on public.giveaway_inventory;
drop policy "Users can insert own giveaway claim" on public.giveaway_claims;
drop policy "Users can update own giveaway claim" on public.giveaway_claims;
revoke insert, update, delete, truncate on public.giveaway_inventory, public.giveaway_claims from anon, authenticated;
revoke insert, update, delete, truncate on public.staff_users, public.rewards from anon, authenticated;

-- Stop sending new members' details to Make. A copy is kept out of the public API.
create schema if not exists private;
create table private.removed_triggers (name text, definition text, removed_at timestamptz default now());
insert into private.removed_triggers (name, definition)
  select tgname, pg_get_triggerdef(oid) from pg_trigger
  where tgrelid = 'public.profiles'::regclass and tgname = 'Rommana Rewards';
drop trigger "Rommana Rewards" on public.profiles;
