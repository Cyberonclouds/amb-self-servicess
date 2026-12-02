import { createFileRoute, Link, useNavigate, useRouter } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { ArrowLeft, Smartphone, Wallet, Wifi } from "lucide-react";
import { AppSidebar, MobileMenuBar } from "@/components/app-nav";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { isAdmin, isSuperAdmin, naira } from "@/lib/amb";
import { DATA_PLANS, DATA_TYPES, NETWORKS, isValidAirtimeAmount, isValidPhone } from "@/lib/recharge";

const accountOptions = (userId: string) => queryOptions({
  queryKey: ["recharge-account", userId],
  queryFn: async () => {
    const [wallet, transactions, admin, superAdmin] = await Promise.all([
      supabase.from("wallets").select("balance").eq("user_id", userId).maybeSingle(),
      supabase.from("transactions").select("*").eq("user_id", userId).or("service.ilike.%Data%,service.ilike.%Airtime%").order("created_at", { ascending: false }),
      isAdmin(userId), isSuperAdmin(userId),
    ]);
    if (wallet.error) throw wallet.error;
    if (transactions.error) throw transactions.error;
    return { balance: wallet.data?.balance ?? 0, transactions: transactions.data, admin, superAdmin };
  },
});

export const Route = createFileRoute("/_authenticated/data-airtime")({
  validateSearch: (s: Record<string, unknown>) => ({ tab: s["tab"] === "airtime" ? ("airtime" as const) : ("data" as const) }),
  loader: ({ context }) => context.queryClient.ensureQueryData(accountOptions(context.user.id)),
  head: () => ({ meta: [
    { title: "Data & Airtime — AMB Communication Tech Ltd" },
    { name: "description", content: "Buy data and airtime for MTN, GLO, AIRTEL and 9MOBILE from your AMB wallet." },
    { property: "og:title", content: "Data & Airtime — AMB Communication Tech Ltd" },
    { property: "og:description", content: "Buy data and airtime for all major networks." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: RechargePage,
  errorComponent: RechargeError,
  notFoundComponent: () => <main className="p-6"><h1>Data & Airtime not found</h1><Button asChild variant="outline"><Link to="/">Dashboard</Link></Button></main>,
});

const NOT_READY = "This service is not available yet. No wallet charge has been made.";
const field = "h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus:outline-hidden focus:ring-2 focus:ring-ring";

function RechargeError({ reset }: { reset: () => void }) {
  const router = useRouter();
  return <main className="p-6"><h1 className="text-lg font-semibold">Data & Airtime could not load</h1><p className="my-3 text-sm text-muted-foreground">Your account could not be loaded. Please try again.</p><Button onClick={async () => { await router.invalidate(); reset(); }}>Try again</Button></main>;
}

function Row({ label, id, children }: { label: string; id: string; children: ReactNode }) {
  return <div className="grid gap-1 sm:grid-cols-[140px_minmax(0,1fr)] sm:items-center"><label htmlFor={id} className="text-xs font-semibold text-muted-foreground">{label}</label>{children}</div>;
}

function DataForm() {
  const [type, setType] = useState(""); const [network, setNetwork] = useState(""); const [plan, setPlan] = useState(""); const [phone, setPhone] = useState(""); const [msg, setMsg] = useState("");
  const plans = DATA_PLANS.filter((p) => p.network === network && p.type === type);
  const chosen = plans.find((p) => p.id === plan);
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!type || !network) return setMsg("Select the data type and network.");
    if (!isValidPhone(phone)) return setMsg("Enter an 11-digit phone number starting with 0.");
    if (!chosen) return setMsg("Data plans are awaiting supplier setup. No wallet charge has been made.");
    setMsg(NOT_READY);
  };
  return (
    <form onSubmit={submit} className="space-y-4">
      <Row label="Data Type" id="d-type"><select id="d-type" className={field} value={type} onChange={(e) => { setType(e.target.value); setPlan(""); setMsg(""); }}><option value="">Select Data Type</option>{DATA_TYPES.map((t) => <option key={t}>{t}</option>)}</select></Row>
      <Row label="Data Network" id="d-net"><select id="d-net" className={field} value={network} onChange={(e) => { setNetwork(e.target.value); setPlan(""); setMsg(""); }}><option value="">Select the Network</option>{NETWORKS.map((n) => <option key={n}>{n}</option>)}</select></Row>
      <Row label="Data Plans" id="d-plan"><select id="d-plan" className={field} value={plan} disabled={!network || !type || plans.length === 0} onChange={(e) => { setPlan(e.target.value); setMsg(""); }}><option value="">{type && network && plans.length === 0 ? "Plans awaiting supplier setup" : "Select Data Plan"}</option>{plans.map((p) => <option key={p.id} value={p.id}>{network} {p.size} — {p.days} days — {naira(p.fee)}</option>)}</select></Row>
      <Row label="Data Beneficiary" id="d-phone"><input id="d-phone" inputMode="numeric" maxLength={11} placeholder="08000020002" className={field} value={phone} onChange={(e) => { setPhone(e.target.value.replace(/\D/g, "")); setMsg(""); }} /></Row>
      {chosen && <p className="text-sm">Amount to pay: <b>{naira(chosen.fee)}</b></p>}
      <Button type="submit" className="w-full bg-recharge-data text-primary-foreground hover:bg-recharge-data/90">Buy Data</Button>
      {msg && <p role="status" className="text-sm text-muted-foreground">{msg}</p>}
    </form>
  );
}

function AirtimeForm() {
  const [network, setNetwork] = useState(""); const [amount, setAmount] = useState(""); const [phone, setPhone] = useState(""); const [msg, setMsg] = useState("");
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!network) return setMsg("Select the network.");
    if (!isValidAirtimeAmount(Number(amount))) return setMsg("Enter a positive whole amount in naira.");
    if (!isValidPhone(phone)) return setMsg("Enter an 11-digit phone number starting with 0.");
    setMsg(NOT_READY);
  };
  return (
    <form onSubmit={submit} className="space-y-4">
      <Row label="Network" id="a-net"><select id="a-net" className={field} value={network} onChange={(e) => { setNetwork(e.target.value); setMsg(""); }}><option value="">Select the Network</option>{NETWORKS.map((n) => <option key={n}>{n}</option>)}</select></Row>
      <Row label="Amount (₦)" id="a-amt"><input id="a-amt" inputMode="numeric" placeholder="Enter amount" className={field} value={amount} onChange={(e) => { setAmount(e.target.value.replace(/\D/g, "")); setMsg(""); }} /></Row>
      <div className="flex flex-wrap gap-2 sm:pl-[152px]">{[100, 200, 500, 1000, 2000].map((v) => <Button key={v} type="button" size="sm" variant="outline" onClick={() => setAmount(String(v))}>{naira(v)}</Button>)}</div>
      <Row label="Phone Number" id="a-phone"><input id="a-phone" inputMode="numeric" maxLength={11} placeholder="08000020002" className={field} value={phone} onChange={(e) => { setPhone(e.target.value.replace(/\D/g, "")); setMsg(""); }} /></Row>
      <Button type="submit" className="w-full bg-destructive text-destructive-foreground hover:bg-destructive/90">Buy Airtime</Button>
      {msg && <p role="status" className="text-sm text-muted-foreground">{msg}</p>}
    </form>
  );
}

function RechargePage() {
  const { user } = Route.useRouteContext();
  const { tab } = Route.useSearch();
  const { data } = useSuspenseQuery(accountOptions(user.id));
  const navigate = useNavigate();
  const signOut = async () => { await supabase.auth.signOut(); await navigate({ to: "/auth" }); };
  const navProps = { userName: user.email ?? "AMB User", admin: data.admin, superAdmin: data.superAdmin, onSignOut: signOut };
  const isData = tab === "data";
  return (
    <div className="flex min-h-screen w-full">
      <AppSidebar {...navProps} />
      <div className="min-w-0 flex-1">
        <MobileMenuBar {...navProps} />
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-card px-4 py-4 md:px-8">
          <Button variant="ghost" size="sm" asChild><Link to="/"><ArrowLeft />Dashboard</Link></Button>
          <span className="flex items-center gap-2 text-sm font-semibold"><Wallet className="h-4 w-4 text-primary" />{naira(data.balance)}</span>
        </header>
        <main className="mx-auto max-w-4xl space-y-6 p-4 md:p-8">
          <div className="grid grid-cols-2 gap-3">
            {([["data", "DATA", Wifi, "border-t-recharge-data text-recharge-data"], ["airtime", "AIRTIME", Smartphone, "border-t-destructive text-destructive"]] as const).map(([k, l, I, c]) => (
              <Link key={k} to="/data-airtime" search={{ tab: k }} aria-current={tab === k ? "page" : undefined} className={`rounded-lg border border-t-4 border-border bg-card p-4 text-center ${c} ${tab === k ? "ring-2 ring-ring" : ""}`}>
                <I className="mx-auto h-7 w-7" /><p className="mt-2 text-sm font-bold text-foreground">{l}</p><p className="text-[11px] text-muted-foreground">MTN · GLO · AIRTEL · 9MOBILE</p>
              </Link>
            ))}
          </div>
          <p role="note" className="border-l-4 border-border bg-muted p-3 text-sm text-muted-foreground">Purchases are awaiting supplier setup. No wallet deductions will be made.</p>
          <section className="overflow-hidden border-y border-border bg-card">
            <h1 className={`px-4 py-3 text-sm font-semibold ${isData ? "bg-recharge-data text-primary-foreground" : "bg-destructive text-destructive-foreground"}`}>AMB :: {isData ? "Data Services" : "Airtime Services"}</h1>
            <div className="p-4 sm:p-6">{isData ? <DataForm key="d" /> : <AirtimeForm key="a" />}</div>
          </section>
          <section className="py-4">
            <h2 className="font-semibold">Data & Airtime history</h2>
            <div className="mt-3 space-y-2">
              {data.transactions.map((t) => <div key={t.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 border-b border-border pb-2 text-xs last:border-0"><span className="min-w-0 break-words">{t.service} · {t.description}<br /><span className="text-muted-foreground">{new Date(t.created_at).toLocaleString()}</span></span><b className={t.amount < 0 ? "text-destructive" : "text-success"}>{naira(t.amount)}</b></div>)}
              {data.transactions.length === 0 && <p className="text-xs text-muted-foreground">No data or airtime purchases yet.</p>}
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
