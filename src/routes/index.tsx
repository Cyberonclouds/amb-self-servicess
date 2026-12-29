import { createFileRoute, Link, redirect, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { countdown, isAdmin, isSuperAdmin, naira } from "@/lib/amb";
import { tokenPolicyFor } from "@/lib/self-services";
import logo from "@/assets/amb-logo.png.asset.json";
import { Wallet, Box, User, Smartphone, Zap, GraduationCap, Search, Bell, Sparkles, Shield, ArrowUpRight, ChevronRight, FileText, Briefcase, ArrowDown, Plus, Circle, ShieldCheck, Building2, Newspaper, Printer, Wifi, Tv, BookOpen, Award, KeyRound } from "lucide-react";
import { AppSidebar, MobileMenuBar } from "@/components/app-nav";
import { UserAvatar } from "@/components/profile-picture";
import { DashboardNews } from "@/components/dashboard-news";
import { CopyButton } from "@/components/copy-button";
import { PremiumBadge, PremiumUpgradeCard, SilverBadge, SuggestionBox, UpgradeCard, WhatsAppCard, usePremium, usePremiumUser } from "@/components/community";
import { PREMIUM_SWITCH_FEE, PREMIUM_UPGRADE_FEE, SILVER_FEE } from "@/lib/membership";
import { MyServiceRequests } from "@/components/service-requests-manager";
import { PullRefresh } from "@/components/pull-refresh";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/auth" });
    const profile = await supabase.from("profiles").select("full_name").eq("user_id", data.user.id).maybeSingle();
    if (!profile.error && !profile.data) throw redirect({ to: "/profile" });
    return { user: data.user, admin: await isAdmin(data.user.id), superAdmin: await isSuperAdmin(data.user.id) };
  },
  head: () => ({ meta: [
    { title: "Overview — AMB Tech Dashboard" },
    { name: "description", content: "Manage your AMB digital services, wallet and work codes in one secure place." },
    { property: "og:title", content: "Overview — AMB Tech Dashboard" },
    { property: "og:description", content: "Manage your AMB digital services, wallet and work codes in one secure place." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ]}),
  component: Index,
});

const CATEGORIES = ["All services", "Identity", "Business", "Bills", "Education"] as const;
type Category = (typeof CATEGORIES)[number];
// [title, description, fee, icon, colour, sub-services, category]
const services = [
  ["Self Services", "Secure work portal & authenticator", "₦500 / session", Box, "bg-secondary text-primary", ["CAC authenticator", "Court Affidavit"], "Business"],
  ["BVN Services", "Bank verification services", "From ₦60", ShieldCheck, "bg-success/10 text-success", ["BVN Verification", "BVN Modification", "BVN Retriever", "BVN Android User", "Instant BVN Retriever", "BVN Central Risk"], "Identity"],
  ["NIN Services", "Identity updates & slip retrieval", "Service charges apply", User, "bg-chart-3/10 text-chart-3", ["NIN Verification", "NIN Modifications", "NIN Instant IPE", "NIN Instant Validations", "Other NIN Services"], "Identity"],
  ["CAC Registrations", "Register your business", "From ₦35,000", Building2, "bg-secondary text-primary", ["Company", "Business Name"], "Business"],
  ["Tax / JTB Services", "Individual & company certificates", "₦2,000", FileText, "bg-success/10 text-success", ["JTB Individual Certificate", "JTB TIN Certificate"], "Business"],
  ["Newspaper Services", "Publications & notices", "Service charges apply", Newspaper, "bg-destructive/10 text-destructive", ["Change of Name", "Name Publication", "Company Publication", "Other Services"], "Business"],
  ["Data", "Top up all major networks", "Instant delivery", Wifi, "bg-success/10 text-success", ["MTN", "GLO", "AIRTEL", "9MOBILE"], "Bills"],
  ["Airtime", "Recharge any network", "Instant delivery", Smartphone, "bg-destructive/10 text-destructive", ["MTN", "GLO", "AIRTEL", "9MOBILE"], "Bills"],
  ["E-pin Print", "Print network recharge PINs", "Premium access", Printer, "bg-secondary text-primary", ["MTN", "Airtel", "GLO", "T2"], "Bills"],
  ["Cable Subscriptions", "Renew your TV packages", "Instant activation", Tv, "bg-chart-1/10 text-chart-1", ["GOtv", "DStv", "Startimes", "Others"], "Bills"],
  ["Electricity Bills", "Pay electricity bills", "Instant confirmation", Zap, "bg-chart-1/10 text-chart-1", ["Prepaid", "Postpaid", "Token", "All Discos"], "Bills"],
  ["Result Checker", "Exam result checker tokens", "Service charges apply", BookOpen, "bg-chart-3/10 text-chart-3", ["NECO", "NABTEB", "WAEC", "NTAIS"], "Education"],
  ["JAMB Services", "JAMB support services", "Service charges apply", Award, "bg-success/10 text-success", ["Result Upload", "Change Course", "Change Institution", "NTAIS"], "Education"],
  ["AMB Academy", "Learn registration services", "Courses from free", GraduationCap, "bg-destructive/10 text-destructive", ["Registration courses"], "Education"],
] as const;

function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`rounded-xl border border-border bg-card ${className}`}>{children}</div>;
}

function Index() {
  const { user, admin, superAdmin } = Route.useRouteContext();
  const navigate = useNavigate();
  const [now, setNow] = useState(Date.now());
  const [cat, setCat] = useState<Category>("All services");
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const wallet = useQuery({ queryKey: ["wallet", user.id], queryFn: async () => (await supabase.from("wallets").select("balance").eq("user_id", user.id).maybeSingle()).data });
  const works = useQuery({ queryKey: ["works", user.id], queryFn: async () => (await supabase.from("works").select("*").eq("user_id", user.id).order("created_at", { ascending: false })).data ?? [] });
  const txns = useQuery({ queryKey: ["transactions", user.id], queryFn: async () => (await supabase.from("transactions").select("*").eq("user_id", user.id).order("created_at", { ascending: false }).limit(20)).data ?? [] });
  const balance = wallet.data ? naira(wallet.data.balance) : "—";
  const activeCount = (works.data ?? []).filter((w) => new Date(w.expires_at).getTime() > now && w.uses_left > 0).length;
  const premium = usePremium(user.id).data ?? false;
  const premiumUser = usePremiumUser(user.id).data ?? false;
  const accountIconClass = premiumUser ? "bg-brand-deep text-gold" : premium ? "silver-shine" : "bg-silver text-silver-foreground";
  const signOut = async () => { await supabase.auth.signOut(); navigate({ to: "/auth" }); };
  const userName = user.email ?? "AMB User";
  const avatarUrl = typeof user.user_metadata?.["avatar_url"] === "string" ? user.user_metadata["avatar_url"] : "";
  return (
    <div className="flex min-h-screen w-full">
      <AppSidebar userName={userName} avatarUrl={avatarUrl} admin={admin} superAdmin={superAdmin} onSignOut={signOut} />

      <div className="flex-1 overflow-hidden">
        <MobileMenuBar userName={userName} avatarUrl={avatarUrl} admin={admin} superAdmin={superAdmin} onSignOut={signOut} />
        <header className="hidden h-[72px] items-center gap-6 border-b border-border bg-card px-8 lg:flex">
          <p className="flex-1 text-sm text-muted-foreground">Workspace <span className="mx-2">/</span> <span className="font-semibold text-foreground">Overview</span></p>
          <div className="hidden w-52 items-center gap-2 rounded-lg border border-border px-3 py-2 text-xs text-muted-foreground md:flex"><Search className="h-3.5 w-3.5" />Search services...</div>
          <Bell className="h-4 w-4 text-muted-foreground" />
          <Link to="/profile" className="flex items-center gap-2"><div className="grid h-9 w-9 place-items-center overflow-hidden rounded-full bg-primary font-bold text-primary-foreground"><UserAvatar url={avatarUrl} name={userName} className="h-full w-full" /></div><div><p className="max-w-40 truncate text-sm font-semibold">{userName}</p><div className="text-xs text-muted-foreground">{premiumUser ? <PremiumBadge /> : premium ? <SilverBadge /> : "My profile"}</div></div></Link>
        </header>

        <main className="space-y-6 p-4 md:p-8">
          <div className="flex flex-wrap items-center justify-between gap-2"><div className="flex flex-wrap items-center gap-2"><Button asChild variant="ghost" size="sm"><Link to="/profile"><User />My profile{premiumUser ? <PremiumBadge /> : premium && <SilverBadge />}</Link></Button><Button asChild variant="outline" size="sm"><Link to="/wallet"><Wallet className="h-4 w-4" />Deposit wallet</Link></Button></div><PullRefresh /></div>
          <div className="relative flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold tracking-[0.3em] text-muted-foreground">{new Date(now).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).toUpperCase()}</p>
              <h1 className="mt-2 flex items-center gap-3 text-3xl font-bold">Welcome back <Sparkles className="h-6 w-6" /></h1>
              <p className="mt-2 text-sm text-muted-foreground">Manage your digital services, track work and stay in control.</p>
            </div>
            <button className="z-10 flex items-center gap-2 rounded-lg bg-primary px-8 py-3 text-sm font-semibold text-primary-foreground shadow-lg"><Plus className="h-4 w-4" />Start a service</button>
          </div>

          <section className="relative overflow-hidden rounded-2xl bg-brand-deep p-9 text-primary-foreground">
            {[360, 280, 200].map((s) => <div key={s} className="absolute rounded-full border border-primary-foreground/25" style={{ width: s, height: s, right: 260 - s / 2 + 40, top: 30 - s / 2 + 20 }} />)}
            <p className="flex items-center gap-2 text-xs font-semibold"><Circle className="h-2.5 w-2.5" />YOUR DIGITAL WORKSPACE</p>
            <h2 className="mt-6 text-3xl font-bold leading-tight">Everything you need.<br /><span className="text-gold">One secure platform.</span></h2>
            <p className="mt-4 text-xs opacity-90">Access trusted business, identity and utility services from your AMB dashboard.</p>
            <button className="mt-6 flex items-center gap-2 rounded-md bg-card px-4 py-3 text-xs font-semibold text-brand-deep">Explore services <ArrowUpRight className="h-3.5 w-3.5" /></button>
            <div className="absolute right-44 top-8 hidden w-36 rounded-xl border border-primary-foreground/30 bg-primary-foreground/15 p-4 text-center md:block">
              <img src={logo.url} alt="" className="mx-auto h-20 w-20" />
              <p className="mt-2 text-2xl font-bold">AMB</p><p className="text-[8px]">COMMUNICATION TECH LTD</p><p className="mt-1 text-[8px] font-semibold text-gold">● SECURE ACCESS</p>
            </div>
            <span className="absolute right-8 top-8 hidden items-center gap-2 rounded-md bg-card px-4 py-2 text-xs font-semibold text-brand-deep md:flex"><Shield className="h-3 w-3" />Protected</span>
            <span className="absolute bottom-5 right-56 hidden items-center gap-2 rounded-md bg-card px-4 py-2 text-xs font-semibold text-brand-deep md:flex"><Circle className="h-2.5 w-2.5 fill-current" />All systems ready</span>
          </section>

          <DashboardNews />
          <WhatsAppCard premium={premium || premiumUser} />
          {!premiumUser && !admin && !superAdmin && (
            <div className="grid gap-4 md:grid-cols-2">
              {!premium && <UpgradeCard />}
              <PremiumUpgradeCard silver={premium} />
            </div>
          )}

          <div className="grid gap-4 md:grid-cols-3">
            {[["Available balance", balance, "● Wallet active", Wallet, "bg-secondary text-primary", "text-success"], ["Account type", admin || superAdmin ? "Staff Account" : premiumUser ? "Premium User" : premium ? "Silver Agent" : "Personal Account", premiumUser ? "All Self Services + E-pin Print" : premium ? `Upgrade to Premium · ${naira(PREMIUM_UPGRADE_FEE)}` : `Silver ${naira(SILVER_FEE)} · Premium ${naira(PREMIUM_SWITCH_FEE)}`, Briefcase, accountIconClass, "text-muted-foreground"], ["Active work codes", String(activeCount), "Track your applications", FileText, "bg-chart-3/10 text-chart-3", "text-muted-foreground"]].map(([l, v, s, I, c, sc]: any) => (
              <Card key={l} className="flex items-center gap-4 p-4"><div className={`grid h-10 w-10 place-items-center rounded-lg ${c}`}><I className="h-5 w-5" /></div><div><p className="text-[11px] text-muted-foreground">{l}</p><p className="text-lg font-bold">{v}</p><p className={`text-[11px] ${sc}`}>{s}</p></div></Card>
            ))}
          </div>

          <div className="flex flex-wrap items-end justify-between gap-3">
            <div><h3 className="text-lg font-semibold">Our services</h3><p className="text-xs text-muted-foreground">Choose a service to get started.</p></div>
            <label className="flex items-center gap-2 text-xs text-muted-foreground">
              <span className="hidden sm:inline">Filter services</span>
              <select
                aria-label="Filter services by category"
                value={cat}
                onChange={(e) => setCat(e.target.value as Category)}
                className="rounded-lg border border-border bg-card px-3 py-2 text-xs font-semibold text-foreground"
              >
                {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </label>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {services.filter((s) => cat === "All services" || s[6] === cat).map(([t, d, f, I, c, items]) => (
              <Card key={t} className="relative cursor-pointer p-4 transition hover:shadow-md">{t === "CAC Registrations" && <Link to="/cac-registrations" search={{ tab: "CAC Company" }} className="absolute inset-0" aria-label="Open CAC Registrations" />}{t === "Tax / JTB Services" && <Link to="/tax-jtb" search={{ tab: "JTB Individual Certificate" }} className="absolute inset-0" aria-label="Open Tax / JTB Services" />}{t === "Self Services" && <Link to="/self-services" className="absolute inset-0" aria-label="Open Self Services" />}{t === "BVN Services" && <Link to="/bvn-services" className="absolute inset-0" aria-label="Open BVN Services" />}{t === "Data" && <Link to="/data-airtime" search={{ tab: "data" }} className="absolute inset-0" aria-label="Open Data" />}{t === "Airtime" && <Link to="/data-airtime" search={{ tab: "airtime" }} className="absolute inset-0" aria-label="Open Airtime" />}{t === "E-pin Print" && <Link to="/epin" className="absolute inset-0" aria-label="Open E-pin Print" />}{t === "AMB Academy" && <Link to="/academy" className="absolute inset-0" aria-label="Open AMB Academy" />}{t === "NIN Services" && <Link to="/nin-services" className="absolute inset-0" aria-label="Open NIN Services" />}{t === "Newspaper Services" && <Link to="/newspaper-services" search={{ tab: "Newspaper Change of Name" }} className="absolute inset-0" aria-label="Open Newspaper Services" />}{t === "Result Checker" && <Link to="/result-checker" search={{ tab: "Result Checker NECO" }} className="absolute inset-0" aria-label="Open Result Checker" />}{t === "JAMB Services" && <Link to="/jamb-services" search={{ tab: "JAMB Result Upload" }} className="absolute inset-0" aria-label="Open JAMB Services" />}
                <div className={`grid h-9 w-9 place-items-center rounded-lg ${c}`}><I className="h-4 w-4" /></div>
                <p className="mt-4 font-semibold">{t}</p><p className="mt-1 text-[11px] text-muted-foreground">{d}</p>
                <ul className="mt-3 space-y-1">{items.map((x) => <li key={x} className="flex items-center gap-2 text-[11px] text-muted-foreground"><span className="h-1 w-1 rounded-full bg-primary" />{x}</li>)}</ul>
                <div className="mt-4 flex items-center justify-between"><span className="text-[11px] font-semibold text-primary">{f}</span><ChevronRight className="mr-4 h-4 w-4 text-primary" /></div>
              </Card>
            ))}
          </div>

          <Card className="p-5"><h3 className="flex items-center gap-2 text-lg font-semibold"><KeyRound className="h-4 w-4 text-primary" />My access tokens</h3><p className="text-xs text-muted-foreground">Use a token in Self Services to reopen previous work without a charge.</p>
            <div className="mt-4 grid gap-3 md:grid-cols-2">
              {(works.data ?? []).map((w) => (
                <div key={w.id} className="rounded-lg border border-border p-4">
                  <div className="flex items-center gap-2"><p className="text-lg font-bold tracking-widest text-primary">{w.token}</p><CopyButton label="Access token" value={w.token} /></div>
                  <p className="mt-1 text-xs font-semibold">{w.service}{w.type ? ` · ${w.type}` : ""} — {w.name}</p>
                  <p className="mt-2 text-[11px] text-muted-foreground">Expires in: <b>{countdown(new Date(w.expires_at).getTime() - now)}</b> · Uses left: <b>{w.uses_left} of {tokenPolicyFor(w.service, w.type).uses}</b></p>
                </div>
              ))}
              {works.data?.length === 0 && <p className="text-xs text-muted-foreground">No tokens yet. Start a new work in Self Services.</p>}
            </div>
          </Card>

          <MyServiceRequests userId={user.id} />

          <div className="grid gap-4 lg:grid-cols-[1fr_1.2fr]">
            <Card className="p-5"><h3 className="text-lg font-semibold">Transaction history</h3><p className="text-xs text-muted-foreground">Every service you used, with its fee</p>
              <div className="mt-4 space-y-3">
                {(txns.data ?? []).map((t) => (
                  <div key={t.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-border pb-3 last:border-0">
                    <div className="min-w-0"><p className="flex items-center gap-2 text-xs font-semibold"><ArrowDown className="h-3 w-3 shrink-0" /><span className="truncate">{t.service} · {t.description}</span></p><p className="ml-5 mt-1 text-[11px] text-muted-foreground">{new Date(t.created_at).toLocaleString()}</p></div>
                    <span className={`text-sm font-semibold ${t.amount < 0 ? "text-destructive" : "text-success"}`}>{t.amount > 0 ? "+" : ""}{naira(t.amount)}</span>
                  </div>
                ))}
                {txns.data?.length === 0 && <p className="text-xs text-muted-foreground">No transactions yet.</p>}
              </div>
            </Card>
            <Card className="bg-secondary/40 p-5"><p className="flex items-center gap-2 text-[10px] font-semibold text-primary"><Circle className="h-2 w-2" />AGENT MEMBERSHIP</p><h3 className="mt-4 text-lg font-bold">{premiumUser ? "Your Premium membership is active" : premium ? "Your Silver membership is active" : "Become a Silver agent"}</h3><p className="mt-3 max-w-sm text-xs text-muted-foreground">{premiumUser ? "You have access to all Self Services and E-pin Print for MTN, Airtel, GLO and T2." : premium ? `Upgrade to Premium for ${naira(PREMIUM_UPGRADE_FEE)} to unlock all Self Services and E-pin Print.` : `Upgrade to Silver for ${naira(SILVER_FEE)} to unlock Self Services, or switch directly to Premium for ${naira(PREMIUM_SWITCH_FEE)} for all Self Services and E-pin Print.`}</p><Button asChild className="mt-3"><Link to="/profile">View membership <ArrowUpRight className="h-3 w-3" /></Link></Button></Card>
          </div>
          <SuggestionBox />
        </main>
      </div>
    </div>
  );
}
