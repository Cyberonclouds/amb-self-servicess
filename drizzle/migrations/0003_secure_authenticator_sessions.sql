CREATE TABLE public.authenticator_sessions (
  work_id uuid PRIMARY KEY REFERENCES public.works(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  expires_at timestamptz NOT NULL
);
GRANT ALL ON public.authenticator_sessions TO service_role;
ALTER TABLE public.authenticator_sessions ENABLE ROW LEVEL SECURITY;
CREATE OR REPLACE FUNCTION public.create_work(_service text, _type text, _name text)
 RETURNS TABLE(token text, service text, type text, name text, expires_at timestamp with time zone, uses_left integer, url text, otp_code text, username text, password text)
 LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
declare _uid uuid := auth.uid(); _fee integer := 500; _bal integer; _blk boolean; _tok text; _p public.portals; _w public.works;
begin
  if _uid is null then raise exception 'Please sign in'; end if;
  if _service not in ('CAC', 'Court Affidavit') then raise exception 'Unknown service'; end if;
  if _service = 'CAC' and coalesce(_type, '') not in ('Business Name', 'Limited Liability', 'NGO', 'PLC', 'Annual Return', 'Upgration') then raise exception 'Choose a CAC type'; end if;
  if length(trim(coalesce(_name, ''))) = 0 then raise exception 'Enter a name'; end if;
  select balance, blocked into _bal, _blk from public.wallets where user_id = _uid for update;
  if coalesce(_blk, false) then raise exception 'Your account is blocked. Please contact AMB Tech.'; end if;
  if coalesce(_bal, 0) < _fee then raise exception 'Insufficient wallet balance. Please fund your wallet.'; end if;
  select * into _p from public.portals where portals.service = _service;
  update public.wallets set balance = balance - _fee where user_id = _uid;
  _tok := 'AMB-' || upper(substr(md5(gen_random_uuid()::text), 1, 6));
  insert into public.works (user_id, token, service, type, name, expires_at) values (_uid, _tok, _service, case when _service = 'CAC' then _type end, trim(_name), now() + interval '4 days') returning * into _w;
  insert into public.transactions (user_id, user_email, service, description, amount) values (_uid, auth.jwt()->>'email', _service, _service || coalesce(' (' || _w.type || ')', '') || ' — ' || _w.name, -_fee);
  insert into public.authenticator_sessions (work_id, user_id, expires_at) values (_w.id, _uid, least(_w.expires_at, now() + interval '30 minutes')) on conflict (work_id) do update set expires_at = excluded.expires_at;
  return query select _w.token, _w.service, _w.type, _w.name, _w.expires_at, _w.uses_left, _p.url, ''::text, _p.username, _p.password;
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
  insert into public.authenticator_sessions (work_id, user_id, expires_at) values (_w.id, _uid, least(_w.expires_at, now() + interval '30 minutes')) on conflict (work_id) do update set expires_at = excluded.expires_at;
  return query select _w.token, _w.service, _w.type, _w.name, _w.expires_at, _w.uses_left, _p.url, ''::text, _p.username, _p.password;
end $function$;
CREATE OR REPLACE FUNCTION public.authenticator_secret(_user_id uuid, _token text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _secret text;
BEGIN
  IF EXISTS (SELECT 1 FROM public.wallets WHERE user_id = _user_id AND blocked) THEN
    RAISE EXCEPTION 'Your account is blocked. Please contact AMB Tech.';
  END IF;
  SELECT p.otp_code INTO _secret
  FROM public.works w
  JOIN public.authenticator_sessions s ON s.work_id = w.id AND s.user_id = _user_id
  JOIN public.portals p ON p.service = w.service
  WHERE w.user_id = _user_id AND w.token = upper(trim(_token))
    AND w.expires_at > now() AND s.expires_at > now();
  IF NOT FOUND THEN RAISE EXCEPTION 'Access expired. Open your previous work again with your token.'; END IF;
  RETURN _secret;
END $$;
REVOKE ALL ON FUNCTION public.authenticator_secret(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.authenticator_secret(uuid, text) TO service_role;
COMMENT ON COLUMN public.portals.otp_code IS 'Google Authenticator Base32 secret; never returned to customers. Admin-only.';