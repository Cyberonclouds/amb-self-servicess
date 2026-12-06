CREATE TABLE public.service_prices (key text PRIMARY KEY, price integer NOT NULL CHECK (price >= 0), updated_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.service_prices TO authenticated;
GRANT INSERT, UPDATE, DELETE ON public.service_prices TO authenticated;
GRANT ALL ON public.service_prices TO service_role;
ALTER TABLE public.service_prices ENABLE ROW LEVEL SECURITY;
CREATE POLICY "signed in read prices" ON public.service_prices FOR SELECT TO authenticated USING (true);
CREATE POLICY "super admin manage prices" ON public.service_prices FOR ALL TO authenticated USING (public.has_role(auth.uid(),'super_admin')) WITH CHECK (public.has_role(auth.uid(),'super_admin'));

CREATE TABLE public.academy_videos (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), title text NOT NULL CHECK (length(trim(title)) BETWEEN 2 AND 150), language text NOT NULL CHECK (language IN ('Hausa','English')), video_path text NOT NULL UNIQUE, fee integer NOT NULL DEFAULT 0 CHECK (fee >= 0), published boolean NOT NULL DEFAULT true, created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT, INSERT, UPDATE, DELETE ON public.academy_videos TO authenticated;
GRANT ALL ON public.academy_videos TO service_role;
ALTER TABLE public.academy_videos ENABLE ROW LEVEL SECURITY;
CREATE POLICY "read academy videos" ON public.academy_videos FOR SELECT TO authenticated USING (published OR public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'));
CREATE POLICY "super admin manage videos" ON public.academy_videos FOR ALL TO authenticated USING (public.has_role(auth.uid(),'super_admin')) WITH CHECK (public.has_role(auth.uid(),'super_admin'));

CREATE TABLE public.academy_purchases (user_id uuid NOT NULL, video_id uuid NOT NULL REFERENCES public.academy_videos(id) ON DELETE CASCADE, created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (user_id, video_id));
GRANT SELECT ON public.academy_purchases TO authenticated;
GRANT ALL ON public.academy_purchases TO service_role;
ALTER TABLE public.academy_purchases ENABLE ROW LEVEL SECURITY;
CREATE POLICY "read own purchases" ON public.academy_purchases FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.has_role(auth.uid(),'super_admin'));

CREATE OR REPLACE FUNCTION public.buy_video(_video_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
declare _uid uuid := auth.uid(); _v public.academy_videos; _bal integer; _blk boolean;
begin
if _uid is null then raise exception 'Please sign in'; end if;
select * into _v from public.academy_videos where id = _video_id and published;
if not found then raise exception 'Video not found'; end if;
if _v.fee = 0 or public.has_role(_uid,'admin') or public.has_role(_uid,'super_admin') then return; end if;
if exists (select 1 from public.academy_purchases where user_id=_uid and video_id=_video_id) then return; end if;
select balance, blocked into _bal, _blk from public.wallets where user_id=_uid for update;
if coalesce(_blk,false) then raise exception 'Your account is blocked. Please contact AMB Tech.'; end if;
if coalesce(_bal,0) < _v.fee then raise exception 'Insufficient wallet balance. Please fund your wallet.'; end if;
update public.wallets set balance = balance - _v.fee where user_id=_uid;
insert into public.academy_purchases (user_id, video_id) values (_uid, _video_id);
insert into public.transactions (user_id,user_email,service,description,amount) values (_uid,auth.jwt()->>'email','AMB Academy','Academy video — '||_v.title||' ('||_v.language||')',-_v.fee);
end $$;
REVOKE EXECUTE ON FUNCTION public.buy_video(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.buy_video(uuid) TO authenticated;

CREATE POLICY "academy upload" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id='academy-videos' AND public.has_role(auth.uid(),'super_admin'));
CREATE POLICY "academy delete" ON storage.objects FOR DELETE TO authenticated USING (bucket_id='academy-videos' AND public.has_role(auth.uid(),'super_admin'));
CREATE POLICY "academy watch" ON storage.objects FOR SELECT TO authenticated USING (bucket_id='academy-videos' AND (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin') OR EXISTS (SELECT 1 FROM public.academy_videos v WHERE v.video_path = storage.objects.name AND v.published AND (v.fee = 0 OR EXISTS (SELECT 1 FROM public.academy_purchases p WHERE p.video_id = v.id AND p.user_id = auth.uid())))));

CREATE OR REPLACE FUNCTION public.become_premium() RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
declare _uid uuid := auth.uid(); _bal integer; _blk boolean; _pr boolean; _fee integer := coalesce((select price from public.service_prices where key='Silver membership'),3000);
begin
if _uid is null then raise exception 'Please sign in'; end if;
select balance, blocked, premium into _bal, _blk, _pr from public.wallets where user_id = _uid for update;
if not found then raise exception 'Wallet unavailable'; end if;
if coalesce(_blk,false) then raise exception 'Your account is blocked. Please contact AMB Tech.'; end if;
if coalesce(_pr,false) then raise exception 'You are already a Silver agent'; end if;
if coalesce(_bal,0) < _fee then raise exception 'Insufficient wallet balance. Please fund your wallet with ₦%.', _fee; end if;
update public.wallets set balance = balance - _fee, premium = true where user_id = _uid;
insert into public.transactions (user_id,user_email,service,description,amount) values (_uid,auth.jwt()->>'email','Silver','Silver agent membership upgrade',-_fee);
end $$;
DO $$ declare d text; begin select pg_get_functiondef('public.create_work(text,text,text)'::regprocedure) into d; d := replace(d,'_fee integer := 500',$r$_fee integer := coalesce((select price from public.service_prices where key='Self Services'),500)$r$); execute d; end $$;