-- Savings Tracker: goals, what went into them, and who saves for one together.
create schema if not exists savings;
grant usage on schema savings to anon, authenticated;

-- Money is whole cents.
create table savings.goals (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  target bigint not null check (target between 1 and 10000000000),
  deadline date,
  created_at timestamptz not null default now(),
  -- What an invitation says. None until the goal is shared.
  code text unique,
  plan_cents bigint check (plan_cents between 1 and 10000000000),
  plan_every text check (plan_every in ('week', 'month')),
  plan_next date,
  check (num_nulls(plan_cents, plan_every, plan_next) in (0, 3))
);
create index goals_owner on savings.goals (owner);
create table savings.members (
  goal_id uuid not null references savings.goals on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  name text not null check (char_length(name) between 1 and 30),
  joined_at timestamptz not null default now(),
  primary key (goal_id, user_id)
);
create index members_user on savings.members (user_id);
create table savings.deposits (
  id uuid primary key default gen_random_uuid(),
  goal_id uuid not null references savings.goals on delete cascade,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  -- Less than nothing is money taken out.
  cents bigint not null check (cents <> 0 and abs(cents) <= 10000000000),
  note text not null default '' check (char_length(note) <= 80),
  at timestamptz not null default now(),
  is_auto boolean not null default false
);
create index deposits_goal on savings.deposits (goal_id, at desc);
create index deposits_user on savings.deposits (user_id);
create table savings.greeted (user_id uuid primary key references auth.users on delete cascade);

create function savings.is_owner(p_goal uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from savings.goals where id = p_goal and owner = (select auth.uid()));
$$;
create function savings.is_in(p_goal uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select savings.is_owner(p_goal) or exists (select 1 from savings.members where goal_id = p_goal and user_id = (select auth.uid()));
$$;

-- There is never less than nothing in a goal, whoever takes out what, and however many do at once.
create function savings.not_below_nothing() returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_goal uuid := coalesce(new.goal_id, old.goal_id);
begin
  perform 1 from savings.goals where id = v_goal for update;
  if (select sum(cents) from savings.deposits where goal_id = v_goal) < 0 then raise exception 'below nothing' using errcode = 'P0001'; end if;
  return null;
end $$;
create trigger not_below_nothing after insert or delete on savings.deposits for each row execute function savings.not_below_nothing();

alter table savings.goals enable row level security;
alter table savings.members enable row level security;
alter table savings.deposits enable row level security;
alter table savings.greeted enable row level security;
create policy "see goals" on savings.goals for select to authenticated using (owner = (select auth.uid()) or savings.is_in(id));
create policy "make goals" on savings.goals for insert to authenticated with check (owner = (select auth.uid()));
create policy "change own goals" on savings.goals for update to authenticated using (owner = (select auth.uid())) with check (owner = (select auth.uid()));
create policy "delete own goals" on savings.goals for delete to authenticated using (owner = (select auth.uid()));
create policy "see members" on savings.members for select to authenticated using (savings.is_in(goal_id));
create policy "see deposits" on savings.deposits for select to authenticated using (savings.is_in(goal_id));
create policy "put in" on savings.deposits for insert to authenticated with check (user_id = (select auth.uid()) and savings.is_in(goal_id));
create policy "undo" on savings.deposits for delete to authenticated using (user_id = (select auth.uid()) or savings.is_owner(goal_id));
grant select, delete, insert (name, target, deadline), update (name, target, deadline) on savings.goals to authenticated;
grant select on savings.members to authenticated;
grant select, delete, insert (goal_id, cents, note) on savings.deposits to authenticated;

-- ------------------------------------------------------------------ money that goes in by itself
create function savings.set_plan(p_goal uuid, p_cents bigint, p_every text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not savings.is_owner(p_goal) then raise exception 'not your goal' using errcode = '42501'; end if;
  if p_cents = 0 then update savings.goals set plan_cents = null, plan_every = null, plan_next = null where id = p_goal;
  else update savings.goals set plan_cents = p_cents, plan_every = p_every, plan_next = (current_date + ('1 ' || p_every)::interval)::date where id = p_goal;
  end if;
end $$;
-- What has come due since the last visit, each on its own day. It stops with the goal: the last one is only what is left.
create function savings.catch_up(p_user uuid) returns void language plpgsql security definer set search_path = '' as $$
declare
  v_goal savings.goals;
  v_left bigint;
begin
  for v_goal in select * from savings.goals where owner = p_user and plan_next <= current_date for update loop
    v_left := v_goal.target - coalesce((select sum(cents) from savings.deposits where goal_id = v_goal.id), 0);
    while v_goal.plan_next <= current_date and v_left > 0 loop
      insert into savings.deposits (goal_id, user_id, cents, at, is_auto) values (v_goal.id, p_user, least(v_goal.plan_cents, v_left), v_goal.plan_next + time '09:00', true);
      v_left := v_left - v_goal.plan_cents;
      v_goal.plan_next := (v_goal.plan_next + ('1 ' || v_goal.plan_every)::interval)::date;
    end loop;
    if v_left > 0 then update savings.goals set plan_next = v_goal.plan_next where id = v_goal.id;
    else update savings.goals set plan_cents = null, plan_every = null, plan_next = null where id = v_goal.id;
    end if;
  end loop;
end $$;

-- ------------------------------------------------------------------ together
create function savings.share(p_goal uuid, p_name text) returns text language plpgsql security definer set search_path = '' as $$
declare
  v_code text;
begin
  if not savings.is_owner(p_goal) then raise exception 'not your goal' using errcode = '42501'; end if;
  insert into savings.members (goal_id, user_id, name) values (p_goal, (select auth.uid()), btrim(p_name)) on conflict (goal_id, user_id) do update set name = excluded.name;
  update savings.goals set code = coalesce(code, (select string_agg(substr('abcdefghjkmnpqrstuvwxyz23456789', 1 + get_byte(uuid_send(gen_random_uuid()), 0) % 31, 1), '') from generate_series(1, 10))) where id = p_goal returning code into v_code;
  return v_code;
end $$;
-- What somebody who was sent a link sees before they are in.
create function savings.invitation(p_code text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', g.id, 'name', g.name, 'target', g.target, 'isIn', savings.is_in(g.id),
    'from', (select m.name from savings.members m where m.goal_id = g.id and m.user_id = g.owner),
    'saved', coalesce((select sum(d.cents) from savings.deposits d where d.goal_id = g.id), 0))
  from savings.goals g where g.code = p_code;
$$;
create function savings.join_goal(p_code text, p_name text) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_goal uuid;
begin
  if (select auth.uid()) is null then raise exception 'signed out' using errcode = '42501'; end if;
  select id into v_goal from savings.goals where code = p_code for update;
  if not found then raise exception 'no such goal' using errcode = 'P0001'; end if;
  if (select count(*) from savings.members where goal_id = v_goal) >= 30 then raise exception 'full' using errcode = 'P0001'; end if;
  insert into savings.members (goal_id, user_id, name) values (v_goal, (select auth.uid()), btrim(p_name)) on conflict (goal_id, user_id) do nothing;
  return v_goal;
end $$;
-- What they put in stays: it is in the pot.
create function savings.leave_goal(p_goal uuid) returns void language sql security definer set search_path = '' as $$
  delete from savings.members where goal_id = p_goal and user_id = (select auth.uid()) and not savings.is_owner(p_goal);
$$;

-- ------------------------------------------------------------------ the first visit
-- A guest finds goals somebody has been saving for. Their dates are moved so that the last deposit was days ago.
create function savings.start(p_lang text) returns void language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := (select auth.uid());
  v_shift int := current_date - date '2026-03-05';
  v_ids uuid[];
begin
  if v_user is null then raise exception 'signed out' using errcode = '42501'; end if;
  perform savings.catch_up(v_user);
  insert into savings.greeted (user_id) values (v_user) on conflict do nothing;
  if not found or not (select coalesce(is_anonymous, false) from auth.users where id = v_user) then return; end if;
  -- Somebody who came by an invitation came for that.
  if exists (select 1 from savings.members where user_id = v_user) then return; end if;
  v_ids := array(select gen_random_uuid() from generate_series(1, 8));
  insert into savings.goals (id, owner, name, target, deadline, created_at) select v_ids[n + 1], v_user, case when p_lang = 'ar' then ar else en end, target * 100, deadline + v_shift, created_at + make_interval(days => v_shift) from (values
    (0, 'MacBook Pro M4', 'لابتوب جديد', 2499, date '2026-06-01', timestamptz '2025-11-15 09:00Z'),
    (1, 'Mechanical Keyboard', 'كيبورد ميكانيكي', 350, date '2026-03-15', timestamptz '2025-12-01 09:00Z'),
    (2, 'React Conf Trip', 'رحلة المؤتمر', 1800, date '2026-05-15', timestamptz '2025-10-20 09:00Z'),
    (3, 'Anniversary Trip to Italy', 'رحلة إيطاليا', 4000, date '2026-09-15', timestamptz '2025-09-01 09:00Z'),
    (4, '4K Monitor Upgrade', 'شاشة 4K', 600, date '2026-04-30', timestamptz '2025-12-10 09:00Z'),
    (5, 'Emergency Fund', 'فلوس للطوارئ', 5000, null::date, timestamptz '2025-06-01 09:00Z'),
    (6, 'New Road Bike', 'عجلة جديدة', 1500, date '2026-05-01', timestamptz '2025-11-10 09:00Z'),
    (7, 'Ergonomic Chair', 'كرسي مريح', 1200, date '2026-08-01', timestamptz '2025-08-20 09:00Z')
  ) x(n, en, ar, target, deadline, created_at);
  insert into savings.deposits (goal_id, user_id, cents, note, at) select v_ids[n + 1], v_user, amount * 100, case when p_lang = 'ar' then ar else en end, at + make_interval(days => v_shift) from (values
    (0, 500, 'Starting fund from freelance project', 'من شغل حر', timestamptz '2025-11-15 09:30Z'),
    (0, 200, 'Monthly savings', 'توفير الشهر', timestamptz '2025-12-01 10:00Z'),
    (0, 350, 'Sold old monitor', 'بعت الشاشة القديمة', timestamptz '2025-12-18 14:22Z'),
    (0, 200, 'Monthly savings', 'توفير الشهر', timestamptz '2026-01-01 08:15Z'),
    (0, 200, 'Monthly savings', 'توفير الشهر', timestamptz '2026-02-01 09:00Z'),
    (0, 250, 'Bonus from client work', 'مكافأة من عميل', timestamptz '2026-02-20 11:30Z'),
    (0, 200, 'Monthly savings', 'توفير الشهر', timestamptz '2026-03-01 09:00Z'),
    (1, 75, 'Birthday money', 'فلوس عيد ميلادي', timestamptz '2025-12-10 16:45Z'),
    (1, 50, '', '', timestamptz '2025-12-22 09:00Z'),
    (1, 100, 'Holiday bonus', 'مكافأة العيد', timestamptz '2025-12-28 12:30Z'),
    (1, 75, '', '', timestamptz '2026-01-05 11:20Z'),
    (1, 50, 'Almost there!', 'قرّبت!', timestamptz '2026-02-01 08:00Z'),
    (2, 299, 'Early bird ticket purchased', 'تذكرة الحجز المبكر', timestamptz '2025-10-20 14:30Z'),
    (2, 150, 'Flight fund', 'للطيران', timestamptz '2025-11-01 09:00Z'),
    (2, 150, 'Flight fund', 'للطيران', timestamptz '2025-12-01 09:00Z'),
    (2, 200, 'Hotel savings', 'للفندق', timestamptz '2025-12-15 17:45Z'),
    (2, 150, '', '', timestamptz '2026-01-02 10:00Z'),
    (2, 200, 'Airbnb deposit', 'عربون السكن', timestamptz '2026-02-01 09:30Z'),
    (2, 150, 'Spending money fund', 'مصروف الرحلة', timestamptz '2026-03-01 10:00Z'),
    (3, 400, 'Initial deposit', 'أول مبلغ', timestamptz '2025-09-01 10:30Z'),
    (3, 300, 'Monthly contribution', 'توفير الشهر', timestamptz '2025-10-01 09:00Z'),
    (3, 300, 'Monthly contribution', 'توفير الشهر', timestamptz '2025-11-01 09:00Z'),
    (3, 500, 'Holiday bonus', 'مكافأة العيد', timestamptz '2025-12-20 14:20Z'),
    (3, 300, 'Monthly contribution', 'توفير الشهر', timestamptz '2026-01-01 09:00Z'),
    (3, 300, 'Monthly contribution', 'توفير الشهر', timestamptz '2026-02-01 09:00Z'),
    (3, 300, 'Monthly contribution', 'توفير الشهر', timestamptz '2026-03-01 09:00Z'),
    (4, 100, 'Starting the fund', 'البداية', timestamptz '2025-12-10 08:30Z'),
    (4, 75, '', '', timestamptz '2025-12-24 12:00Z'),
    (4, 100, 'Found a deal, need to save faster', 'لقيت عرض، لازم أسرّع', timestamptz '2026-01-15 14:00Z'),
    (4, 75, '', '', timestamptz '2026-02-01 10:00Z'),
    (4, 100, '', '', timestamptz '2026-03-01 09:00Z'),
    (5, 500, 'Starting fresh', 'بداية جديدة', timestamptz '2025-06-01 12:30Z'),
    (5, 400, '', '', timestamptz '2025-07-01 09:00Z'),
    (5, 400, '', '', timestamptz '2025-08-01 09:00Z'),
    (5, 350, 'Smaller month', 'شهر أقل', timestamptz '2025-09-01 09:00Z'),
    (5, 400, '', '', timestamptz '2025-10-01 09:00Z'),
    (5, 400, '', '', timestamptz '2025-11-01 09:00Z'),
    (5, 400, '', '', timestamptz '2025-12-01 09:00Z'),
    (5, 350, 'Post-holiday tight month', 'شهر على القد', timestamptz '2026-01-01 09:00Z'),
    (5, 400, '', '', timestamptz '2026-02-01 09:00Z'),
    (5, 400, '', '', timestamptz '2026-03-01 09:00Z'),
    (6, 200, 'Sold old bike', 'بعت العجلة القديمة', timestamptz '2025-11-10 15:30Z'),
    (6, 150, '', '', timestamptz '2025-12-01 10:00Z'),
    (6, 150, '', '', timestamptz '2026-01-03 11:00Z'),
    (6, 200, 'Tax refund portion', 'جزء من رد الضريبة', timestamptz '2026-02-10 13:00Z'),
    (6, 150, '', '', timestamptz '2026-03-01 10:00Z')
  ) x(n, amount, en, ar, at);
end $$;
revoke execute on all functions in schema savings from public;
grant execute on function savings.start, savings.set_plan, savings.share, savings.invitation, savings.join_goal, savings.leave_goal, savings.is_owner, savings.is_in to authenticated;
