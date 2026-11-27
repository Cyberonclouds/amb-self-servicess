create type public.app_role as enum ('admin', 'user');
create table public.user_roles (id uuid primary key default gen_random_uuid(), user_id uuid references auth.users(id) on delete cascade not null, role app_role not null, unique (user_id, role));
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;
create or replace function public.has_role(_user_id uuid, _role app_role) returns boolean language sql stable security definer set search_path = public as $$ select exists (select 1 from public.user_roles where user_id = _user_id and role = _role) $$;
create policy "own roles" on public.user_roles for select to authenticated using (user_id = auth.uid() or public.has_role(auth.uid(), 'admin'));

create table public.wallets (user_id uuid primary key, email text, balance integer not null default 0, created_at timestamptz not null default now());
grant select on public.wallets to authenticated;
grant all on public.wallets to service_role;
alter table public.wallets enable row level security;
create policy "own wallet" on public.wallets for select to authenticated using (user_id = auth.uid() or public.has_role(auth.uid(), 'admin'));

create table public.portals (service text primary key, url text not null default '', otp_code text not null default '', username text not null default '', password text not null default '', updated_at timestamptz not null default now());
grant select, insert, update, delete on public.portals to authenticated;
grant all on public.portals to service_role;
alter table public.portals enable row level security;
create policy "admins manage portals" on public.portals for all to authenticated using (public.has_role(auth.uid(), 'admin')) with check (public.has_role(auth.uid(), 'admin'));
insert into public.portals (service, url) values ('CAC', 'https://search.cac.gov.ng'), ('Court Affidavit', 'https://www.ecourt.gov.ng');

create table public.works (id uuid primary key default gen_random_uuid(), user_id uuid not null, token text not null unique, service text not null, type text, name text not null, created_at timestamptz not null default now(), expires_at timestamptz not null, uses_left integer not null default 3);
grant select on public.works to authenticated;
grant all on public.works to service_role;
alter table public.works enable row level security;
create policy "own works" on public.works for select to authenticated using (user_id = auth.uid() or public.has_role(auth.uid(), 'admin'));

create table public.transactions (id uuid primary key default gen_random_uuid(), user_id uuid not null, user_email text, service text not null, description text not null, amount integer not null default 0, created_at timestamptz not null default now());
grant select on public.transactions to authenticated;
grant all on public.transactions to service_role;
alter table public.transactions enable row level security;
create policy "own transactions" on public.transactions for select to authenticated using (user_id = auth.uid() or public.has_role(auth.uid(), 'admin'));

create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.wallets (user_id, email, balance) values (new.id, new.email, 12500);
  insert into public.transactions (user_id, user_email, service, description, amount) values (new.id, new.email, 'Wallet', 'Wallet opening balance', 12500);
  if not exists (select 1 from public.user_roles where role = 'admin') then
    insert into public.user_roles (user_id, role) values (new.id, 'admin');
  end if;
  insert into public.user_roles (user_id, role) values (new.id, 'user');
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

create or replace function public.create_work(_service text, _type text, _name text)
returns table (token text, service text, type text, name text, expires_at timestamptz, uses_left integer, url text, otp_code text, username text, password text)
language plpgsql security definer set search_path = public as $$
declare _uid uuid := auth.uid(); _fee integer := 500; _bal integer; _tok text; _p public.portals; _w public.works;
begin
  if _uid is null then raise exception 'Please sign in'; end if;
  if _service not in ('CAC', 'Court Affidavit') then raise exception 'Unknown service'; end if;
  if _service = 'CAC' and coalesce(_type, '') not in ('Business Name', 'Limited Liability', 'NGO', 'PLC') then raise exception 'Choose a CAC type'; end if;
  if length(trim(coalesce(_name, ''))) = 0 then raise exception 'Enter a name'; end if;
  select balance into _bal from public.wallets where user_id = _uid for update;
  if coalesce(_bal, 0) < _fee then raise exception 'Insufficient wallet balance. Please fund your wallet.'; end if;
  select * into _p from public.portals where portals.service = _service;
  update public.wallets set balance = balance - _fee where user_id = _uid;
  _tok := 'AMB-' || upper(substr(md5(gen_random_uuid()::text), 1, 6));
  insert into public.works (user_id, token, service, type, name, expires_at) values (_uid, _tok, _service, case when _service = 'CAC' then _type end, trim(_name), now() + interval '4 days') returning * into _w;
  insert into public.transactions (user_id, user_email, service, description, amount) values (_uid, auth.jwt()->>'email', _service, _service || coalesce(' (' || _w.type || ')', '') || ' — ' || _w.name, -_fee);
  return query select _w.token, _w.service, _w.type, _w.name, _w.expires_at, _w.uses_left, _p.url, _p.otp_code, _p.username, _p.password;
end $$;

create or replace function public.use_token(_token text)
returns table (token text, service text, type text, name text, expires_at timestamptz, uses_left integer, url text, otp_code text, username text, password text)
language plpgsql security definer set search_path = public as $$
declare _uid uuid := auth.uid(); _w public.works; _p public.portals;
begin
  if _uid is null then raise exception 'Please sign in'; end if;
  select * into _w from public.works where works.token = upper(trim(_token)) and user_id = _uid for update;
  if _w.id is null then raise exception 'Token not found.'; end if;
  if now() > _w.expires_at then raise exception 'This token has expired.'; end if;
  if _w.uses_left <= 0 then raise exception 'This token has no uses left.'; end if;
  update public.works set uses_left = works.uses_left - 1 where id = _w.id returning * into _w;
  insert into public.transactions (user_id, user_email, service, description, amount) values (_uid, auth.jwt()->>'email', _w.service, 'Previous work opened with token ' || _w.token || ' (' || _w.uses_left || ' uses left)', 0);
  select * into _p from public.portals where portals.service = _w.service;
  return query select _w.token, _w.service, _w.type, _w.name, _w.expires_at, _w.uses_left, _p.url, _p.otp_code, _p.username, _p.password;
end $$;

revoke execute on function public.create_work(text, text, text) from public, anon;
revoke execute on function public.use_token(text) from public, anon;
grant execute on function public.create_work(text, text, text) to authenticated;
grant execute on function public.use_token(text) to authenticated;