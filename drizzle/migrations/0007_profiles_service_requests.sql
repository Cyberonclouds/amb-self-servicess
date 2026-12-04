CREATE TABLE public.profiles (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL,
  phone text NOT NULL,
  state text NOT NULL,
  lga text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "read profiles" ON public.profiles FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'));
CREATE POLICY "insert own profile" ON public.profiles FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid() AND length(trim(full_name)) BETWEEN 2 AND 100 AND phone ~ '^0[789][01]\d{8}$' AND length(trim(state)) > 0 AND length(trim(lga)) BETWEEN 2 AND 80);
CREATE POLICY "update own profile" ON public.profiles FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid() AND length(trim(full_name)) BETWEEN 2 AND 100 AND phone ~ '^0[789][01]\d{8}$' AND length(trim(state)) > 0 AND length(trim(lga)) BETWEEN 2 AND 80);

CREATE TABLE public.service_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  user_email text,
  service text NOT NULL,
  fee integer NOT NULL,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'Pending',
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, UPDATE ON public.service_requests TO authenticated;
GRANT ALL ON public.service_requests TO service_role;
ALTER TABLE public.service_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "read requests" ON public.service_requests FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'));
CREATE POLICY "staff update requests" ON public.service_requests FOR UPDATE TO authenticated USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin')) WITH CHECK (status IN ('Pending','Processing','Completed','Rejected'));

CREATE OR REPLACE FUNCTION public.submit_service_request(_service text, _details jsonb)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
declare _uid uuid := auth.uid(); _fee integer; _bal integer; _blk boolean; _id uuid;
begin
  if _uid is null then raise exception 'Please sign in'; end if;
  _fee := case _service when 'CAC Business Name' then 35000 when 'CAC Company' then 100000
    when 'JTB Individual Certificate' then 2000 when 'JTB TIN Certificate' then 2000 when 'BVN Android User' then 8000 end;
  if _fee is null then raise exception 'Unknown service'; end if;
  if jsonb_typeof(_details) <> 'object' or length(_details::text) > 20000 then raise exception 'Invalid form details'; end if;
  if public.has_role(_uid,'admin') or public.has_role(_uid,'super_admin') then _fee := 0; end if;
  select balance, blocked into _bal, _blk from public.wallets where user_id = _uid for update;
  if coalesce(_blk,false) then raise exception 'Your account is blocked. Please contact AMB Tech.'; end if;
  if coalesce(_bal,0) < _fee then raise exception 'Insufficient wallet balance. Please fund your wallet.'; end if;
  update public.wallets set balance = balance - _fee where user_id = _uid;
  insert into public.service_requests (user_id, user_email, service, fee, details) values (_uid, auth.jwt()->>'email', _service, _fee, _details) returning id into _id;
  insert into public.transactions (user_id, user_email, service, description, amount) values (_uid, auth.jwt()->>'email', _service, _service || ' request submitted', -_fee);
  return _id;
end $$;
REVOKE EXECUTE ON FUNCTION public.submit_service_request(text, jsonb) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.submit_service_request(text, jsonb) TO authenticated;

CREATE POLICY "upload own request files" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'request-files' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "read request files" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'request-files' AND ((storage.foldername(name))[1] = auth.uid()::text OR public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin')));