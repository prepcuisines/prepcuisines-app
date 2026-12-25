-- Weekly log for the 2027 Goals tab: how much of each weekly task got done, plus a short review per week.
alter table public.goal_tasks add column if not exists target integer;

create table if not exists public.goal_week_logs (
  week_start date not null,
  task_id uuid not null references public.goal_tasks(id) on delete cascade,
  done_count integer not null default 0,
  note text,
  updated_at timestamptz not null default now(),
  primary key (week_start, task_id)
);
alter table public.goal_week_logs enable row level security;

create table if not exists public.goal_week_reviews (
  week_start date primary key,
  wins text,
  improve text,
  updated_at timestamptz not null default now()
);
alter table public.goal_week_reviews enable row level security;

update public.goal_tasks set target = 20 where kind = 'weekly' and title like '20 gym calls%';
update public.goal_tasks set target = 3 where kind = 'weekly' and title like 'Test 3 new ads%';
update public.goal_tasks set target = 5 where kind = 'weekly' and title like '5 creator DMs%';
update public.goal_tasks set target = 10 where kind = 'weekly' and title like 'Film 10 pieces%';
update public.goal_tasks set target = 1 where kind = 'weekly' and target is null;
