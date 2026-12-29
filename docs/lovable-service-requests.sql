-- Apply through Lovable Cloud (Project rules: do not edit drizzle/ or supabase/migrations/).
-- Enables paid service-request intake for CAC, NIN Modification, Tax/JTB,
-- Newspaper Services, Result Checker and JAMB Services.

-- 1) Private storage bucket for customer documents.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('request-files', 'request-files', false, 5242880, array['image/jpeg', 'image/png', 'application/pdf'])
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "upload own request files" on storage.objects;
create policy "upload own request files" on storage.objects
for insert to authenticated
with check (bucket_id = 'request-files' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "read request files" on storage.objects;
create policy "read request files" on storage.objects
for select to authenticated
using (
  bucket_id = 'request-files'
  and (
    (storage.foldername(name))[1] = auth.uid()::text
    or public.has_role(auth.uid(), 'admin')
    or public.has_role(auth.uid(), 'super_admin')
  )
);

drop policy if exists "delete own request files" on storage.objects;
create policy "delete own request files" on storage.objects
for delete to authenticated
using (bucket_id = 'request-files' and (storage.foldername(name))[1] = auth.uid()::text);

-- 2) Prevent duplicate charges when the browser retries the same request.
create unique index if not exists service_requests_user_request_key_idx
on public.service_requests (user_id, (details->>'request_key'))
where details ? 'request_key';

-- 3) Charge the configured fee and record the application for AMB staff.
create or replace function public.submit_service_request(_service text, _details jsonb)
returns uuid
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  _uid uuid := auth.uid();
  _fee integer;
  _bal integer;
  _blk boolean;
  _id uuid;
  _request_key text;
  _values jsonb;
  _mod text;
begin
  if _uid is null then raise exception 'Please sign in'; end if;
  if _details is null or jsonb_typeof(_details) <> 'object' or length(_details::text) > 20000 then
    raise exception 'Invalid form details';
  end if;
  if jsonb_typeof(coalesce(_details->'values', '{}'::jsonb)) <> 'object'
     or jsonb_typeof(coalesce(_details->'proprietors', '[]'::jsonb)) <> 'array' then
    raise exception 'Invalid form details';
  end if;

  -- Customers may only attach documents uploaded in their own storage folder.
  if exists (
    select 1
    from jsonb_each(coalesce(_details->'values', '{}'::jsonb)) as e(k, v)
    where jsonb_typeof(e.v) = 'string'
      and (e.v #>> '{}') ~ '^[0-9a-fA-F-]{36}/'
      and left(e.v #>> '{}', length(_uid::text) + 1) <> (_uid::text || '/')
  ) or exists (
    select 1
    from jsonb_array_elements(coalesce(_details->'proprietors', '[]'::jsonb)) as p(elem),
         jsonb_each(case when jsonb_typeof(p.elem) = 'object' then p.elem else '{}'::jsonb end) as f(k, v)
    where jsonb_typeof(f.v) = 'string'
      and (f.v #>> '{}') ~ '^[0-9a-fA-F-]{36}/'
      and left(f.v #>> '{}', length(_uid::text) + 1) <> (_uid::text || '/')
  ) then
    raise exception 'Document ownership could not be verified';
  end if;

  _request_key := nullif(_details->>'request_key', '');
  if _request_key is not null then
    select id into _id
    from public.service_requests
    where user_id = _uid and details->>'request_key' = _request_key
    limit 1;
    if _id is not null then return _id; end if;
  end if;

  _values := coalesce(_details->'values', '{}'::jsonb);

  if _service = 'NIN Modification' then
    _mod := _values->>'modification_type';
    if _mod is null or _mod not in ('Change of Name', 'Correction of Name', 'Name Arrangement', 'Change of Phone Number', 'Change Date Of Birth') then
      raise exception 'Invalid NIN modification type';
    end if;
    _fee := coalesce(
      (select price from public.service_prices where key = 'NIN Mod:' || _mod),
      case _mod
        when 'Change Date Of Birth' then 45000
        else 7000
      end
    );
  elsif _service = 'BVN Modification' then
    _mod := _values->>'modification_type';
    if _mod is null or _mod not in ('Change of Name', 'Correction of Name', 'Name Arrangement', 'Change of Phone Number', 'Change Date Of Birth') then
      raise exception 'Invalid BVN modification type';
    end if;
    _fee := coalesce(
      (select price from public.service_prices where key = 'BVN Mod:' || _mod),
      case _mod
        when 'Change Date Of Birth' then 6000
        when 'Change of Phone Number' then 7000
        when 'Correction of Name' then 7000
        else 8000
      end
    );
  else
    _fee := case _service
      when 'CAC Company' then coalesce((select price from public.service_prices where key = 'Form:CAC Company'), 100000)
      when 'CAC Business Name' then coalesce((select price from public.service_prices where key = 'Form:CAC Business Name'), 35000)
      when 'JTB Individual Certificate' then coalesce((select price from public.service_prices where key = 'Form:JTB Individual Certificate'), 2000)
      when 'JTB TIN Certificate' then coalesce((select price from public.service_prices where key = 'Form:JTB TIN Certificate'), 2000)
      when 'BVN Android User' then coalesce((select price from public.service_prices where key = 'Form:BVN Android User'), 8000)
      when 'Newspaper Change of Name' then coalesce((select price from public.service_prices where key = 'Form:Newspaper Change of Name'), 15000)
      when 'Newspaper Name Publication' then coalesce((select price from public.service_prices where key = 'Form:Newspaper Name Publication'), 15000)
      when 'Newspaper Company Publication' then coalesce((select price from public.service_prices where key = 'Form:Newspaper Company Publication'), 25000)
      when 'Newspaper Other Services' then coalesce((select price from public.service_prices where key = 'Form:Newspaper Other Services'), 15000)
      when 'Result Checker NECO' then coalesce((select price from public.service_prices where key = 'Form:Result Checker NECO'), 2500)
      when 'Result Checker NABTEB' then coalesce((select price from public.service_prices where key = 'Form:Result Checker NABTEB'), 2500)
      when 'Result Checker WAEC' then coalesce((select price from public.service_prices where key = 'Form:Result Checker WAEC'), 3500)
      when 'Result Checker NTAIS' then coalesce((select price from public.service_prices where key = 'Form:Result Checker NTAIS'), 2000)
      when 'JAMB Result Upload' then coalesce((select price from public.service_prices where key = 'Form:JAMB Result Upload'), 5000)
      when 'JAMB Change Course' then coalesce((select price from public.service_prices where key = 'Form:JAMB Change Course'), 3500)
      when 'JAMB Change Institution' then coalesce((select price from public.service_prices where key = 'Form:JAMB Change Institution'), 3500)
      when 'JAMB NTAIS' then coalesce((select price from public.service_prices where key = 'Form:JAMB NTAIS'), 3000)
    end;
  end if;

  if _fee is null then raise exception 'Unknown service'; end if;
  if public.has_role(_uid, 'admin') or public.has_role(_uid, 'super_admin') then _fee := 0; end if;

  select balance, blocked into _bal, _blk from public.wallets where user_id = _uid for update;
  if not found then raise exception 'Wallet unavailable'; end if;
  if coalesce(_blk, false) then raise exception 'Your account is blocked. Please contact AMB Tech.'; end if;
  if coalesce(_bal, 0) < _fee then raise exception 'Insufficient wallet balance. Please fund your wallet.'; end if;

  update public.wallets set balance = balance - _fee where user_id = _uid;

  insert into public.service_requests (user_id, user_email, service, fee, details)
  values (
    _uid,
    auth.jwt()->>'email',
    _service,
    _fee,
    _details || jsonb_build_object('request_key', coalesce(_request_key, gen_random_uuid()::text))
  )
  returning id into _id;

  insert into public.transactions (user_id, user_email, service, description, amount)
  values (_uid, auth.jwt()->>'email', _service, _service || ' request submitted', -_fee);

  return _id;
end;
$$;

grant select, update on public.service_requests to authenticated;
grant all on public.service_requests to service_role;
revoke all on function public.submit_service_request(text, jsonb) from public, anon;
grant execute on function public.submit_service_request(text, jsonb) to authenticated;
comment on function public.submit_service_request(text, jsonb)
  is 'Charges configured service fees and records paid service requests for AMB staff.';
