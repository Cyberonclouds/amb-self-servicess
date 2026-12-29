-- Apply through Lovable Cloud (Project rules: do not edit drizzle/ or supabase/migrations/).
-- Gives CAC Limited Liability, NGO and PLC tokens a 10-day expiry with 8 uses.
-- Other Self Services tokens keep the existing 4-day expiry with 3 uses.
-- Also accepts every CAC type shown on the Self Services page.
-- Premium Users (wallets.premium_user) also get Self Services access; apply
-- docs/lovable-wallet-and-premium.sql first because it adds that column.

create or replace function public.create_work(_service text, _type text, _name text)
returns table (
  token text,
  service text,
  type text,
  name text,
  expires_at timestamp with time zone,
  uses_left integer,
  url text,
  otp_code text,
  username text,
  password text
)
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  _uid uuid := auth.uid();
  _fee integer := coalesce((select price from public.service_prices where key = 'Self Services'), 500);
  _bal integer;
  _blk boolean;
  _pr boolean;
  _pu boolean;
  _staff boolean;
  _tok text;
  _p public.portals;
  _w public.works;
  _days integer := 4;
  _uses integer := 3;
begin
  if _uid is null then raise exception 'Please sign in'; end if;

  _staff := public.has_role(_uid, 'admin') or public.has_role(_uid, 'super_admin');
  if _staff then _fee := 0; end if;

  select * into _p from public.portals where portals.service = _service;
  if _p.service is null then raise exception 'Unknown service'; end if;

  if _service = 'CAC' and coalesce(_type, '') not in (
    'Business Name',
    'Limited Liability',
    'NGO',
    'PLC',
    'Annual Return',
    'Upgration',
    'Upgration From Business to Company',
    'Change of Company Names',
    'Adding/Change of Directors'
  ) then
    raise exception 'Choose a CAC type';
  end if;

  if length(trim(coalesce(_name, ''))) = 0 then raise exception 'Enter a name'; end if;

  select balance, blocked, premium, premium_user into _bal, _blk, _pr, _pu
  from public.wallets
  where user_id = _uid
  for update;

  if not found then raise exception 'Wallet unavailable'; end if;
  if coalesce(_blk, false) then raise exception 'Your account is blocked. Please contact AMB Tech.'; end if;
  if not _staff and not coalesce(_pr, false) and not coalesce(_pu, false) then
    raise exception 'Self Services is for Silver agents and Premium Users. Upgrade to continue.';
  end if;
  if coalesce(_bal, 0) < _fee then
    raise exception 'Insufficient wallet balance. Please fund your wallet.';
  end if;

  if _service = 'CAC' and _type in ('Limited Liability', 'NGO', 'PLC') then
    _days := 10;
    _uses := 8;
  end if;

  update public.wallets set balance = balance - _fee where user_id = _uid;

  _tok := 'AMB-' || upper(substr(md5(gen_random_uuid()::text), 1, 6));

  insert into public.works (user_id, token, service, type, name, expires_at, uses_left)
  values (
    _uid,
    _tok,
    _service,
    case when _service = 'CAC' then _type end,
    trim(_name),
    now() + make_interval(days => _days),
    _uses
  )
  returning * into _w;

  insert into public.transactions (user_id, user_email, service, description, amount)
  values (
    _uid,
    auth.jwt()->>'email',
    _service,
    _service || coalesce(' (' || _w.type || ')', '') || ' — ' || _w.name,
    -_fee
  );

  insert into public.authenticator_sessions (work_id, user_id, expires_at)
  values (_w.id, _uid, least(_w.expires_at, now() + interval '30 minutes'))
  on conflict (work_id) do update set expires_at = excluded.expires_at;

  return query
  select _w.token, _w.service, _w.type, _w.name, _w.expires_at, _w.uses_left,
         _p.url, ''::text, _p.username, _p.password;
end
$function$;

revoke execute on function public.create_work(text, text, text) from public, anon;
grant execute on function public.create_work(text, text, text) to authenticated;

comment on function public.create_work(text, text, text)
  is 'Charges the configured Self Services fee and creates work tokens. CAC Limited Liability, NGO and PLC tokens last 10 days with 8 uses; other tokens last 4 days with 3 uses.';
