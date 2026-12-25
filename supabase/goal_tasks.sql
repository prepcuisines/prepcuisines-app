-- 2027 Goals checklist (admin Calendar > 2027 Goals).
-- kind 'once' = tick once and it stays done; 'weekly' = counts as done only for the UK week it was ticked in.
create table if not exists public.goal_tasks (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  notes text,
  kind text not null default 'once' check (kind in ('once', 'weekly')),
  due_on date,
  done_at timestamptz,
  sort integer not null default 0,
  created_at timestamptz not null default now()
);
alter table public.goal_tasks enable row level security;

insert into public.goal_tasks (title, notes, kind, due_on, sort) values
  ('Win-back email 1: repeat customers who stopped ordering (about 269)',
   'Ordered 2+ times, nothing in the last 3 weeks. Offer: 40% off their next box, ends 7 Jan. Lead with the new dishes.',
   'once', '2026-12-29', 10),
  ('Win-back email 2: one-time customers (about 243)',
   'Ordered once, never came back. Same 40% off next box, ends 7 Jan. Lead with choice: 25+ dishes, 2 deliveries a week.',
   'once', '2026-12-30', 20),
  ('Win-back last call: everyone from emails 1 and 2 who hasn''t ordered',
   'Short plain-text email from you. 40% ends 7 Jan.',
   'once', '2027-01-05', 30),
  ('20 gym calls or visits, 2 free tasting drops', null, 'weekly', null, 100),
  ('Test 3 new ads; raise budget ~20% on any that held their cost per sale', null, 'weekly', null, 110),
  ('5 creator DMs (sign 1 new creator every 2 weeks)', null, 'weekly', null, 120),
  ('Film 10 pieces of content (Fri/Sat)', null, 'weekly', null, 130),
  ('Win-back push to lapsed repeat customers', null, 'weekly', null, 140),
  ('Monday scoreboard: meals, new customers, cost per sale, calls, creators', null, 'weekly', null, 150);
