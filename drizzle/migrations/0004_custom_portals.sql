CREATE OR REPLACE FUNCTION public.list_portal_services()
RETURNS TABLE(service text) LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$ select p.service from public.portals p order by case p.service when 'CAC' then 0 when 'Court Affidavit' then 1 else 2 end, p.service $$;
REVOKE EXECUTE ON FUNCTION public.list_portal_services() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.list_portal_services() TO authenticated;

CREATE OR REPLACE FUNCTION public.create_work(_service text, _type text, _name text)
 RETURNS TABLE(token text, service text, type text, name text, expires_at timestamp with time zone, uses_left integer, url text, otp_code text, username text, password text)
 LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
declare _uid uuid := auth.uid(); _fee integer := 500; _bal integer; _blk boolean; _tok text; _p public.portals; _w public.works;
begin
  if _uid is null then raise exception 'Please sign in'; end if;
  select * into _p from public.portals where portals.service = _service;
  if _p.service is null then raise exception 'Unknown service'; end if;
  if _service = 'CAC' and coalesce(_type, '') not in ('Business Name', 'Limited Liability', 'NGO', 'PLC', 'Annual Return', 'Upgration') then raise exception 'Choose a CAC type'; end if;
  if length(trim(coalesce(_name, ''))) = 0 then raise exception 'Enter a name'; end if;
  select balance, blocked into _bal, _blk from public.wallets where user_id = _uid for update;
  if coalesce(_blk, false) then raise exception 'Your account is blocked. Please contact AMB Tech.'; end if;
  if coalesce(_bal, 0) < _fee then raise exception 'Insufficient wallet balance. Please fund your wallet.'; end if;
  update public.wallets set balance = balance - _fee where user_id = _uid;
  _tok := 'AMB-' || upper(substr(md5(gen_random_uuid()::text), 1, 6));
  insert into public.works (user_id, token, service, type, name, expires_at) values (_uid, _tok, _service, case when _service = 'CAC' then _type end, trim(_name), now() + interval '4 days') returning * into _w;
  insert into public.transactions (user_id, user_email, service, description, amount) values (_uid, auth.jwt()->>'email', _service, _service || coalesce(' (' || _w.type || ')', '') || ' — ' || _w.name, -_fee);
  insert into public.authenticator_sessions (work_id, user_id, expires_at) values (_w.id, _uid, least(_w.expires_at, now() + interval '30 minutes')) on conflict (work_id) do update set expires_at = excluded.expires_at;
  return query select _w.token, _w.service, _w.type, _w.name, _w.expires_at, _w.uses_left, _p.url, ''::text, _p.username, _p.password;
end $function$;