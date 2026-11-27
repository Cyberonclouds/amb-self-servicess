ALTER TABLE public.wallets ADD COLUMN IF NOT EXISTS blocked boolean NOT NULL DEFAULT false;

INSERT INTO public.user_roles (user_id, role)
SELECT user_id, 'super_admin'::app_role FROM (SELECT ur.user_id FROM public.user_roles ur JOIN public.wallets w ON w.user_id = ur.user_id WHERE ur.role = 'admin' ORDER BY w.created_at LIMIT 1) s
WHERE NOT EXISTS (SELECT 1 FROM public.user_roles WHERE role = 'super_admin');

CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
begin
  insert into public.wallets (user_id, email, balance) values (new.id, new.email, 12500);
  insert into public.transactions (user_id, user_email, service, description, amount) values (new.id, new.email, 'Wallet', 'Wallet opening balance', 12500);
  if not exists (select 1 from public.user_roles where role = 'admin') then
    insert into public.user_roles (user_id, role) values (new.id, 'admin');
    insert into public.user_roles (user_id, role) values (new.id, 'super_admin');
  end if;
  insert into public.user_roles (user_id, role) values (new.id, 'user');
  return new;
end $function$;

CREATE OR REPLACE FUNCTION public.set_admin(_user_id uuid, _make boolean)
 RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
begin
  if not public.has_role(auth.uid(), 'super_admin') then raise exception 'Only the super admin can do this'; end if;
  if _user_id = auth.uid() then raise exception 'You cannot change your own admin rights'; end if;
  if _make then
    insert into public.user_roles (user_id, role) select _user_id, 'admin' where not exists (select 1 from public.user_roles where user_id = _user_id and role = 'admin');
  else
    delete from public.user_roles where user_id = _user_id and role = 'admin';
  end if;
end $function$;

CREATE OR REPLACE FUNCTION public.set_blocked(_user_id uuid, _blocked boolean)
 RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
begin
  if not public.has_role(auth.uid(), 'super_admin') then raise exception 'Only the super admin can do this'; end if;
  if _user_id = auth.uid() then raise exception 'You cannot block yourself'; end if;
  update public.wallets set blocked = _blocked where user_id = _user_id;
end $function$;

REVOKE EXECUTE ON FUNCTION public.set_admin(uuid, boolean) FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.set_blocked(uuid, boolean) FROM anon, public;
GRANT EXECUTE ON FUNCTION public.set_admin(uuid, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.set_blocked(uuid, boolean) TO authenticated;

CREATE OR REPLACE FUNCTION public.create_work(_service text, _type text, _name text)
 RETURNS TABLE(token text, service text, type text, name text, expires_at timestamp with time zone, uses_left integer, url text, otp_code text, username text, password text)
 LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
declare _uid uuid := auth.uid(); _fee integer := 500; _bal integer; _blk boolean; _tok text; _p public.portals; _w public.works;
begin
  if _uid is null then raise exception 'Please sign in'; end if;
  if _service not in ('CAC', 'Court Affidavit') then raise exception 'Unknown service'; end if;
  if _service = 'CAC' and coalesce(_type, '') not in ('Business Name', 'Limited Liability', 'NGO', 'PLC') then raise exception 'Choose a CAC type'; end if;
  if length(trim(coalesce(_name, ''))) = 0 then raise exception 'Enter a name'; end if;
  select balance, blocked into _bal, _blk from public.wallets where user_id = _uid for update;
  if coalesce(_blk, false) then raise exception 'Your account is blocked. Please contact AMB Tech.'; end if;
  if coalesce(_bal, 0) < _fee then raise exception 'Insufficient wallet balance. Please fund your wallet.'; end if;
  select * into _p from public.portals where portals.service = _service;
  update public.wallets set balance = balance - _fee where user_id = _uid;
  _tok := 'AMB-' || upper(substr(md5(gen_random_uuid()::text), 1, 6));
  insert into public.works (user_id, token, service, type, name, expires_at) values (_uid, _tok, _service, case when _service = 'CAC' then _type end, trim(_name), now() + interval '4 days') returning * into _w;
  insert into public.transactions (user_id, user_email, service, description, amount) values (_uid, auth.jwt()->>'email', _service, _service || coalesce(' (' || _w.type || ')', '') || ' — ' || _w.name, -_fee);
  return query select _w.token, _w.service, _w.type, _w.name, _w.expires_at, _w.uses_left, _p.url, _p.otp_code, _p.username, _p.password;
end $function$;

CREATE OR REPLACE FUNCTION public.use_token(_token text)
 RETURNS TABLE(token text, service text, type text, name text, expires_at timestamp with time zone, uses_left integer, url text, otp_code text, username text, password text)
 LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
declare _uid uuid := auth.uid(); _w public.works; _p public.portals;
begin
  if _uid is null then raise exception 'Please sign in'; end if;
  if exists (select 1 from public.wallets where user_id = _uid and blocked) then raise exception 'Your account is blocked. Please contact AMB Tech.'; end if;
  select * into _w from public.works where works.token = upper(trim(_token)) and user_id = _uid for update;
  if _w.id is null then raise exception 'Token not found.'; end if;
  if now() > _w.expires_at then raise exception 'This token has expired.'; end if;
  if _w.uses_left <= 0 then raise exception 'This token has no uses left.'; end if;
  update public.works set uses_left = works.uses_left - 1 where id = _w.id returning * into _w;
  insert into public.transactions (user_id, user_email, service, description, amount) values (_uid, auth.jwt()->>'email', _w.service, 'Previous work opened with token ' || _w.token || ' (' || _w.uses_left || ' uses left)', 0);
  select * into _p from public.portals where portals.service = _w.service;
  return query select _w.token, _w.service, _w.type, _w.name, _w.expires_at, _w.uses_left, _p.url, _p.otp_code, _p.username, _p.password;
end $function$;