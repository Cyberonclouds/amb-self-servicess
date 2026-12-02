ALTER TABLE public.wallets ADD COLUMN premium boolean NOT NULL DEFAULT false;

CREATE TABLE public.app_settings (key text PRIMARY KEY, value text NOT NULL DEFAULT '', updated_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT, INSERT, UPDATE ON public.app_settings TO authenticated;
GRANT ALL ON public.app_settings TO service_role;
ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "signed in read settings" ON public.app_settings FOR SELECT TO authenticated USING (true);
CREATE POLICY "staff manage settings" ON public.app_settings FOR ALL TO authenticated USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin')) WITH CHECK (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'));
INSERT INTO public.app_settings (key, value) VALUES ('whatsapp_group', '');

CREATE TABLE public.suggestions (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL DEFAULT auth.uid(), user_email text DEFAULT (auth.jwt()->>'email'), message text NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT, INSERT ON public.suggestions TO authenticated;
GRANT ALL ON public.suggestions TO service_role;
ALTER TABLE public.suggestions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "send own suggestion" ON public.suggestions FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid() AND length(trim(message)) BETWEEN 1 AND 2000);
CREATE POLICY "read suggestions" ON public.suggestions FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'));

CREATE OR REPLACE FUNCTION public.become_premium() RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
declare _uid uuid := auth.uid(); _bal integer; _blk boolean; _pr boolean;
begin
  if _uid is null then raise exception 'Please sign in'; end if;
  select balance, blocked, premium into _bal, _blk, _pr from public.wallets where user_id = _uid for update;
  if coalesce(_blk,false) then raise exception 'Your account is blocked. Please contact AMB Tech.'; end if;
  if coalesce(_pr,false) then raise exception 'You are already a premium user'; end if;
  if coalesce(_bal,0) < 3000 then raise exception 'Insufficient wallet balance. Please fund your wallet with ₦3,000.'; end if;
  update public.wallets set balance = balance - 3000, premium = true where user_id = _uid;
  insert into public.transactions (user_id, user_email, service, description, amount) values (_uid, auth.jwt()->>'email', 'Premium', 'Premium membership upgrade', -3000);
end $$;
REVOKE ALL ON FUNCTION public.become_premium() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.become_premium() TO authenticated;

CREATE OR REPLACE FUNCTION public.create_work(_service text, _type text, _name text)
 RETURNS TABLE(token text, service text, type text, name text, expires_at timestamp with time zone, uses_left integer, url text, otp_code text, username text, password text)
 LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
declare _uid uuid := auth.uid(); _fee integer := 500; _bal integer; _blk boolean; _pr boolean; _staff boolean; _tok text; _p public.portals; _w public.works;
begin
  if _uid is null then raise exception 'Please sign in'; end if;
  _staff := public.has_role(_uid,'admin') or public.has_role(_uid,'super_admin');
  if _staff then _fee := 0; end if;
  select * into _p from public.portals where portals.service = _service;
  if _p.service is null then raise exception 'Unknown service'; end if;
  if _service = 'CAC' and coalesce(_type, '') not in ('Business Name', 'Limited Liability', 'NGO', 'PLC', 'Annual Return', 'Upgration') then raise exception 'Choose a CAC type'; end if;
  if length(trim(coalesce(_name, ''))) = 0 then raise exception 'Enter a name'; end if;
  select balance, blocked, premium into _bal, _blk, _pr from public.wallets where user_id = _uid for update;
  if coalesce(_blk, false) then raise exception 'Your account is blocked. Please contact AMB Tech.'; end if;
  if not _staff and not coalesce(_pr, false) then raise exception 'Self Services is for premium users. Upgrade for ₦3,000 to continue.'; end if;
  if coalesce(_bal, 0) < _fee then raise exception 'Insufficient wallet balance. Please fund your wallet.'; end if;
  update public.wallets set balance = balance - _fee where user_id = _uid;
  _tok := 'AMB-' || upper(substr(md5(gen_random_uuid()::text), 1, 6));
  insert into public.works (user_id, token, service, type, name, expires_at) values (_uid, _tok, _service, case when _service = 'CAC' then _type end, trim(_name), now() + interval '4 days') returning * into _w;
  insert into public.transactions (user_id, user_email, service, description, amount) values (_uid, auth.jwt()->>'email', _service, _service || coalesce(' (' || _w.type || ')', '') || ' — ' || _w.name, -_fee);
  insert into public.authenticator_sessions (work_id, user_id, expires_at) values (_w.id, _uid, least(_w.expires_at, now() + interval '30 minutes')) on conflict (work_id) do update set expires_at = excluded.expires_at;
  return query select _w.token, _w.service, _w.type, _w.name, _w.expires_at, _w.uses_left, _p.url, ''::text, _p.username, _p.password;
end $function$;