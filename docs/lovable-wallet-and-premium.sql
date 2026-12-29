-- Apply through Lovable Cloud (Project rules: do not edit drizzle/ or supabase/migrations/).
-- Adds:
--   1) Wallet deposit requests with staff approval (no browser balance changes).
--   2) Premium User membership: 5,000 from Silver Agent or 7,000 from an Individual Account.
--      Premium Users get all Self Services and the Premium-only E-pin Print page.

-- 1) Premium User flag (wallets.premium remains the legacy Silver Agent flag).
alter table public.wallets
  add column if not exists premium_user boolean not null default false;

comment on column public.wallets.premium IS 'Silver Agent eligibility. Kept for existing paid members and Self Services.';
comment on column public.wallets.premium_user IS 'Premium User eligibility: unlocks all Self Services and E-pin Print. Apply this SQL before docs/lovable-self-services-tokens.sql.';

-- 2) Wallet deposit requests, reviewed by admin or super_admin.
create table if not exists public.wallet_deposits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  user_email text,
  amount integer not null check (amount between 100 and 5000000),
  reference text not null,
  note text,
  status text not null default 'Pending' check (status in ('Pending', 'Approved', 'Rejected')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid
);

create index if not exists wallet_deposits_user_created_idx
  on public.wallet_deposits (user_id, created_at desc);

create unique index if not exists wallet_deposits_active_reference_idx
  on public.wallet_deposits (user_id, lower(reference))
  where status in ('Pending', 'Approved');

grant select on public.wallet_deposits to authenticated;
grant all on public.wallet_deposits to service_role;

alter table public.wallet_deposits enable row level security;

drop policy if exists "read own wallet deposits" on public.wallet_deposits;
create policy "read own wallet deposits" on public.wallet_deposits
for select to authenticated
using (
  user_id = auth.uid()
  or public.has_role(auth.uid(), 'admin')
  or public.has_role(auth.uid(), 'super_admin')
);

-- 3) Customers submit a deposit request. Wallet is not credited until staff approval.
create or replace function public.request_wallet_deposit(
  _amount integer,
  _reference text,
  _note text default ''
)
returns uuid
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  _uid uuid := auth.uid();
  _ref text := trim(coalesce(_reference, ''));
  _txt text := trim(coalesce(_note, ''));
  _id uuid;
begin
  if _uid is null then raise exception 'Please sign in'; end if;
  if exists (select 1 from public.wallets where user_id = _uid and blocked) then
    raise exception 'Your account is blocked. Please contact AMB Tech.';
  end if;
  if _amount is null or _amount < 100 or _amount > 5000000 then
    raise exception 'Enter a deposit amount between ₦100 and ₦5,000,000';
  end if;
  if length(_ref) < 3 or length(_ref) > 120 then
    raise exception 'Enter a valid payment reference';
  end if;
  if length(_txt) > 500 then
    raise exception 'Deposit note must be 500 characters or fewer';
  end if;
  if exists (
    select 1 from public.wallet_deposits
    where user_id = _uid
      and lower(reference) = lower(_ref)
      and status in ('Pending', 'Approved')
  ) then
    raise exception 'A deposit request with this reference already exists';
  end if;

  insert into public.wallet_deposits (user_id, user_email, amount, reference, note)
  values (_uid, auth.jwt()->>'email', _amount, _ref, nullif(_txt, ''))
  returning id into _id;

  return _id;
end;
$$;

-- 4) Staff approve or reject a deposit. Approval credits the wallet in the database only.
create or replace function public.review_wallet_deposit(
  _id uuid,
  _approve boolean
)
returns text
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  _uid uuid := auth.uid();
  _d public.wallet_deposits;
  _bal integer;
  _blk boolean;
  _new_status text;
begin
  if _uid is null then raise exception 'Please sign in'; end if;
  if not (public.has_role(_uid, 'admin') or public.has_role(_uid, 'super_admin')) then
    raise exception 'Only AMB staff can review wallet deposits';
  end if;

  select * into _d from public.wallet_deposits where id = _id for update;
  if _d.id is null then raise exception 'Deposit request not found'; end if;
  if _d.status <> 'Pending' then
    raise exception 'This deposit request has already been reviewed';
  end if;

  _new_status := case when _approve then 'Approved' else 'Rejected' end;

  if _approve then
    select balance, blocked into _bal, _blk
    from public.wallets
    where user_id = _d.user_id
    for update;
    if not found then raise exception 'Wallet unavailable'; end if;
    if coalesce(_blk, false) then raise exception 'This customer is blocked'; end if;

    update public.wallets
    set balance = balance + _d.amount
    where user_id = _d.user_id;

    insert into public.transactions (user_id, user_email, service, description, amount)
    values (
      _d.user_id,
      _d.user_email,
      'Wallet',
      'Wallet deposit approved — ref ' || _d.reference,
      _d.amount
    );
  end if;

  update public.wallet_deposits
  set status = _new_status,
      reviewed_at = now(),
      reviewed_by = _uid
  where id = _id;

  return _new_status;
end;
$$;

-- 5) Silver Agent membership: deducts from the wallet and grants Self Services access.
create or replace function public.become_premium()
returns void
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  _uid uuid := auth.uid();
  _bal integer;
  _blk boolean;
  _pr boolean;
  _fee integer := coalesce(
    (select price from public.service_prices where key = 'Silver membership'),
    3000
  );
begin
  if _uid is null then raise exception 'Please sign in'; end if;

  select balance, blocked, premium into _bal, _blk, _pr
  from public.wallets
  where user_id = _uid
  for update;

  if not found then raise exception 'Wallet unavailable'; end if;
  if coalesce(_blk, false) then
    raise exception 'Your account is blocked. Please contact AMB Tech.';
  end if;
  if coalesce(_pr, false) then raise exception 'You are already a Silver agent'; end if;
  if coalesce(_bal, 0) < _fee then
    raise exception 'Insufficient wallet balance. Please fund your wallet.';
  end if;

  update public.wallets
  set balance = balance - _fee,
      premium = true
  where user_id = _uid;

  insert into public.transactions (user_id, user_email, service, description, amount)
  values (
    _uid,
    auth.jwt()->>'email',
    'Silver',
    'Silver agent membership upgrade',
    -_fee
  );
end;
$$;

-- 6) Premium User membership: 5,000 from Silver Agent, 7,000 from Individual Account.
create or replace function public.become_premium_user()
returns void
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  _uid uuid := auth.uid();
  _bal integer;
  _blk boolean;
  _pr boolean;
  _pu boolean;
  _silver boolean;
  _fee integer;
begin
  if _uid is null then raise exception 'Please sign in'; end if;

  select balance, blocked, premium, premium_user
  into _bal, _blk, _pr, _pu
  from public.wallets
  where user_id = _uid
  for update;

  if not found then raise exception 'Wallet unavailable'; end if;
  if coalesce(_blk, false) then
    raise exception 'Your account is blocked. Please contact AMB Tech.';
  end if;
  if coalesce(_pu, false) then raise exception 'You are already a Premium User'; end if;

  _silver := coalesce(_pr, false);
  if _silver then
    _fee := coalesce(
      (select price from public.service_prices where key = 'Premium upgrade'),
      5000
    );
  else
    _fee := coalesce(
      (select price from public.service_prices where key = 'Premium switch'),
      7000
    );
  end if;

  if coalesce(_bal, 0) < _fee then
    raise exception 'Insufficient wallet balance. Please fund your wallet.';
  end if;

  update public.wallets
  set balance = balance - _fee,
      premium = true,
      premium_user = true
  where user_id = _uid;

  insert into public.transactions (user_id, user_email, service, description, amount)
  values (
    _uid,
    auth.jwt()->>'email',
    'Premium',
    case
      when _silver then 'Premium upgrade from Silver Agent'
      else 'Individual account switched to Premium User'
    end,
    -_fee
  );
end;
$$;

revoke all on function public.request_wallet_deposit(integer, text, text) from public, anon;
grant execute on function public.request_wallet_deposit(integer, text, text) to authenticated;

revoke all on function public.review_wallet_deposit(uuid, boolean) from public, anon;
grant execute on function public.review_wallet_deposit(uuid, boolean) to authenticated;

revoke all on function public.become_premium() from public, anon;
grant execute on function public.become_premium() to authenticated;

revoke all on function public.become_premium_user() from public, anon;
grant execute on function public.become_premium_user() to authenticated;

comment on function public.request_wallet_deposit(integer, text, text)
  is 'Creates a pending wallet deposit request for staff confirmation. Does not credit the wallet.';
comment on function public.review_wallet_deposit(uuid, boolean)
  is 'Admin/super_admin approval or rejection of a wallet deposit request. Approval credits the wallet.';
comment on function public.become_premium()
  is 'Deducts the Silver membership fee from the wallet and grants Silver Agent access to Self Services.';
comment on function public.become_premium_user()
  is 'Charges 5,000 for Silver Agent upgrade or 7,000 for Individual Account switch, then marks Premium User.';
