COMMENT ON COLUMN public.wallets.premium IS 'Legacy field name: true means paid Silver agent. Premium tier is coming soon.';
CREATE OR REPLACE FUNCTION public.become_premium() RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
declare _uid uuid := auth.uid(); _bal integer; _blk boolean; _pr boolean;
begin
if _uid is null then raise exception 'Please sign in'; end if;
select balance, blocked, premium into _bal, _blk, _pr from public.wallets where user_id = _uid for update;
if not found then raise exception 'Wallet unavailable'; end if;
if coalesce(_blk,false) then raise exception 'Your account is blocked. Please contact AMB Tech.'; end if;
if coalesce(_pr,false) then raise exception 'You are already a Silver agent'; end if;
if coalesce(_bal,0) < 3000 then raise exception 'Insufficient wallet balance. Please fund your wallet with ₦3,000.'; end if;
update public.wallets set balance = balance - 3000, premium = true where user_id = _uid;
insert into public.transactions (user_id,user_email,service,description,amount) values (_uid,auth.jwt()->>'email','Silver','Silver agent membership upgrade',-3000);
end $$;
REVOKE EXECUTE ON FUNCTION public.become_premium() FROM public,anon;
GRANT EXECUTE ON FUNCTION public.become_premium() TO authenticated;
REVOKE EXECUTE ON FUNCTION public.submit_service_request(text,jsonb) FROM public,anon,authenticated;
COMMENT ON FUNCTION public.submit_service_request(text,jsonb) IS 'Disabled pending owner confirmation of manual or provider processing. Do not grant customer execution until server and database validation are complete.';
CREATE OR REPLACE FUNCTION public.validate_profile_fields() RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $$
begin
new.full_name := trim(new.full_name); new.phone := trim(new.phone); new.lga := trim(new.lga);
if length(new.full_name) not between 2 and 100 or new.phone !~ '^0[789][01][0-9]{8}$' or length(new.lga) not between 2 and 80 or new.state not in ('Abia','Adamawa','Akwa Ibom','Anambra','Bauchi','Bayelsa','Benue','Borno','Cross River','Delta','Ebonyi','Edo','Ekiti','Enugu','FCT Abuja','Gombe','Imo','Jigawa','Kaduna','Kano','Katsina','Kebbi','Kogi','Kwara','Lagos','Nasarawa','Niger','Ogun','Ondo','Osun','Oyo','Plateau','Rivers','Sokoto','Taraba','Yobe','Zamfara') then raise exception 'Enter a valid name, Nigerian phone number, state and LGA'; end if;
return new;
end $$;
CREATE TRIGGER validate_profile_before_save BEFORE INSERT OR UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.validate_profile_fields();
DO $$ declare definition text; begin select pg_get_functiondef('public.create_work(text,text,text)'::regprocedure) into definition; definition := replace(definition,'Self Services is for premium users. Upgrade for ₦3,000 to continue.','Self Services is for Silver agents. Upgrade for ₦3,000 to continue.'); execute definition; end $$;