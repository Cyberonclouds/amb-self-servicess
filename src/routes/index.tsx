import { createFileRoute, Link } from "@tanstack/react-router";
import logo from "@/assets/amb-logo.png.asset.json";
import { LayoutGrid, Wallet, Box, User, Smartphone, Zap, GraduationCap, Clock, Settings, Search, Bell, Sparkles, Shield, ArrowUpRight, ChevronRight, HelpCircle, FileText, Briefcase, ArrowDown, Plus, Circle, ShieldCheck, Building2, Newspaper, Wifi, Tv, BookOpen, Award } from "lucide-react";

export const Route = createFileRoute("/")({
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

const nav = [["Overview", LayoutGrid], ["My Wallet", Wallet], ["Self Services", Box], ["NIN Services", User], ["Data & Airtime", Smartphone], ["Electricity", Zap], ["AMB Academy", GraduationCap], ["Transactions", Clock], ["Account Settings", Settings]] as const;
const services = [
  ["Self Services", "Secure work portal & authenticator", "₦500 / session", Box, "bg-secondary text-primary", ["CAC authenticator", "Court Affidavit"]],
  ["BVN Services", "Bank verification services", "Service charges apply", ShieldCheck, "bg-success/10 text-success", ["BVN Verification", "BVN Retrievers", "BVN Slips", "Other BVN Services"]],
  ["NIN Services", "Identity updates & slip retrieval", "Service charges apply", User, "bg-chart-3/10 text-chart-3", ["NIN Verification", "NIN Modifications", "NIN Instant IPE", "NIN Instant Validations", "Other NIN Services"]],
  ["CAC Registrations", "Register your business", "Service charges apply", Building2, "bg-secondary text-primary", ["Name Reservation", "NGO Registration", "Business Registration", "Other Services"]],
  ["Newspaper Services", "Publications & notices", "Service charges apply", Newspaper, "bg-destructive/10 text-destructive", ["Change of Name", "Name Publication", "Company Publication", "Other Services"]],
  ["Data", "Top up all major networks", "Instant delivery", Wifi, "bg-success/10 text-success", ["MTN", "GLO", "AIRTEL", "9MOBILE"]],
  ["Airtime", "Recharge any network", "Instant delivery", Smartphone, "bg-destructive/10 text-destructive", ["MTN", "GLO", "AIRTEL", "9MOBILE"]],
  ["Cable Subscriptions", "Renew your TV packages", "Instant activation", Tv, "bg-chart-1/10 text-chart-1", ["GOtv", "DStv", "Startimes", "Others"]],
  ["Electricity Bills", "Pay electricity bills", "Instant confirmation", Zap, "bg-chart-1/10 text-chart-1", ["Prepaid", "Postpaid", "Token", "All Discos"]],
  ["Result Checker", "Exam result pins", "Instant pins", BookOpen, "bg-chart-3/10 text-chart-3", ["NECO", "NABTEB", "WAEC", "NTAIS"]],
  ["JAMB Services", "JAMB support services", "Service charges apply", Award, "bg-success/10 text-success", ["Result Upload", "Change Course", "Change Institution", "NTAIS"]],
  ["AMB Academy", "Learn registration services", "Courses from free", GraduationCap, "bg-destructive/10 text-destructive", ["Registration courses"]],
] as const;

function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`rounded-xl border border-border bg-card ${className}`}>{children}</div>;
}

function Index() {
  return (
    <div className="flex min-h-screen w-full">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-border bg-card p-4 lg:flex">
        <div className="flex items-center gap-3 border-b border-border px-2 pb-4">
          <img src={logo.url} alt="AMB Tech logo" className="h-12 w-12 rounded" />
          <div><p className="text-lg font-bold text-brand-deep">AMB TECH</p><p className="text-xs text-muted-foreground">Digital Services Platform</p></div>
        </div>
        <div className="mt-4 flex items-center gap-3 px-2">
          <div className="grid h-9 w-9 place-items-center rounded-lg bg-primary font-bold text-primary-foreground">A</div>
          <div className="flex-1"><p className="text-sm font-semibold">AMB User</p><p className="text-xs text-muted-foreground">Personal Account</p></div>
          <span className="h-2 w-2 rounded-full bg-success" />
        </div>
        <p className="mt-6 px-2 text-[10px] font-semibold tracking-[0.3em] text-muted-foreground">WORKSPACE</p>
        <nav className="mt-2 space-y-1">
          {nav.map(([t, I], i) => t === "Self Services" ? (
            <Link key={t} to="/self-services" className="flex items-center gap-3 rounded-lg px-3 py-3 text-sm text-muted-foreground hover:bg-muted"><I className="h-4 w-4" />{t}</Link>
          ) : (
            <a key={t} href="#" className={`flex items-center gap-3 rounded-lg px-3 py-3 text-sm ${i === 0 ? "bg-accent font-semibold text-accent-foreground" : "text-muted-foreground hover:bg-muted"}`}><I className="h-4 w-4" />{t}</a>
          ))}
        </nav>
        <div className="mt-auto rounded-xl border border-border bg-secondary/50 p-4">
          <p className="flex items-center gap-2 text-sm font-semibold text-accent-foreground"><HelpCircle className="h-4 w-4" />Need help?</p>
          <p className="mt-1 text-xs text-muted-foreground">Our support team is here.</p>
        </div>
        <p className="mt-6 text-center text-[10px] text-muted-foreground">AMB TECH LTD · VERSION 1.0</p>
      </aside>

      <div className="flex-1 overflow-hidden">
        <header className="flex h-[72px] items-center gap-6 border-b border-border bg-card px-8">
          <p className="flex-1 text-sm text-muted-foreground">Workspace <span className="mx-2">/</span> <span className="font-semibold text-foreground">Overview</span></p>
          <div className="hidden w-52 items-center gap-2 rounded-lg border border-border px-3 py-2 text-xs text-muted-foreground md:flex"><Search className="h-3.5 w-3.5" />Search services...</div>
          <Bell className="h-4 w-4 text-muted-foreground" />
          <div className="flex items-center gap-2"><div className="grid h-9 w-9 place-items-center rounded-full bg-primary font-bold text-primary-foreground">A</div><div><p className="text-sm font-semibold">AMB User</p><p className="text-xs text-muted-foreground">Personal account</p></div></div>
        </header>

        <main className="space-y-6 p-8">
          <div className="relative flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold tracking-[0.3em] text-muted-foreground">THURSDAY, 26 NOVEMBER 2026</p>
              <h1 className="mt-2 flex items-center gap-3 text-3xl font-bold">Good evening, AMB User <Sparkles className="h-6 w-6" /></h1>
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

          <div className="grid gap-4 md:grid-cols-3">
            {[["Available balance", "₦12,500", "● Wallet active", Wallet, "bg-secondary text-primary", "text-success"], ["Account type", "Personal Account", "Upgrade available", Briefcase, "bg-gold/20 text-chart-5", "text-muted-foreground"], ["Active work codes", "0", "Track your applications", FileText, "bg-chart-3/10 text-chart-3", "text-muted-foreground"]].map(([l, v, s, I, c, sc]: any) => (
              <Card key={l} className="flex items-center gap-4 p-4"><div className={`grid h-10 w-10 place-items-center rounded-lg ${c}`}><I className="h-5 w-5" /></div><div><p className="text-[11px] text-muted-foreground">{l}</p><p className="text-lg font-bold">{v}</p><p className={`text-[11px] ${sc}`}>{s}</p></div></Card>
            ))}
          </div>

          <div className="flex items-end justify-between"><div><h3 className="text-lg font-semibold">Our services</h3><p className="text-xs text-muted-foreground">Choose a service to get started.</p></div><a href="#" className="mr-14 flex items-center text-xs font-semibold text-primary">View all <ChevronRight className="h-3 w-3" /></a></div>
          <div className="grid gap-4 md:grid-cols-3">
            {services.map(([t, d, f, I, c, items]) => (
              <Card key={t} className="relative cursor-pointer p-4 transition hover:shadow-md">{t === "Self Services" && <Link to="/self-services" className="absolute inset-0" aria-label="Open Self Services" />}
                <div className={`grid h-9 w-9 place-items-center rounded-lg ${c}`}><I className="h-4 w-4" /></div>
                <p className="mt-4 font-semibold">{t}</p><p className="mt-1 text-[11px] text-muted-foreground">{d}</p>
                <ul className="mt-3 space-y-1">{items.map((x) => <li key={x} className="flex items-center gap-2 text-[11px] text-muted-foreground"><span className="h-1 w-1 rounded-full bg-primary" />{x}</li>)}</ul>
                <div className="mt-4 flex items-center justify-between"><span className="text-[11px] font-semibold text-primary">{f}</span><ChevronRight className="mr-4 h-4 w-4 text-primary" /></div>
              </Card>
            ))}
          </div>

          <div className="grid gap-4 lg:grid-cols-[1fr_1.2fr]">
            <Card className="p-5"><h3 className="text-lg font-semibold">Recent activity</h3><p className="text-xs text-muted-foreground">Your latest wallet transactions</p>
              <div className="mt-6 flex items-center justify-between pr-12"><div><p className="flex items-center gap-3 text-xs font-semibold"><ArrowDown className="h-3 w-3" />Wallet opening balance</p><p className="ml-4 mt-2 text-[11px] text-muted-foreground">Today · Wallet</p></div><span className="text-sm font-semibold text-success">+₦12,500</span></div>
            </Card>
            <Card className="bg-secondary/40 p-5"><p className="flex items-center gap-2 text-[10px] font-semibold text-primary"><Circle className="h-2 w-2" />ACCOUNT BENEFITS</p><h3 className="mt-4 text-lg font-bold">Unlock your agent tools</h3><p className="mt-3 max-w-sm text-xs text-muted-foreground">Become an Accredited Agent to access call-card conversion service and agent-only tools.</p><button className="mt-3 flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground">Become an agent <ArrowUpRight className="h-3 w-3" /></button></Card>
          </div>
        </main>
      </div>
    </div>
  );
}
