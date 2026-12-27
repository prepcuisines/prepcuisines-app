-- One-off catch-up for loyal subscribers who had already passed box 8 when
-- loyalty rewards launched (21 Dec 2026): free dessert + free delivery on
-- their next box. One row per customer. used_at is empty until it's used.
create table if not exists public.reward_catchups (
  customer_id uuid primary key references public.customer_profiles(id) on delete cascade,
  granted_at timestamptz not null default now(),
  used_at timestamptz
);

-- Customers can see their own row (for the account page and checkout) but can
-- never create or change one.
alter table public.reward_catchups enable row level security;
revoke all on public.reward_catchups from anon, authenticated;
grant select on public.reward_catchups to authenticated;
grant all on public.reward_catchups to service_role;
drop policy if exists "Customers can view their own catch-up" on public.reward_catchups;
create policy "Customers can view their own catch-up" on public.reward_catchups
  for select to authenticated using (auth.uid() = customer_id);

-- Marks the catch-up used when an order carrying it is saved, and hands it
-- back if that order is cancelled. Done here so every way of placing or
-- cancelling an order is covered. It can never block an order from saving.
create or replace function public.sync_reward_catchup() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.customer_id is null or new.items is null
     or not (new.items::jsonb @> '[{"catchup": true}]'::jsonb) then
    return new;
  end if;
  if new.cancelled is true then
    if tg_op = 'UPDATE' and old.cancelled is not true then
      update reward_catchups set used_at = null where customer_id = new.customer_id;
    end if;
  else
    update reward_catchups set used_at = now()
      where customer_id = new.customer_id and used_at is null;
  end if;
  return new;
exception when others then
  raise warning 'sync_reward_catchup: %', sqlerrm;
  return new;
end $$;
revoke execute on function public.sync_reward_catchup() from public, anon, authenticated;

drop trigger if exists sync_reward_catchup on public.customer_window_orders;
create trigger sync_reward_catchup
  after insert or update of items, cancelled on public.customer_window_orders
  for each row execute function public.sync_reward_catchup();

-- Everyone active on 8+ boxes with no reward on any order that went ahead.
insert into public.reward_catchups (customer_id)
select p.id from public.customer_profiles p
where p.subscription_status = 'active'
  and p.orders_completed >= 8
  and not exists (
    select 1 from public.customer_window_orders o
    where o.customer_id = p.id
      and o.cancelled is not true
      and o.items::text like '%"reward"%'
  )
on conflict (customer_id) do nothing;
