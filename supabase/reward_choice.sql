-- 1. Track the free dessert separately from free delivery, so a dessert that
--    wasn't ticked (or was left out of an auto-filled box) is kept for later.
alter table public.reward_catchups add column if not exists dessert_used_at timestamptz;

-- Anyone who has already cancelled loses an unused reward.
delete from public.reward_catchups r using public.customer_profiles p
where p.id = r.customer_id and p.subscription_status = 'cancelled';

-- Anyone whose dessert already went out before this change has used it.
update public.reward_catchups r set dessert_used_at = now()
where r.dessert_used_at is null and exists (
  select 1 from public.customer_window_orders o
  where o.customer_id = r.customer_id and o.cancelled is not true
    and o.items @> '[{"reward": "dessert", "catchup": true}]'::jsonb
);

-- Box 4 customers whose dessert was left out of an auto-filled box are owed it.
insert into public.reward_catchups (customer_id, used_at)
select distinct o.customer_id, now() from public.customer_window_orders o
join public.customer_profiles p on p.id = o.customer_id and p.subscription_status = 'active'
where o.cancelled is not true and o.items @> '[{"dessertOwed": true}]'::jsonb
on conflict (customer_id) do nothing;

-- 2. Keep both in step with orders. Can never block an order from saving.
create or replace function public.sync_reward_catchup() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  has_delivery boolean;
  has_dessert boolean;
begin
  if new.customer_id is null or new.items is null then return new; end if;
  has_delivery := new.items @> '[{"reward": "free_delivery", "catchup": true}]'::jsonb;
  has_dessert := new.items @> '[{"reward": "dessert", "catchup": true}]'::jsonb;

  if new.cancelled is true then
    if tg_op = 'UPDATE' and old.cancelled is not true and (has_delivery or has_dessert) then
      update reward_catchups set
        used_at = case when has_delivery then null else used_at end,
        dessert_used_at = case when has_dessert then null else dessert_used_at end
      where customer_id = new.customer_id;
    end if;
    return new;
  end if;

  if new.items @> '[{"dessertOwed": true}]'::jsonb then
    insert into reward_catchups (customer_id, used_at) values (new.customer_id, now())
    on conflict (customer_id) do nothing;
  end if;
  if has_delivery or has_dessert then
    update reward_catchups set
      used_at = case when has_delivery then coalesce(used_at, now()) else used_at end,
      dessert_used_at = case when has_dessert then coalesce(dessert_used_at, now()) else dessert_used_at end
    where customer_id = new.customer_id;
  end if;
  return new;
exception when others then
  raise warning 'sync_reward_catchup: %', sqlerrm;
  return new;
end $$;
revoke execute on function public.sync_reward_catchup() from public, anon, authenticated;

-- 3. Cancelling a subscription removes any unused reward for good, so it can't
--    be stacked on top of a comeback discount.
create or replace function public.drop_reward_on_cancel() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  delete from reward_catchups where customer_id = new.id;
  return new;
exception when others then
  raise warning 'drop_reward_on_cancel: %', sqlerrm;
  return new;
end $$;
revoke execute on function public.drop_reward_on_cancel() from public, anon, authenticated;
drop trigger if exists drop_reward_on_cancel on public.customer_profiles;
create trigger drop_reward_on_cancel
  after update of subscription_status on public.customer_profiles
  for each row when (new.subscription_status = 'cancelled' and old.subscription_status is distinct from 'cancelled')
  execute function public.drop_reward_on_cancel();

-- 4. Log of "Reward unlocked" emails, so nobody gets the same one twice.
create table if not exists public.reward_emails (
  customer_id uuid not null references public.customer_profiles(id) on delete cascade,
  kind text not null check (kind in ('dessert', 'delivery', 'both')),
  sent_at timestamptz not null default now(),
  primary key (customer_id, kind)
);
alter table public.reward_emails enable row level security;
revoke all on public.reward_emails from anon, authenticated;
grant all on public.reward_emails to service_role;
