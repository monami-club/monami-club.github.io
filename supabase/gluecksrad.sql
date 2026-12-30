-- ===================== GLÜCKSRAD =====================
-- Kostenlos, ohne Einsatz. Der Gewinn wird per Krypto-Zufall auf dem Server bestimmt, das Handy zeigt ihn nur an.
-- Keine Geldgewinne, kein Tabak: § 20b Abs. 2 TabakerzG verbietet das Ausspielen von Tabakerzeugnissen.
create table public.wheel_config (
  id int primary key default 1 check (id = 1),
  enabled boolean not null default true,
  every_days int not null default 7 check (every_days between 1 and 90),
  voucher_days int not null default 14 check (voucher_days between 1 and 365),
  prizes jsonb not null
);
insert into public.wheel_config(id, prizes) values (1, '[
 {"kind":"voucher","title":"Shake","emoji":"🥛","weight":3},
 {"kind":"points","points":10,"emoji":"⭐","weight":30},
 {"kind":"voucher","title":"Softdrink 0,2 l","emoji":"🥤","weight":10},
 {"kind":"voucher","title":"Salzstangen","emoji":"🥨","weight":14},
 {"kind":"voucher","title":"Mon''Ami Abend: 2 Cocktails und eine Snackschale","short":"Mon''Ami Abend","emoji":"🌃","weight":1},
 {"kind":"voucher","title":"Hausgemachte Limo 0,5 l","short":"Limo 0,5 l","emoji":"🍋","weight":4},
 {"kind":"points","points":25,"emoji":"⭐","weight":22},
 {"kind":"voucher","title":"Heißgetränk","emoji":"☕","weight":10},
 {"kind":"voucher","title":"Cocktail nach Wahl","short":"Cocktail","emoji":"🍸","weight":2},
 {"kind":"voucher","title":"Snackschale","emoji":"🍿","weight":4}]');

create table public.wheel_spins (
  id bigint generated always as identity primary key,
  member_id uuid not null references public.members(id) on delete cascade,
  idx int not null,
  prize jsonb not null,
  redemption_id bigint references public.redemptions(id) on delete set null,
  created_at timestamptz not null default now()
);
create index on public.wheel_spins(member_id, id desc);
create index on public.wheel_spins(redemption_id);
create index on public.wheel_spins(created_at desc);

alter table public.wheel_config enable row level security;
alter table public.wheel_spins enable row level security;
revoke all on public.wheel_config, public.wheel_spins from anon, authenticated;

-- nächster freier Dreh: Kalendertage in Gütersloh, nicht 24-Stunden-Blöcke
create or replace function public._wheel_next(p_member uuid) returns timestamptz
language sql stable security definer set search_path = public as $$
  select (((max(s.created_at) at time zone 'Europe/Berlin')::date + (select every_days from public.wheel_config where id = 1))::timestamp at time zone 'Europe/Berlin')
    from public.wheel_spins s where s.member_id = p_member;
$$;

create or replace function public._wheel_state(p_member uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('enabled', c.enabled, 'now', now(), 'every_days', c.every_days, 'voucher_days', c.voucher_days, 'prizes', c.prizes,
    'free', c.enabled and coalesce(public._wheel_next(p_member) <= now(), true),
    'next_at', public._wheel_next(p_member),
    'history', (select coalesce(jsonb_agg(x), '[]') from (select s.prize, s.created_at, r.status, r.expires_at, r.id as redemption_id
                  from public.wheel_spins s left join public.redemptions r on r.id = s.redemption_id
                 where s.member_id = p_member order by s.id desc limit 6) x))
    from public.wheel_config c where c.id = 1;
$$;

create or replace function public.m_wheel(p_token uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare m public.members;
begin
  m := public._member_from(p_token);
  return public._wheel_state(m.id);
end $$;

create or replace function public.m_wheel_spin(p_token uuid) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare m public.members; c public.wheel_config; total int; r bigint; i int := -1; w int; pz jsonb; cd text; rid bigint;
begin
  m := public._member_from(p_token);
  perform 1 from public.members where id = m.id for update;      -- zwei Handys gleichzeitig: nur ein Dreh
  select * into c from public.wheel_config where id = 1;
  if not c.enabled then raise exception 'WHEEL_OFF'; end if;
  if public._wheel_next(m.id) > now() then raise exception 'WHEEL_WAIT'; end if;
  select sum((x ->> 'weight')::int) into total from jsonb_array_elements(c.prizes) x;
  r := ('x' || encode(extensions.gen_random_bytes(6), 'hex'))::bit(48)::bigint % total;
  for w in select (x ->> 'weight')::int from jsonb_array_elements(c.prizes) with ordinality t(x, o) order by o loop
    i := i + 1; exit when r < w; r := r - w;
  end loop;
  pz := c.prizes -> i;
  if pz ->> 'kind' = 'points' then
    -- nur einlösbare Punkte, das Level bleibt unberührt
    update public.members set points = points + (pz ->> 'points')::int where id = m.id;
    insert into public.point_events(member_id, rule_key, title, points) values (m.id, 'wheel', 'Glücksrad', (pz ->> 'points')::int);
  else
    loop cd := public._rand_code(6); exit when not exists (select 1 from public.redemptions where code = cd); end loop;
    insert into public.redemptions(member_id, title, cost, code, expires_at)
    values (m.id, 'Glücksrad: ' || (pz ->> 'title'), 0, cd, now() + make_interval(days => c.voucher_days)) returning id into rid;
  end if;
  insert into public.wheel_spins(member_id, idx, prize, redemption_id) values (m.id, i, pz, rid);
  return jsonb_build_object('idx', i, 'prize', pz, 'redemption_id', rid, 'state', public._wheel_state(m.id));
end $$;

-- ---------- Admin ----------
create or replace function public.a_wheel(p_token uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  perform public._staff_from(p_token, true);
  return (select jsonb_build_object('config', to_jsonb(c) - 'id',
      'spins', (select count(*) from public.wheel_spins), 'spins30', (select count(*) from public.wheel_spins where created_at > now() - interval '30 days'),
      'vouchers', (select count(*) from public.wheel_spins where redemption_id is not null),
      'used', (select count(*) from public.wheel_spins s join public.redemptions r on r.id = s.redemption_id where r.status = 'used'),
      'last', (select coalesce(jsonb_agg(x), '[]') from (select m.name, m.member_code as code, s.prize, s.created_at,
                 case when r.status = 'open' and r.expires_at < now() then 'expired' else r.status end as status
                 from public.wheel_spins s join public.members m on m.id = s.member_id left join public.redemptions r on r.id = s.redemption_id
                order by s.id desc limit 25) x))
    from public.wheel_config c where id = 1);
end $$;

create or replace function public.a_wheel_config(p_token uuid, p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare z jsonb; clean jsonb := '[]'; wt int; pt int; ti text;
begin
  perform public._staff_from(p_token, true);
  if jsonb_typeof(p -> 'prizes') is distinct from 'array' or jsonb_array_length(p -> 'prizes') not between 4 and 12 then raise exception 'WHEEL_CONFIG'; end if;
  for z in select * from jsonb_array_elements(p -> 'prizes') loop
    if coalesce(z ->> 'weight', '') !~ '^[0-9]{1,4}$' or (z ->> 'weight')::int < 1 then raise exception 'WHEEL_CONFIG'; end if; wt := (z ->> 'weight')::int;
    if z ->> 'kind' = 'points' then
      if coalesce(z ->> 'points', '') !~ '^[0-9]{1,4}$' or (z ->> 'points')::int < 1 then raise exception 'WHEEL_CONFIG'; end if; pt := (z ->> 'points')::int;
      clean := clean || jsonb_build_array(jsonb_build_object('kind', 'points', 'points', pt, 'emoji', '⭐', 'weight', wt));
    else
      ti := trim(coalesce(z ->> 'title', ''));
      if length(ti) not between 2 and 60 then raise exception 'WHEEL_CONFIG'; end if;
      if ti ~* '(shisha|tabak|zigar|vape|e-zig|wasserpfeif|nachfüll)' then raise exception 'WHEEL_TOBACCO'; end if;
      if ti ~* '(€|euro|bargeld)' then raise exception 'WHEEL_CASH'; end if;
      clean := clean || jsonb_build_array(jsonb_strip_nulls(jsonb_build_object('kind', 'voucher', 'title', ti, 'short', nullif(left(trim(coalesce(z ->> 'short', '')), 18), ''),
        'emoji', coalesce(nullif(left(z ->> 'emoji', 8), ''), '🎁'), 'weight', wt)));
    end if;
  end loop;
  begin
    update public.wheel_config set enabled = coalesce((p ->> 'enabled')::boolean, enabled), every_days = coalesce((p ->> 'every_days')::int, every_days),
      voucher_days = coalesce((p ->> 'voucher_days')::int, voucher_days), prizes = clean where id = 1;
  exception when check_violation or invalid_text_representation or numeric_value_out_of_range then raise exception 'WHEEL_CONFIG';
  end;
  return public.a_wheel(p_token);
end $$;

revoke execute on function public._wheel_next(uuid), public._wheel_state(uuid), public.m_wheel(uuid), public.m_wheel_spin(uuid), public.a_wheel(uuid), public.a_wheel_config(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.m_wheel(uuid), public.m_wheel_spin(uuid), public.a_wheel(uuid), public.a_wheel_config(uuid, jsonb) to anon, authenticated;

-- ---------- Lotto abschalten (Daten bleiben, offene Gutscheine gelten weiter) ----------
update public.lotto_config set enabled = false, auto_draw = false where id = 1;
revoke execute on function public.lotto_public(), public.m_lotto(uuid), public.m_lotto_tip(uuid, bigint, int[]), public.a_lotto(uuid), public.a_lotto_draw(uuid, bigint),
  public.a_lotto_schedule(uuid, timestamptz), public.a_lotto_config(uuid, jsonb) from public, anon, authenticated;
