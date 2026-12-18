-- Mon'Ami Rewards Club – Datenbank-Schema
-- Alle Tabellen sind per RLS gesperrt. Zugriff NUR über SECURITY-DEFINER-Funktionen (RPC).
create extension if not exists pgcrypto with schema extensions;

-- ===================== TABELLEN =====================
create table public.members (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  contact text not null unique,           -- E-Mail oder Handynummer (normalisiert)
  birthday date not null,
  pw_hash text not null,
  member_code text not null unique,       -- z. B. MA-7K3Q9
  ref_code text not null unique,          -- Empfehlungscode
  referred_by uuid references public.members(id) on delete set null,
  referral_paid boolean not null default false,
  points int not null default 0 check (points >= 0),
  lifetime_points int not null default 0,
  visits int not null default 0,
  failed_logins int not null default 0,
  locked_until timestamptz,
  marketing_ok boolean not null default false,
  created_at timestamptz not null default now(),
  last_seen timestamptz
);

create table public.staff (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  pin_hash text not null,
  role text not null default 'staff' check (role in ('staff','admin')),
  active boolean not null default true,
  failed_logins int not null default 0,
  locked_until timestamptz,
  created_at timestamptz not null default now()
);

create table public.sessions (
  token uuid primary key default gen_random_uuid(),
  member_id uuid references public.members(id) on delete cascade,
  staff_id uuid references public.staff(id) on delete cascade,
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  check ((member_id is null) <> (staff_id is null))
);

create table public.point_rules (
  key text primary key,
  title text not null,
  description text not null default '',
  points int not null check (points > 0),
  emoji text not null default '⭐',
  mode text not null default 'staff' check (mode in ('staff','claim','auto')),  -- staff: nur Mitarbeiter, claim: Gast fragt an, auto: System
  cooldown_hours int not null default 0,
  active boolean not null default true,
  sort int not null default 0
);

create table public.point_events (
  id bigint generated always as identity primary key,
  member_id uuid not null references public.members(id) on delete cascade,
  rule_key text,
  title text not null,
  points int not null,
  staff_id uuid references public.staff(id) on delete set null,
  note text,
  created_at timestamptz not null default now()
);
create index on public.point_events(member_id, created_at desc);
create index on public.point_events(created_at desc);

create table public.claims (
  id bigint generated always as identity primary key,
  member_id uuid not null references public.members(id) on delete cascade,
  rule_key text not null references public.point_rules(key) on delete cascade,
  note text,
  status text not null default 'pending' check (status in ('pending','approved','declined')),
  staff_id uuid references public.staff(id) on delete set null,
  created_at timestamptz not null default now(),
  decided_at timestamptz
);

create table public.rewards (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null default '',
  cost int not null check (cost > 0),
  emoji text not null default '🎁',
  min_level int not null default 0,
  active boolean not null default true,
  sort int not null default 0
);

create table public.redemptions (
  id bigint generated always as identity primary key,
  member_id uuid not null references public.members(id) on delete cascade,
  reward_id uuid references public.rewards(id) on delete set null,
  title text not null,
  cost int not null,
  code text not null unique,
  status text not null default 'open' check (status in ('open','used','cancelled','expired')),
  staff_id uuid references public.staff(id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '24 hours',
  used_at timestamptz
);

create table public.menu_categories (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  emoji text not null default '',
  note text not null default '',
  sort int not null default 0,
  active boolean not null default true
);

create table public.menu_items (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.menu_categories(id) on delete cascade,
  name text not null,
  description text not null default '',
  size text not null default '',
  price text not null default '',
  sort int not null default 0,
  active boolean not null default true
);

create table public.events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null default '',
  emoji text not null default '🎉',
  when_text text not null default '',
  starts_at timestamptz,
  bonus_points int not null default 0,
  active boolean not null default true,
  sort int not null default 0
);

create table public.settings (
  key text primary key,
  value text not null default ''
);

-- RLS: alles zu, keine Policies -> nur über Funktionen erreichbar
do $$ declare t text; begin
  foreach t in array array['members','staff','sessions','point_rules','point_events','claims','rewards','redemptions','menu_categories','menu_items','events','settings'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;

-- ===================== HILFSFUNKTIONEN =====================
create or replace function public._rand_code(n int) returns text language sql volatile as $$
  select string_agg(substr('23456789ABCDEFGHJKLMNPQRSTUVWXYZ', 1 + floor(random()*32)::int, 1), '')
  from generate_series(1, n);
$$;

create or replace function public._norm_contact(c text) returns text language sql immutable as $$
  select case when position('@' in c) > 0 then lower(trim(c))
              else regexp_replace(regexp_replace(trim(c), '[^0-9+]', '', 'g'), '^0', '+49') end;
$$;

create or replace function public._level(lp int) returns int language sql immutable as $$
  select case when lp >= 1500 then 3 when lp >= 750 then 2 when lp >= 250 then 1 else 0 end;
$$;

create or replace function public._member_from(p_token uuid) returns public.members
language plpgsql security definer set search_path = public as $$
declare m public.members;
begin
  select mb.* into m from public.sessions s join public.members mb on mb.id = s.member_id
   where s.token = p_token and s.expires_at > now();
  if m.id is null then raise exception 'SESSION_INVALID'; end if;
  update public.members set last_seen = now() where id = m.id;
  return m;
end $$;

create or replace function public._staff_from(p_token uuid, p_admin boolean default false) returns public.staff
language plpgsql security definer set search_path = public as $$
declare st public.staff;
begin
  select sf.* into st from public.sessions s join public.staff sf on sf.id = s.staff_id
   where s.token = p_token and s.expires_at > now() and sf.active;
  if st.id is null then raise exception 'SESSION_INVALID'; end if;
  if p_admin and st.role <> 'admin' then raise exception 'NO_PERMISSION'; end if;
  return st;
end $$;

-- Punkte buchen (zentral, prüft Cooldown)
create or replace function public._award(p_member uuid, p_rule text, p_staff uuid, p_note text, p_check boolean default true)
returns int language plpgsql security definer set search_path = public as $$
declare r public.point_rules; m public.members; last_ts timestamptz;
begin
  select * into r from public.point_rules where key = p_rule;
  if r.key is null or not r.active then raise exception 'RULE_INACTIVE'; end if;
  select * into m from public.members where id = p_member for update;
  if m.id is null then raise exception 'MEMBER_NOT_FOUND'; end if;

  if p_check and r.cooldown_hours > 0 then
    select max(created_at) into last_ts from public.point_events where member_id = p_member and rule_key = p_rule;
    if last_ts is not null and last_ts > now() - make_interval(hours => r.cooldown_hours) then
      raise exception 'COOLDOWN:%', to_char(last_ts + make_interval(hours => r.cooldown_hours), 'DD.MM. HH24:MI');
    end if;
  end if;

  if p_rule = 'birthday' and p_check then
    -- nur rund um den Geburtstag (±7 Tage) und 1x pro Jahr
    if abs((make_date(extract(year from now())::int, extract(month from m.birthday)::int,
             least(extract(day from m.birthday)::int, 28)) - current_date)) > 7
       and not (extract(month from m.birthday) = 2 and extract(day from m.birthday) = 29) then
      raise exception 'NOT_BIRTHDAY';
    end if;
    if exists (select 1 from public.point_events where member_id = p_member and rule_key = 'birthday'
               and created_at > now() - interval '300 days') then
      raise exception 'COOLDOWN:nächstes Jahr';
    end if;
  end if;

  update public.members set points = points + r.points, lifetime_points = lifetime_points + r.points,
         visits = visits + case when p_rule = 'visit' then 1 else 0 end
   where id = p_member;
  insert into public.point_events(member_id, rule_key, title, points, staff_id, note)
  values (p_member, p_rule, r.title, r.points, p_staff, nullif(trim(coalesce(p_note,'')),''));

  -- Empfehlung: Werber bekommt Punkte beim ersten bestätigten Besuch des Geworbenen
  if p_rule = 'visit' and m.referred_by is not null and not m.referral_paid then
    update public.members set referral_paid = true where id = p_member;
    if exists (select 1 from public.point_rules where key = 'referral' and active) then
      perform public._award(m.referred_by, 'referral', p_staff, 'Freund: ' || m.name, false);
    end if;
  end if;
  return r.points;
end $$;

-- ===================== ÖFFENTLICH =====================
create or replace function public.public_content() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'rules', (select coalesce(jsonb_agg(to_jsonb(r) order by r.sort), '[]') from public.point_rules r where active),
    'rewards', (select coalesce(jsonb_agg(to_jsonb(w) order by w.sort, w.cost), '[]') from public.rewards w where active),
    'menu', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'title', c.title, 'emoji', c.emoji, 'note', c.note,
               'items', (select coalesce(jsonb_agg(to_jsonb(i) order by i.sort), '[]') from public.menu_items i where i.category_id = c.id and i.active))
               order by c.sort), '[]') from public.menu_categories c where c.active),
    'events', (select coalesce(jsonb_agg(to_jsonb(e) order by e.sort, e.starts_at nulls last), '[]') from public.events e
               where active and (starts_at is null or starts_at > now() - interval '12 hours')),
    'settings', (select coalesce(jsonb_object_agg(key, value), '{}') from public.settings)
  );
$$;

-- ===================== MITGLIED =====================
create or replace function public.m_register(p_name text, p_contact text, p_birthday date, p_password text,
  p_ref text default null, p_marketing boolean default false) returns uuid
language plpgsql security definer set search_path = public, extensions as $$
declare c text := public._norm_contact(p_contact); mid uuid; refm uuid; tok uuid;
begin
  if length(trim(coalesce(p_name,''))) < 2 then raise exception 'NAME_INVALID'; end if;
  if c !~ '^(\+[0-9]{8,15}|[^@\s]+@[^@\s]+\.[^@\s]+)$' then raise exception 'CONTACT_INVALID'; end if;
  if p_birthday is null or p_birthday > (current_date - interval '18 years') then raise exception 'UNDER_18'; end if;
  if length(coalesce(p_password,'')) < 6 then raise exception 'PASSWORD_SHORT'; end if;
  if exists (select 1 from public.members where contact = c) then raise exception 'CONTACT_TAKEN'; end if;
  if p_ref is not null and trim(p_ref) <> '' then
    select id into refm from public.members where ref_code = upper(trim(p_ref));
  end if;
  insert into public.members(name, contact, birthday, pw_hash, member_code, ref_code, referred_by, marketing_ok)
  values (trim(p_name), c, p_birthday, crypt(p_password, gen_salt('bf', 8)),
          'MA-' || public._rand_code(5), public._rand_code(6), refm, coalesce(p_marketing,false))
  returning id into mid;
  if exists (select 1 from public.point_rules where key = 'signup' and active) then
    perform public._award(mid, 'signup', null, null, false);
  end if;
  insert into public.sessions(member_id, expires_at) values (mid, now() + interval '180 days') returning token into tok;
  return tok;
end $$;

create or replace function public.m_login(p_contact text, p_password text) returns uuid
language plpgsql security definer set search_path = public, extensions as $$
declare m public.members; tok uuid;
begin
  select * into m from public.members where contact = public._norm_contact(p_contact);
  if m.id is null then perform pg_sleep(0.4); raise exception 'LOGIN_FAILED'; end if;
  if m.locked_until is not null and m.locked_until > now() then raise exception 'LOCKED'; end if;
  if m.pw_hash <> crypt(p_password, m.pw_hash) then
    update public.members set failed_logins = failed_logins + 1,
      locked_until = case when failed_logins + 1 >= 5 then now() + interval '15 minutes' else null end
     where id = m.id;
    raise exception 'LOGIN_FAILED';
  end if;
  update public.members set failed_logins = 0, locked_until = null, last_seen = now() where id = m.id;
  insert into public.sessions(member_id, expires_at) values (m.id, now() + interval '180 days') returning token into tok;
  return tok;
end $$;

create or replace function public.m_logout(p_token uuid) returns void
language sql security definer set search_path = public as $$ delete from public.sessions where token = p_token; $$;

create or replace function public.m_me(p_token uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare m public.members;
begin
  m := public._member_from(p_token);
  update public.redemptions set status = 'expired' where member_id = m.id and status = 'open' and expires_at < now();
  return jsonb_build_object(
    'member', jsonb_build_object('id', m.id, 'name', m.name, 'contact', m.contact, 'birthday', m.birthday,
       'member_code', m.member_code, 'ref_code', m.ref_code, 'points', m.points, 'lifetime_points', m.lifetime_points,
       'visits', m.visits, 'level', public._level(m.lifetime_points), 'created_at', m.created_at, 'marketing_ok', m.marketing_ok),
    'history', (select coalesce(jsonb_agg(x), '[]') from (select title, points, note, created_at from public.point_events
                 where member_id = m.id order by created_at desc limit 40) x),
    'redemptions', (select coalesce(jsonb_agg(x), '[]') from (select id, title, cost, code, status, created_at, expires_at, used_at
                 from public.redemptions where member_id = m.id order by created_at desc limit 20) x),
    'claims', (select coalesce(jsonb_agg(x), '[]') from (select c.id, c.rule_key, r.title, c.status, c.created_at from public.claims c
                 join public.point_rules r on r.key = c.rule_key where member_id = m.id order by c.created_at desc limit 10) x),
    'friends', (select count(*) from public.members where referred_by = m.id)
  );
end $$;

create or replace function public.m_claim(p_token uuid, p_rule text, p_note text default null) returns void
language plpgsql security definer set search_path = public as $$
declare m public.members; r public.point_rules; last_ts timestamptz;
begin
  m := public._member_from(p_token);
  select * into r from public.point_rules where key = p_rule and active and mode = 'claim';
  if r.key is null then raise exception 'RULE_INACTIVE'; end if;
  if exists (select 1 from public.claims where member_id = m.id and rule_key = p_rule and status = 'pending') then
    raise exception 'CLAIM_PENDING'; end if;
  if r.cooldown_hours > 0 then
    select max(created_at) into last_ts from public.point_events where member_id = m.id and rule_key = p_rule;
    if last_ts is not null and last_ts > now() - make_interval(hours => r.cooldown_hours) then
      raise exception 'COOLDOWN:%', to_char(last_ts + make_interval(hours => r.cooldown_hours), 'DD.MM. HH24:MI'); end if;
  end if;
  insert into public.claims(member_id, rule_key, note) values (m.id, p_rule, left(p_note, 200));
end $$;

create or replace function public.m_redeem(p_token uuid, p_reward uuid) returns text
language plpgsql security definer set search_path = public as $$
declare m public.members; w public.rewards; cd text;
begin
  m := public._member_from(p_token);
  select * into w from public.rewards where id = p_reward and active;
  if w.id is null then raise exception 'REWARD_INACTIVE'; end if;
  if public._level(m.lifetime_points) < w.min_level then raise exception 'LEVEL_TOO_LOW'; end if;
  if (select count(*) from public.redemptions where member_id = m.id and status = 'open' and expires_at > now()) >= 3 then raise exception 'TOO_MANY_OPEN'; end if;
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

create or replace function public.m_cancel_redemption(p_token uuid, p_id bigint) returns void
language plpgsql security definer set search_path = public as $$
declare m public.members; r public.redemptions;
begin
  m := public._member_from(p_token);
  update public.redemptions set status = 'cancelled' where id = p_id and member_id = m.id and status in ('open','expired')
  returning * into r;
  if r.id is null then raise exception 'NOT_FOUND'; end if;
  update public.members set points = points + r.cost where id = m.id;
  insert into public.point_events(member_id, title, points) values (m.id, 'Storniert: ' || r.title, r.cost);
end $$;

create or replace function public.m_update(p_token uuid, p_name text, p_marketing boolean) returns void
language plpgsql security definer set search_path = public as $$
declare m public.members;
begin
  m := public._member_from(p_token);
  if length(trim(coalesce(p_name,''))) < 2 then raise exception 'NAME_INVALID'; end if;
  update public.members set name = trim(p_name), marketing_ok = coalesce(p_marketing, marketing_ok) where id = m.id;
end $$;

create or replace function public.m_change_password(p_token uuid, p_old text, p_new text) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare m public.members;
begin
  m := public._member_from(p_token);
  if m.pw_hash <> crypt(p_old, m.pw_hash) then raise exception 'LOGIN_FAILED'; end if;
  if length(coalesce(p_new,'')) < 6 then raise exception 'PASSWORD_SHORT'; end if;
  update public.members set pw_hash = crypt(p_new, gen_salt('bf', 8)) where id = m.id;
  delete from public.sessions where member_id = m.id and token <> p_token;
end $$;

create or replace function public.m_delete_account(p_token uuid, p_password text) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare m public.members;
begin
  m := public._member_from(p_token);
  if m.pw_hash <> crypt(p_password, m.pw_hash) then raise exception 'LOGIN_FAILED'; end if;
  delete from public.members where id = m.id;
end $$;

-- ===================== MITARBEITER / ADMIN =====================
create or replace function public.s_needs_setup() returns boolean
language sql stable security definer set search_path = public as $$ select not exists (select 1 from public.staff); $$;

create or replace function public.s_setup_owner(p_name text, p_pin text) returns uuid
language plpgsql security definer set search_path = public, extensions as $$
declare sid uuid; tok uuid;
begin
  perform pg_advisory_xact_lock(4242);
  if exists (select 1 from public.staff) then raise exception 'ALREADY_SETUP'; end if;
  if length(trim(coalesce(p_name,''))) < 2 then raise exception 'NAME_INVALID'; end if;
  if length(coalesce(p_pin,'')) < 6 then raise exception 'PIN_SHORT'; end if;
  insert into public.staff(name, pin_hash, role) values (trim(p_name), crypt(p_pin, gen_salt('bf', 8)), 'admin') returning id into sid;
  insert into public.sessions(staff_id, expires_at) values (sid, now() + interval '30 days') returning token into tok;
  return tok;
end $$;

create or replace function public.s_login(p_name text, p_pin text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare st public.staff; tok uuid;
begin
  select * into st from public.staff where lower(name) = lower(trim(p_name)) and active;
  if st.id is null then perform pg_sleep(0.4); raise exception 'LOGIN_FAILED'; end if;
  if st.locked_until is not null and st.locked_until > now() then raise exception 'LOCKED'; end if;
  if st.pin_hash <> crypt(p_pin, st.pin_hash) then
    update public.staff set failed_logins = failed_logins + 1,
      locked_until = case when failed_logins + 1 >= 5 then now() + interval '15 minutes' else null end where id = st.id;
    raise exception 'LOGIN_FAILED';
  end if;
  update public.staff set failed_logins = 0, locked_until = null where id = st.id;
  insert into public.sessions(staff_id, expires_at) values (st.id, now() + interval '30 days') returning token into tok;
  return jsonb_build_object('token', tok, 'name', st.name, 'role', st.role);
end $$;

create or replace function public.s_me(p_token uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare st public.staff;
begin
  st := public._staff_from(p_token);
  return jsonb_build_object('name', st.name, 'role', st.role,
    'pending_claims', (select count(*) from public.claims where status = 'pending'));
end $$;

create or replace function public._member_card(mid uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', m.id, 'name', m.name, 'member_code', m.member_code, 'points', m.points,
    'lifetime_points', m.lifetime_points, 'level', public._level(m.lifetime_points), 'visits', m.visits,
    'birthday', m.birthday, 'contact', m.contact, 'created_at', m.created_at, 'last_seen', m.last_seen,
    'history', (select coalesce(jsonb_agg(x), '[]') from (select title, points, note, created_at from public.point_events
                where member_id = m.id order by created_at desc limit 15) x),
    'open_redemptions', (select coalesce(jsonb_agg(x), '[]') from (select id, title, code, cost, expires_at from public.redemptions
                where member_id = m.id and status = 'open' and expires_at > now()) x))
  from public.members m where m.id = mid;
$$;

create or replace function public.s_lookup(p_token uuid, p_code text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c text := upper(trim(p_code)); mid uuid; r public.redemptions;
begin
  perform public._staff_from(p_token);
  c := regexp_replace(c, '^.*[#?=/]', '');               -- QR-Links akzeptieren
  if c like 'MA-%' then
    select id into mid from public.members where member_code = c;
    if mid is null then raise exception 'NOT_FOUND'; end if;
    return jsonb_build_object('type', 'member', 'member', public._member_card(mid));
  end if;
  select * into r from public.redemptions where code = c;
  if r.id is not null then
    if r.status = 'open' and r.expires_at < now() then r.status := 'expired'; end if;
    return jsonb_build_object('type', 'redemption', 'redemption', to_jsonb(r), 'member', public._member_card(r.member_id));
  end if;
  raise exception 'NOT_FOUND';
end $$;

create or replace function public.s_award(p_token uuid, p_member uuid, p_rule text, p_note text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare st public.staff; pts int;
begin
  st := public._staff_from(p_token);
  if not exists (select 1 from public.point_rules where key = p_rule and mode in ('staff','claim')) then raise exception 'RULE_INACTIVE'; end if;
  pts := public._award(p_member, p_rule, st.id, p_note, true);
  return public._member_card(p_member);
end $$;

create or replace function public.s_use_redemption(p_token uuid, p_id bigint) returns jsonb
language plpgsql security definer set search_path = public as $$
declare st public.staff; r public.redemptions;
begin
  st := public._staff_from(p_token);
  update public.redemptions set status = 'used', used_at = now(), staff_id = st.id
   where id = p_id and status = 'open' and expires_at > now() returning * into r;
  if r.id is null then raise exception 'REDEMPTION_INVALID'; end if;
  return to_jsonb(r);
end $$;

create or replace function public.s_claims(p_token uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  perform public._staff_from(p_token);
  return (select coalesce(jsonb_agg(x order by x.created_at), '[]') from (
    select c.id, c.note, c.created_at, r.title, r.points, r.emoji, m.name, m.member_code, m.id as member_id
      from public.claims c join public.point_rules r on r.key = c.rule_key join public.members m on m.id = c.member_id
     where c.status = 'pending') x);
end $$;

create or replace function public.s_decide_claim(p_token uuid, p_id bigint, p_ok boolean) returns void
language plpgsql security definer set search_path = public as $$
declare st public.staff; c public.claims;
begin
  st := public._staff_from(p_token);
  update public.claims set status = case when p_ok then 'approved' else 'declined' end, staff_id = st.id, decided_at = now()
   where id = p_id and status = 'pending' returning * into c;
  if c.id is null then raise exception 'NOT_FOUND'; end if;
  if p_ok then perform public._award(c.member_id, c.rule_key, st.id, c.note, false); end if;
end $$;

create or replace function public.s_logout(p_token uuid) returns void
language sql security definer set search_path = public as $$ delete from public.sessions where token = p_token; $$;

-- ---------- Nur Admin ----------
create or replace function public.a_stats(p_token uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  perform public._staff_from(p_token, true);
  return jsonb_build_object(
    'members', (select count(*) from public.members),
    'members_7d', (select count(*) from public.members where created_at > now() - interval '7 days'),
    'active_30d', (select count(distinct member_id) from public.point_events where created_at > now() - interval '30 days' and rule_key = 'visit'),
    'visits_7d', (select count(*) from public.point_events where rule_key = 'visit' and created_at > now() - interval '7 days'),
    'points_out_30d', (select coalesce(sum(points),0) from public.point_events where points > 0 and created_at > now() - interval '30 days'),
    'redeemed_30d', (select count(*) from public.redemptions where status = 'used' and used_at > now() - interval '30 days'),
    'stories_30d', (select count(*) from public.point_events where rule_key = 'story' and created_at > now() - interval '30 days'),
    'points_open', (select coalesce(sum(points),0) from public.members),
    'marketing_ok', (select count(*) from public.members where marketing_ok),
    'birthdays_week', (select coalesce(jsonb_agg(jsonb_build_object('name', name, 'birthday', birthday, 'member_code', member_code)), '[]')
        from public.members where to_char(birthday, 'MM-DD') between to_char(current_date, 'MM-DD') and to_char(current_date + 7, 'MM-DD')),
    'visits_by_day', (select coalesce(jsonb_agg(jsonb_build_object('d', d::date, 'n', (select count(*) from public.point_events
        where rule_key = 'visit' and created_at::date = d::date)) order by d), '[]')
        from generate_series(current_date - 13, current_date, interval '1 day') d),
    'top_rewards', (select coalesce(jsonb_agg(x), '[]') from (select title, count(*) n from public.redemptions where status = 'used'
        group by title order by n desc limit 5) x),
    'recent', (select coalesce(jsonb_agg(x), '[]') from (select e.title, e.points, e.created_at, m.name, s.name as staff
        from public.point_events e join public.members m on m.id = e.member_id left join public.staff s on s.id = e.staff_id
        order by e.created_at desc limit 25) x)
  );
end $$;

create or replace function public.a_members(p_token uuid, p_q text default '') returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  perform public._staff_from(p_token, true);
  return (select coalesce(jsonb_agg(x), '[]') from (
    select id, name, contact, member_code, points, lifetime_points, public._level(lifetime_points) as level, visits, birthday, created_at, last_seen, marketing_ok
      from public.members
     where coalesce(p_q,'') = '' or name ilike '%'||p_q||'%' or contact ilike '%'||p_q||'%' or member_code ilike '%'||p_q||'%'
     order by created_at desc limit 300) x);
end $$;

create or replace function public.a_member(p_token uuid, p_id uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
begin perform public._staff_from(p_token, true); return public._member_card(p_id); end $$;

create or replace function public.a_adjust(p_token uuid, p_member uuid, p_points int, p_note text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare st public.staff;
begin
  st := public._staff_from(p_token, true);
  if p_points = 0 then raise exception 'ZERO'; end if;
  update public.members set points = points + p_points,
         lifetime_points = lifetime_points + greatest(p_points, 0) where id = p_member and points + p_points >= 0;
  if not found then raise exception 'NOT_ENOUGH_POINTS'; end if;
  insert into public.point_events(member_id, title, points, staff_id, note) values (p_member, 'Korrektur', p_points, st.id, p_note);
  return public._member_card(p_member);
end $$;

create or replace function public.a_delete_member(p_token uuid, p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin perform public._staff_from(p_token, true); delete from public.members where id = p_id; end $$;

create or replace function public.a_content(p_token uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  perform public._staff_from(p_token, true);
  return jsonb_build_object(
    'rules', (select coalesce(jsonb_agg(to_jsonb(x) order by x.sort), '[]') from public.point_rules x),
    'rewards', (select coalesce(jsonb_agg(to_jsonb(x) order by x.sort, x.cost), '[]') from public.rewards x),
    'categories', (select coalesce(jsonb_agg(to_jsonb(x) order by x.sort), '[]') from public.menu_categories x),
    'items', (select coalesce(jsonb_agg(to_jsonb(x) order by x.sort), '[]') from public.menu_items x),
    'events', (select coalesce(jsonb_agg(to_jsonb(x) order by x.sort), '[]') from public.events x),
    'settings', (select coalesce(jsonb_object_agg(key, value), '{}') from public.settings),
    'staff', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'name', name, 'role', role, 'active', active) order by created_at), '[]') from public.staff)
  );
end $$;

create or replace function public.a_save(p_token uuid, p_table text, p_row jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public._staff_from(p_token, true);
  if p_table = 'rewards' then
    insert into public.rewards select * from jsonb_populate_record(null::public.rewards,
      jsonb_build_object('id', gen_random_uuid()) || p_row)
    on conflict (id) do update set title = excluded.title, description = excluded.description, cost = excluded.cost,
      emoji = excluded.emoji, min_level = excluded.min_level, active = excluded.active, sort = excluded.sort;
  elsif p_table = 'point_rules' then
    insert into public.point_rules select * from jsonb_populate_record(null::public.point_rules, p_row)
    on conflict (key) do update set title = excluded.title, description = excluded.description, points = excluded.points,
      emoji = excluded.emoji, mode = excluded.mode, cooldown_hours = excluded.cooldown_hours, active = excluded.active, sort = excluded.sort;
  elsif p_table = 'menu_categories' then
    insert into public.menu_categories select * from jsonb_populate_record(null::public.menu_categories,
      jsonb_build_object('id', gen_random_uuid()) || p_row)
    on conflict (id) do update set title = excluded.title, emoji = excluded.emoji, note = excluded.note, sort = excluded.sort, active = excluded.active;
  elsif p_table = 'menu_items' then
    insert into public.menu_items select * from jsonb_populate_record(null::public.menu_items,
      jsonb_build_object('id', gen_random_uuid()) || p_row)
    on conflict (id) do update set category_id = excluded.category_id, name = excluded.name, description = excluded.description,
      size = excluded.size, price = excluded.price, sort = excluded.sort, active = excluded.active;
  elsif p_table = 'events' then
    insert into public.events select * from jsonb_populate_record(null::public.events,
      jsonb_build_object('id', gen_random_uuid()) || p_row)
    on conflict (id) do update set title = excluded.title, description = excluded.description, emoji = excluded.emoji,
      when_text = excluded.when_text, starts_at = excluded.starts_at, bonus_points = excluded.bonus_points, active = excluded.active, sort = excluded.sort;
  elsif p_table = 'settings' then
    insert into public.settings(key, value) select key, value from jsonb_each_text(p_row)
    on conflict (key) do update set value = excluded.value;
  else raise exception 'TABLE_INVALID'; end if;
end $$;

create or replace function public.a_delete(p_token uuid, p_table text, p_id text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public._staff_from(p_token, true);
  if p_table = 'rewards' then delete from public.rewards where id = p_id::uuid;
  elsif p_table = 'point_rules' then
    if p_id in ('visit','signup','referral','birthday') then raise exception 'SYSTEM_RULE'; end if;
    delete from public.point_rules where key = p_id;
  elsif p_table = 'menu_categories' then delete from public.menu_categories where id = p_id::uuid;
  elsif p_table = 'menu_items' then delete from public.menu_items where id = p_id::uuid;
  elsif p_table = 'events' then delete from public.events where id = p_id::uuid;
  else raise exception 'TABLE_INVALID'; end if;
end $$;

create or replace function public.a_staff_save(p_token uuid, p_id uuid, p_name text, p_pin text, p_role text, p_active boolean) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare me public.staff;
begin
  me := public._staff_from(p_token, true);
  if p_role not in ('staff','admin') then raise exception 'ROLE_INVALID'; end if;
  if p_id is null then
    if length(coalesce(p_pin,'')) < 6 then raise exception 'PIN_SHORT'; end if;
    insert into public.staff(name, pin_hash, role, active) values (trim(p_name), crypt(p_pin, gen_salt('bf', 8)), p_role, coalesce(p_active, true));
  else
    if p_id = me.id and (p_role <> 'admin' or not p_active) then raise exception 'SELF_LOCKOUT'; end if;
    update public.staff set name = trim(p_name), role = p_role, active = coalesce(p_active, active),
      pin_hash = case when coalesce(p_pin,'') <> '' then crypt(p_pin, gen_salt('bf', 8)) else pin_hash end,
      failed_logins = 0, locked_until = null
     where id = p_id;
    if coalesce(p_pin,'') <> '' or not p_active then delete from public.sessions where staff_id = p_id and p_id <> me.id; end if;
  end if;
end $$;

create or replace function public.a_export(p_token uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  perform public._staff_from(p_token, true);
  return (select coalesce(jsonb_agg(x), '[]') from (select name, contact, member_code, points, lifetime_points, visits,
     birthday, marketing_ok, created_at from public.members order by created_at) x);
end $$;

-- ===================== RECHTE =====================
revoke execute on all functions in schema public from public, anon, authenticated;
do $$ declare f text; begin
  foreach f in array array['public_content','m_register','m_login','m_logout','m_me','m_claim','m_redeem','m_cancel_redemption',
    'm_update','m_change_password','m_delete_account','s_needs_setup','s_setup_owner','s_login','s_me','s_lookup','s_award',
    's_use_redemption','s_claims','s_decide_claim','s_logout','a_stats','a_members','a_member','a_adjust','a_delete_member',
    'a_content','a_save','a_delete','a_staff_save','a_export'] loop
    execute format('grant execute on function public.%I to anon, authenticated', f);
  end loop;
end $$;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;

-- ===================== WALLET (Migration wallet_passes) =====================
-- siehe supabase/functions/wallet/index.ts – Spalten wallet_* an members, Tabellen app_secrets & wallet_downloads,
-- Funktionen a_set_secret, a_wallet_status, wallet_enabled
-- Fix 18.12.: a_set_secret UPDATE mit WHERE (Supabase safeupdate)
