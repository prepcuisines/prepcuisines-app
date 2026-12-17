-- Stoke-on-Trent only deliveries. Run BEFORE deploying the code that reads it.
alter table public.menu_windows add column if not exists local_only boolean not null default false;
