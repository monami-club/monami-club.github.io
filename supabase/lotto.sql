-- ===================== MON'AMI LOTTO =====================
-- Kostenlos, 1 Tipp pro Mitglied und Ziehung, kein Punkte- oder Geldeinsatz.
-- Zahlen werden erst im Moment der Ziehung per Krypto-Zufall auf dem Server erzeugt.
create table public.lotto_config (
  id int primary key default 1 check (id = 1),
  enabled boolean not null default true,
  title text not null default 'Mon''Ami Lotto',
  k int not null default 5 check (k between 3 and 7),
  n int not null default 25 check (n between 10 and 49),
  weekday int not null default 5 check (weekday between 1 and 7),   -- 1 = Montag
  draw_time time not null default '22:00',
  auto_draw boolean not null default true,
  jackpot_base int not null default 50 check (jackpot_base between 1 and 10000),
  jackpot_step int not null default 10 check (jackpot_step between 0 and 1000),
  jackpot_max int not null default 150 check (jackpot_max between 1 and 10000),
  voucher_days int not null default 30 check (voucher_days between 1 and 365),
  prizes jsonb not null default '{"2":{"kind":"points","points":10},"3":{"kind":"points","points":50},"4":{"kind":"voucher","title":"Alkoholfreier Cocktail"}}',
  check (n >= k + 5), check (jackpot_max >= jackpot_base)
);
insert into public.lotto_config(id) values (1);   -- Live-Start mit auto_draw = false

create table public.lotto_draws (
  id bigint generated always as identity primary key,
  status text not null default 'open' check (status in ('open','drawn')),
  k int not null, n int not null,
  draw_at timestamptz not null,
  jackpot int not null,
  prizes jsonb not null,
  voucher_days int not null,
  numbers int[],                 -- in Ziehungsreihenfolge
  tips_count int, winners jsonb,
  drawn_at timestamptz,
  staff_id uuid references public.staff(id) on delete set null,
  created_at timestamptz not null default now()
);
create unique index lotto_one_open on public.lotto_draws(status) where status = 'open';

create table public.lotto_tips (
  id bigint generated always as identity primary key,
  draw_id bigint not null references public.lotto_draws(id) on delete cascade,
  member_id uuid not null references public.members(id) on delete cascade,
  numbers int[] not null,
  hits int, prize text,
  redemption_id bigint references public.redemptions(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (draw_id, member_id)
);
create index on public.lotto_tips(member_id, draw_id desc);
create index on public.lotto_tips(redemption_id);
create index on public.lotto_draws(staff_id);

do $$ declare t text; begin
  foreach t in array array['lotto_config','lotto_draws','lotto_tips'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;

-- ---------- intern ----------
create or replace function public._lotto_next(p_weekday int, p_time time) returns timestamptz
language sql stable set search_path = public as $$
  select min(x) from (
    select ((((now() at time zone 'Europe/Berlin')::date + g) + p_time) at time zone 'Europe/Berlin') as x
      from generate_series(0, 8) g
     where extract(isodow from (now() at time zone 'Europe/Berlin')::date + g) = p_weekday) s
   where x > now() + interval '1 minute';
$$;

create or replace function public._lotto_ensure() returns void
language plpgsql security definer set search_path = public as $$
declare c public.lotto_config; prev public.lotto_draws; jp int;
begin
  if exists (select 1 from public.lotto_draws where status = 'open') then return; end if;
  perform pg_advisory_xact_lock(4949);
  if exists (select 1 from public.lotto_draws where status = 'open') then return; end if;
  select * into c from public.lotto_config where id = 1;
  if not c.enabled then return; end if;
  select * into prev from public.lotto_draws where status = 'drawn' order by id desc limit 1;
  jp := c.jackpot_base;
  if prev.id is not null and coalesce((prev.winners ->> prev.k::text)::int, 0) = 0 then
    jp := least(c.jackpot_max, greatest(c.jackpot_base, prev.jackpot + c.jackpot_step));
  end if;
  insert into public.lotto_draws(k, n, draw_at, jackpot, prizes, voucher_days)
  values (c.k, c.n, public._lotto_next(c.weekday, c.draw_time), jp, c.prizes, c.voucher_days);
end $$;

create or replace function public._lotto_run(p_draw bigint, p_staff uuid) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
declare d public.lotto_draws; nums int[]; t record; pz jsonb; label text; jw int; share int; cd text; rid bigint; w jsonb; cnt int;
begin
  select * into d from public.lotto_draws where id = p_draw for update;
  if d.id is null or d.status <> 'open' then return false; end if;

  select array_agg(x) into nums from (
    select x from generate_series(1, d.n) x order by extensions.gen_random_bytes(16) limit d.k) s;

  update public.lotto_tips lt
     set hits = (select count(*) from unnest(lt.numbers) q where q = any(nums))
   where draw_id = d.id;
  select count(*), count(*) filter (where hits = d.k) into cnt, jw from public.lotto_tips where draw_id = d.id;
  share := case when jw > 0 then greatest(1, d.jackpot / jw) else 0 end;

  for t in select * from public.lotto_tips where draw_id = d.id and hits > 0 order by id loop
    label := null; rid := null;
    pz := d.prizes -> t.hits::text;
    if t.hits = d.k then label := 'Jackpot: ' || share || ' € Gutschein';
    elsif pz ->> 'kind' = 'voucher' then label := pz ->> 'title';
    elsif pz ->> 'kind' = 'points' then
      label := (pz ->> 'points') || ' Punkte';
      -- nur einlösbare Punkte, das Level bleibt unberührt
      update public.members set points = points + (pz ->> 'points')::int where id = t.member_id;
      insert into public.point_events(member_id, rule_key, title, points, note)
      values (t.member_id, 'lotto', 'Lotto: ' || t.hits || ' Richtige', (pz ->> 'points')::int, 'Ziehung Nr. ' || d.id);
    end if;
    if label is not null and (t.hits = d.k or pz ->> 'kind' = 'voucher') then
      loop cd := public._rand_code(6); exit when not exists (select 1 from public.redemptions where code = cd); end loop;
      insert into public.redemptions(member_id, title, cost, code, expires_at)
      values (t.member_id, 'Lotto-Gewinn · ' || label, 0, cd, now() + make_interval(days => d.voucher_days)) returning id into rid;
    end if;
    update public.lotto_tips set prize = label, redemption_id = rid where id = t.id;
  end loop;

  select coalesce(jsonb_object_agg(hits::text, c), '{}') into w
    from (select hits, count(*) c from public.lotto_tips where draw_id = d.id and prize is not null group by hits) s;
  update public.lotto_draws set status = 'drawn', numbers = nums, drawn_at = now(), staff_id = p_staff,
         tips_count = cnt, winners = w where id = d.id;
  perform public._lotto_ensure();
  return true;
end $$;

-- fällige Ziehung ausführen (sobald nach dem Termin irgendein Gerät die Seite offen hat)
create or replace function public._lotto_tick() returns void
language plpgsql security definer set search_path = public as $$
declare did bigint;
begin
  perform public._lotto_ensure();
  if (select auto_draw from public.lotto_config where id = 1) then
    select id into did from public.lotto_draws where status = 'open' and draw_at <= now();
    if did is not null then perform public._lotto_run(did, null); end if;
  end if;
end $$;

create or replace function public._lotto_draw_json(d public.lotto_draws) returns jsonb
language sql stable security definer set search_path = public as $$
  select case when d.id is null then null else jsonb_build_object('id', d.id, 'status', d.status, 'k', d.k, 'n', d.n,
    'draw_at', d.draw_at, 'jackpot', d.jackpot, 'prizes', d.prizes, 'numbers', d.numbers, 'drawn_at', d.drawn_at,
    'winners', d.winners, 'voucher_days', d.voucher_days,
    'tips', coalesce(d.tips_count, (select count(*) from public.lotto_tips where draw_id = d.id))) end;
$$;

-- ---------- öffentlich (TV-Ziehung, ohne Namen) ----------
create or replace function public.lotto_public() returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare o public.lotto_draws; l public.lotto_draws; c public.lotto_config;
begin
  perform public._lotto_tick();
  select * into c from public.lotto_config where id = 1;
  select * into o from public.lotto_draws where status = 'open';
  select * into l from public.lotto_draws where status = 'drawn' order by id desc limit 1;
  return jsonb_build_object('enabled', c.enabled, 'title', c.title, 'auto', c.auto_draw, 'now', now(),
    'open', public._lotto_draw_json(o), 'last', public._lotto_draw_json(l));
end $$;

-- ---------- Mitglied ----------
create or replace function public.m_lotto(p_token uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare m public.members; o bigint; l bigint;
begin
  m := public._member_from(p_token);
  perform public._lotto_tick();
  select id into o from public.lotto_draws where status = 'open';
  select id into l from public.lotto_draws where status = 'drawn' order by id desc limit 1;
  return public.lotto_public() || jsonb_build_object(
    'my_tip', (select numbers from public.lotto_tips where draw_id = o and member_id = m.id),
    'my_last', (select jsonb_build_object('numbers', t.numbers, 'hits', t.hits, 'prize', t.prize, 'redemption_id', t.redemption_id)
                  from public.lotto_tips t where t.draw_id = l and t.member_id = m.id),
    'history', (select coalesce(jsonb_agg(x), '[]') from (
        select d.id, d.drawn_at, d.numbers, t.numbers as mine, t.hits, t.prize
          from public.lotto_draws d left join public.lotto_tips t on t.draw_id = d.id and t.member_id = m.id
         where d.status = 'drawn' order by d.id desc limit 10) x));
end $$;

create or replace function public.m_lotto_tip(p_token uuid, p_draw bigint, p_numbers int[]) returns jsonb
language plpgsql security definer set search_path = public as $$
declare m public.members; d public.lotto_draws; nums int[];
begin
  m := public._member_from(p_token);
  if not (select enabled from public.lotto_config where id = 1) then raise exception 'LOTTO_OFF'; end if;
  select * into d from public.lotto_draws where id = p_draw for share;   -- wartet auf eine laufende Ziehung
  if d.id is null or d.status <> 'open' or d.draw_at <= clock_timestamp() then raise exception 'LOTTO_CLOSED'; end if;
  select array_agg(distinct x order by x) into nums from unnest(p_numbers) x where x between 1 and d.n;
  if coalesce(cardinality(nums), 0) <> d.k or cardinality(p_numbers) <> d.k then raise exception 'LOTTO_NUMBERS'; end if;
  insert into public.lotto_tips(draw_id, member_id, numbers) values (d.id, m.id, nums)
  on conflict (draw_id, member_id) do update set numbers = excluded.numbers, updated_at = now();
  return public.m_lotto(p_token);
end $$;

-- ---------- Admin ----------
create or replace function public.a_lotto(p_token uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  perform public._staff_from(p_token, true);
  return public.lotto_public() || jsonb_build_object(
    'config', (select to_jsonb(c) - 'id' from public.lotto_config c where id = 1),
    'members', (select count(*) from public.members),
    'draws', (select coalesce(jsonb_agg(x), '[]') from (
      select d.id, d.drawn_at, d.numbers, d.k, d.jackpot, d.tips_count, d.winners, s.name as staff,
        (select coalesce(jsonb_agg(jsonb_build_object('name', m.name, 'code', m.member_code, 'hits', t.hits, 'prize', t.prize,
            'status', case when r.status = 'open' and r.expires_at < now() then 'expired' else r.status end) order by t.hits desc, m.name), '[]')
           from public.lotto_tips t join public.members m on m.id = t.member_id left join public.redemptions r on r.id = t.redemption_id
          where t.draw_id = d.id and t.prize is not null) as winner_list
        from public.lotto_draws d left join public.staff s on s.id = d.staff_id
       where d.status = 'drawn' order by d.id desc limit 12) x));
end $$;

create or replace function public.a_lotto_draw(p_token uuid, p_draw bigint) returns jsonb
language plpgsql security definer set search_path = public as $$
declare st public.staff;
begin
  st := public._staff_from(p_token, true);
  if not public._lotto_run(p_draw, st.id) then raise exception 'LOTTO_DONE'; end if;
  return public.a_lotto(p_token);
end $$;

create or replace function public.a_lotto_schedule(p_token uuid, p_at timestamptz) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  perform public._staff_from(p_token, true);
  if p_at is null or p_at < now() or p_at > now() + interval '90 days' then raise exception 'LOTTO_CONFIG'; end if;
  update public.lotto_draws set draw_at = p_at where status = 'open';
  return public.a_lotto(p_token);
end $$;

create or replace function public.a_lotto_config(p_token uuid, p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c public.lotto_config; d public.lotto_draws; prev public.lotto_draws; h text; z jsonb; clean jsonb := '{}'; jp int;
begin
  perform public._staff_from(p_token, true);
  select * into d from public.lotto_draws where status = 'open' for update;
  select * into c from public.lotto_config where id = 1 for update;
  c := jsonb_populate_record(c, p - 'id' - 'prizes');
  for h, z in select * from jsonb_each(coalesce(p -> 'prizes', c.prizes)) loop
    if h !~ '^[1-6]$' or h::int >= c.k then continue; end if;
    if z ->> 'kind' = 'points' and (z ->> 'points') ~ '^[0-9]{1,4}$' and (z ->> 'points')::int between 1 and 5000 then
      clean := clean || jsonb_build_object(h, jsonb_build_object('kind', 'points', 'points', (z ->> 'points')::int));
    elsif z ->> 'kind' = 'voucher' and length(trim(coalesce(z ->> 'title', ''))) between 2 and 60 then
      clean := clean || jsonb_build_object(h, jsonb_build_object('kind', 'voucher', 'title', trim(z ->> 'title')));
    elsif coalesce(z ->> 'kind', 'none') <> 'none' then raise exception 'LOTTO_CONFIG';
    end if;
  end loop;
  if length(trim(coalesce(c.title, ''))) not between 2 and 40 then raise exception 'LOTTO_CONFIG'; end if;
  begin
    update public.lotto_config set enabled = c.enabled, title = trim(c.title), k = c.k, n = c.n, weekday = c.weekday, draw_time = c.draw_time,
      auto_draw = c.auto_draw, jackpot_base = c.jackpot_base, jackpot_step = c.jackpot_step, jackpot_max = c.jackpot_max,
      voucher_days = c.voucher_days, prizes = clean where id = 1;
  exception when check_violation or not_null_violation then raise exception 'LOTTO_CONFIG';
  end;
  -- Laufende Ziehung nur anpassen, solange noch niemand getippt hat
  if d.id is not null and not exists (select 1 from public.lotto_tips where draw_id = d.id) then
    select * into prev from public.lotto_draws where status = 'drawn' order by id desc limit 1;
    jp := c.jackpot_base;
    if prev.id is not null and coalesce((prev.winners ->> prev.k::text)::int, 0) = 0 then
      jp := least(c.jackpot_max, greatest(c.jackpot_base, prev.jackpot + c.jackpot_step)); end if;
    update public.lotto_draws set k = c.k, n = c.n, prizes = clean, voucher_days = c.voucher_days, jackpot = jp,
      draw_at = public._lotto_next(c.weekday, c.draw_time) where id = d.id;
  end if;
  return public.a_lotto(p_token);
end $$;

-- Lotto-Gewinne (0 Punkte) sind nicht stornierbar und blockieren keine Prämien
create or replace function public.m_cancel_redemption(p_token uuid, p_id bigint) returns void
language plpgsql security definer set search_path = public as $$
declare m public.members; r public.redemptions;
begin
  m := public._member_from(p_token);
  update public.redemptions set status = 'cancelled' where id = p_id and member_id = m.id and status in ('open','expired') and cost > 0
  returning * into r;
  if r.id is null then raise exception 'NOT_FOUND'; end if;
  update public.members set points = points + r.cost where id = m.id;
  insert into public.point_events(member_id, title, points) values (m.id, 'Storniert: ' || r.title, r.cost);
end $$;

create or replace function public.m_redeem(p_token uuid, p_reward uuid) returns text
language plpgsql security definer set search_path = public as $$
declare m public.members; w public.rewards; cd text;
begin
  m := public._member_from(p_token);
  select * into w from public.rewards where id = p_reward and active;
  if w.id is null then raise exception 'REWARD_INACTIVE'; end if;
  if public._level(m.lifetime_points) < w.min_level then raise exception 'LEVEL_TOO_LOW'; end if;
  if (select count(*) from public.redemptions where member_id = m.id and status = 'open' and expires_at > now() and cost > 0) >= 3 then raise exception 'TOO_MANY_OPEN'; end if;
  update public.members set points = points - w.cost where id = m.id and points >= w.cost;
  if not found then raise exception 'NOT_ENOUGH_POINTS'; end if;
  loop
    cd := public._rand_code(6);
    exit when not exists (select 1 from public.redemptions where code = cd);
  end loop;
  insert into public.redemptions(member_id, reward_id, title, cost, code) values (m.id, w.id, w.title, w.cost, cd);
  insert into public.point_events(member_id, rule_key, title, points) values (m.id, null, 'Eingelöst: ' || w.title, -w.cost);
  return cd;
end $$;

-- ---------- Rechte ----------
revoke execute on function public._lotto_next(int, time), public._lotto_ensure(), public._lotto_run(bigint, uuid), public._lotto_tick(),
  public._lotto_draw_json(public.lotto_draws), public.lotto_public(), public.m_lotto(uuid), public.m_lotto_tip(uuid, bigint, int[]),
  public.a_lotto(uuid), public.a_lotto_draw(uuid, bigint), public.a_lotto_schedule(uuid, timestamptz), public.a_lotto_config(uuid, jsonb)
  from public, anon, authenticated;
grant execute on function public.lotto_public(), public.m_lotto(uuid), public.m_lotto_tip(uuid, bigint, int[]),
  public.a_lotto(uuid), public.a_lotto_draw(uuid, bigint), public.a_lotto_schedule(uuid, timestamptz), public.a_lotto_config(uuid, jsonb)
  to anon, authenticated;
