import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { ArrowLeft, Fingerprint, IdCard, Phone, Send, Users, Wallet } from "lucide-react";
import { AppSidebar, MobileMenuBar } from "@/components/app-nav";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { isAdmin, isSuperAdmin, naira } from "@/lib/amb";
import { usePrices } from "@/lib/prices";
import { NIN_IPE_FEE, NIN_MODIFICATIONS, NIN_PERSONALIZATION_FEE, NIN_SERVICES, NIN_VALIDATION_PURPOSES, NIN_VERIFY_BY_NIN, NIN_VERIFY_BY_PHONE, NIN_VERIFY_DEMOGRAPHIC_FEE, batchLines, isValidNin, isValidPhone, isValidTrackingId, type NinService } from "@/lib/nin";

const accountOptions = (userId: string) => queryOptions({
  queryKey: ["nin-account", userId],
  queryFn: async () => {
    const [wallet, transactions, admin, superAdmin] = await Promise.all([
      supabase.from("wallets").select("balance").eq("user_id", userId).maybeSingle(),
      supabase.from("transactions").select("*").eq("user_id", userId).ilike("service", "%NIN%").order("created_at", { ascending: false }),
      isAdmin(userId), isSuperAdmin(userId),
    ]);
    if (wallet.error) throw wallet.error;
    if (transactions.error) throw transactions.error;
    return { balance: wallet.data?.balance ?? 0, transactions: transactions.data, admin, superAdmin };
  },
});

export const Route = createFileRoute("/_authenticated/nin-services")({
  loader: ({ context }) => context.queryClient.ensureQueryData(accountOptions(context.user.id)),
  head: () => ({ meta: [
    { title: "NIN Services — AMB Communication Tech Ltd" },
    { name: "description", content: "NIN verification, modification, IPE, validation and personalization on your AMB dashboard." },
    { property: "og:title", content: "NIN Services — AMB Communication Tech Ltd" },
    { property: "og:description", content: "Access AMB NIN services and your NIN transaction history." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: NinPage,
});

const NOT_READY = "This service is not available yet. No wallet charge has been made.";
const field = "h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus:outline-hidden focus:ring-2 focus:ring-ring";

function Panel({ title, icon, tone = "navy", children }: { title: string; icon: ReactNode; tone?: "navy" | "orange" | undefined; children: ReactNode }) {
  return (
    <section className="overflow-hidden rounded-lg border border-border bg-card">
      <h3 className="flex items-center gap-2 px-4 py-3 text-sm font-semibold text-white" style={{ background: tone === "orange" ? "linear-gradient(90deg,#c2410c,#f59e0b)" : "linear-gradient(90deg,#0f172a,#1e3a8a,#2563eb)" }}>{icon}{title}</h3>
      <div className="space-y-5 p-4 sm:p-6">{children}</div>
    </section>
  );
}
function Note({ children }: { children: ReactNode }) { return <div className="border-l-4 border-primary bg-secondary/50 p-3 text-xs text-muted-foreground">{children}</div>; }
function Status({ text }: { text: string }) { return text ? <p role="status" className="text-sm text-muted-foreground">{text}</p> : null; }

function SingleInput({ id, label, fee, note, placeholder, button, check, error, tone }: { id: string; label: string; fee: number; note: string; placeholder: string; button: string; check: (v: string) => boolean; error: string; tone: "blue" | "orange" }) {
  const [value, setValue] = useState(""); const [msg, setMsg] = useState("");
  return (
    <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); setMsg(check(value.trim()) ? NOT_READY : error); }}>
      <Note><p className="font-semibold text-foreground">{label}</p><p>Cost: {naira(fee)}</p>{note && <p className="mt-1">{note}</p>}</Note>
      <input id={id} aria-label={`${label} ${placeholder}`} inputMode="numeric" maxLength={11} placeholder={placeholder} value={value} onChange={(e) => { setValue(e.target.value); setMsg(""); }} className={field} />
      <Button type="submit" className={`w-full text-white ${tone === "orange" ? "bg-amber-500 hover:bg-amber-500/90" : "bg-blue-600 hover:bg-blue-600/90"}`}>{button}</Button>
      <Status text={msg} />
    </form>
  );
}

function Verification() {
  const price = usePrices();
  const [first, setFirst] = useState(""); const [last, setLast] = useState(""); const [gender, setGender] = useState(""); const [dob, setDob] = useState(""); const [msg, setMsg] = useState("");
  return <>
    <Panel title="Verification With NIN No." icon={<IdCard className="h-4 w-4" />}>
      {NIN_VERIFY_BY_NIN.map((v, i) => <SingleInput key={v.name} id={`nin-v${i}`} label={v.name} fee={price(`NIN by NIN:${v.name}`, v.fee)} note={v.note} placeholder="NIN Number" button="Verify With NIN Now" check={isValidNin} error="Enter a valid 11-digit NIN." tone="blue" />)}
    </Panel>
    <Panel title="Verification With Phone No." icon={<Phone className="h-4 w-4" />} tone="orange">
      {NIN_VERIFY_BY_PHONE.map((v, i) => <SingleInput key={v.name} id={`phone-v${i}`} label={v.name} fee={price(`NIN by phone:${v.name}`, v.fee)} note={v.note} placeholder="Phone Number" button="Verify with Phone No. Now" check={isValidPhone} error="Enter a valid 11-digit phone number starting with 0." tone="orange" />)}
    </Panel>
    <Panel title="Verification With Demographic Info" icon={<Users className="h-4 w-4" />}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); setMsg(first.trim() && last.trim() && gender && dob ? NOT_READY : "Fill in first name, last name, gender and date of birth."); }}>
        <Note><p className="font-semibold text-foreground">Version 1</p><p>Cost: {naira(price("NIN demographic", NIN_VERIFY_DEMOGRAPHIC_FEE))}</p><p className="mt-1">Returns the full name, date of birth and other details of the supplied demographic info if valid.</p></Note>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="space-y-1 text-xs font-medium">First Name *<input value={first} onChange={(e) => setFirst(e.target.value)} placeholder="First Name" className={field} /></label>
          <label className="space-y-1 text-xs font-medium">Last Name *<input value={last} onChange={(e) => setLast(e.target.value)} placeholder="Last Name" className={field} /></label>
          <label className="space-y-1 text-xs font-medium">Gender *<select value={gender} onChange={(e) => setGender(e.target.value)} className={field}><option value="">Select Gender</option><option>Male</option><option>Female</option></select></label>
          <label className="space-y-1 text-xs font-medium">Date Of Birth *<input type="date" value={dob} onChange={(e) => setDob(e.target.value)} className={field} /></label>
        </div>
        <Button type="submit" className="w-full bg-amber-500 text-white hover:bg-amber-500/90">Verify with Demographic Info Now</Button>
        <Status text={msg} />
      </form>
    </Panel>
  </>;
}

function Modification() {
  const price = usePrices();
  const [nin, setNin] = useState(""); const [type, setType] = useState(""); const [msg, setMsg] = useState("");
  return <Panel title="NIN Modification" icon={<IdCard className="h-4 w-4" />}>
    <Note><p className="font-semibold text-foreground">Instruction</p>If you are submitting a name or other modification, please type all the names — first name, last name and middle name — accordingly. Thanks.</Note>
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); setMsg(!type ? "Select a modification type." : !isValidNin(nin) ? "Enter a valid 11-digit NIN." : NOT_READY); }}>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="space-y-1 text-xs font-medium">NIN Number<input inputMode="numeric" maxLength={11} value={nin} onChange={(e) => { setNin(e.target.value); setMsg(""); }} className={field} /></label>
        <label className="space-y-1 text-xs font-medium">Modification Type<select value={type} onChange={(e) => { setType(e.target.value); setMsg(""); }} className={field}><option value="">Select Modification Type</option>{NIN_MODIFICATIONS.map((m) => <option key={m.name} value={m.name}>{m.name} ({naira(price(`NIN Mod:${m.name}`, m.fee))})</option>)}</select></label>
      </div>
      <Button type="submit" className="bg-success text-white hover:bg-success/90">Process</Button>
      <Status text={msg} />
    </form>
  </Panel>;
}

function Batch({ title, tone, instruction, label, children, extraOk, extraError }: { title: string; tone?: "orange" | undefined; instruction: string; label: string; children?: ReactNode; extraOk: boolean; extraError: string }) {
  const [lines, setLines] = useState(""); const [msg, setMsg] = useState("");
  return <Panel title={title} icon={<Fingerprint className="h-4 w-4" />} tone={tone}>
    <Note><span className="font-semibold text-foreground">Instruction: </span>{instruction}</Note>
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); setMsg(batchLines(lines).length === 0 ? `Enter at least one value in ${label}.` : !extraOk ? extraError : NOT_READY); }}>
      <label className="block space-y-1 text-xs font-medium">{label}<textarea rows={5} value={lines} onChange={(e) => { setLines(e.target.value); setMsg(""); }} placeholder="Enter one value per line" className="w-full rounded-md border border-input bg-background p-3 text-sm focus:outline-hidden focus:ring-2 focus:ring-ring" /></label>
      {children}
      <Button type="submit" className="bg-blue-600 text-white hover:bg-blue-600/90">Submit Batch</Button>
      <Status text={msg} />
    </form>
  </Panel>;
}

function Validation() {
  const price = usePrices();
  const [purpose, setPurpose] = useState("");
  return <Batch title="Instant NIN Validation" tone="orange" label="Enter NINs (One per line)" extraOk={!!purpose} extraError="Select a purpose."
    instruction="After submitting your NIN it will be processed immediately. You will receive an email notification once it is processed — copy the reference number from it and track it from the menu. Some NINs take more than 24 hours to be validated.">
    <label className="block space-y-1 text-xs font-medium">Purpose<select value={purpose} onChange={(e) => setPurpose(e.target.value)} className={field}><option value="">Select Purpose</option>{NIN_VALIDATION_PURPOSES.map((p) => <option key={p.name} value={p.name}>{p.name} ({naira(price(`NIN Validation:${p.name}`, p.fee))}) Each</option>)}</select></label>
  </Batch>;
}

function Personalization() {
  const price = usePrices();
  const [id, setId] = useState(""); const [msg, setMsg] = useState("");
  return <Panel title="Personalization V1" icon={<IdCard className="h-4 w-4" />}>
    <span className="inline-block rounded-md bg-secondary px-3 py-1 text-xs font-bold text-primary">Cost: {naira(price("NIN Personalization", NIN_PERSONALIZATION_FEE))}</span>
    <Note>Type your tracking ID to get your NIN or print the long slip. If the result is not instant, re-query the transaction from the list below. Thanks.</Note>
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); setMsg(isValidTrackingId(id.trim()) ? NOT_READY : "Enter a 15-character tracking ID (letters and numbers only)."); }}>
      <label className="block space-y-1 text-xs font-medium">Tracking ID (15 alphanumeric characters)<input maxLength={15} value={id} onChange={(e) => { setId(e.target.value); setMsg(""); }} placeholder="e.g. aser122wertyuio" className={field} /></label>
      <Button type="submit" className="w-full bg-emerald-600 text-white hover:bg-emerald-600/90">Process Personalization <Send /></Button>
      <Status text={msg} />
    </form>
  </Panel>;
}

const HISTORY_TITLE: Record<NinService, string> = {
  "NIN Verification": "NIN Verification Transaction History", "NIN Modification": "NIN Modification Transaction History",
  "NIN Instant IPE": "IPE Instant Transaction History", "Instant NIN Validation": "Instant Validation Transaction History",
  "Personalization [New]": "Personalization Transaction History",
};

function NinPage() {
  const price = usePrices();
  const { user } = Route.useRouteContext();
  const { data } = useSuspenseQuery(accountOptions(user.id));
  const navigate = useNavigate();
  const [selected, setSelected] = useState<NinService | null>(null);
  const [ipeType] = useState("NIN Instant IPE");
  const [search, setSearch] = useState("");
  const rows = data.transactions.filter((r) => `${r.service} ${r.description} ${r.id}`.toLowerCase().includes(search.toLowerCase()));
  const signOut = async () => { await supabase.auth.signOut(); await navigate({ to: "/auth" }); };
  const navProps = { userName: user.email ?? "AMB User", admin: data.admin, superAdmin: data.superAdmin, onSignOut: signOut };
  return (
    <div className="flex min-h-screen w-full">
      <AppSidebar {...navProps} />
      <div className="min-w-0 flex-1">
        <MobileMenuBar {...navProps} />
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-card px-4 py-4 md:px-8">
          <Button variant="ghost" size="sm" asChild><Link to="/"><ArrowLeft />Dashboard</Link></Button>
          <span className="flex items-center gap-2 text-sm font-semibold"><Wallet className="h-4 w-4 text-primary" />{naira(data.balance)}</span>
        </header>
        <main className="mx-auto max-w-6xl space-y-7 p-4 md:p-8">
          <section className="overflow-hidden rounded-lg border border-border bg-card">
            <h1 className="flex items-center gap-2 px-4 py-3 text-sm font-semibold text-white" style={{ background: "linear-gradient(90deg,#0f172a,#1e3a8a,#2563eb)" }}><IdCard className="h-4 w-4" />NIN SERVICES</h1>
            <p className="p-6 text-center text-xs font-semibold text-destructive">SELECT A SERVICE BELOW</p>
          </section>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {NIN_SERVICES.map((name) => <Button key={name} variant="outline" aria-pressed={selected === name} onClick={() => setSelected(name)} className={`h-24 flex-col gap-3 whitespace-normal px-3 text-center text-xs ${selected === name ? "border-primary bg-secondary text-primary" : "bg-card"}`}><Fingerprint className="text-emerald-600" /><span>{name}</span></Button>)}
          </div>
          {!selected && <Panel title="NIN SERVICES PAGE" icon={null} tone="orange"><p className="break-words text-center font-semibold">Hi {user.email ?? "AMB User"}, welcome to AMB NIN Services!</p><p className="text-center text-xs text-muted-foreground">Please select a service option above to proceed.</p></Panel>}
          {selected && <div className="flex justify-end"><Button variant="ghost" size="sm" onClick={() => setSelected(null)}><ArrowLeft />All NIN services</Button></div>}
          {selected === "NIN Verification" && <Verification />}
          {selected === "NIN Modification" && <Modification />}
          {selected === "NIN Instant IPE" && <Batch title="NIN Instant IPE" label="Tracking IDs (One per line)" extraOk={!!ipeType} extraError="" instruction="Instant IPE takes 10 to 30 minutes to be processed. An unsuccessful status means the IPE is receiving attention — do not panic.">
            <label className="block space-y-1 text-xs font-medium">IPE Type<select className={field} defaultValue="ipe"><option value="ipe">NIN Instant IPE ({naira(price("NIN IPE", NIN_IPE_FEE))} Each)</option></select></label>
          </Batch>}
          {selected === "Instant NIN Validation" && <Validation />}
          {selected === "Personalization [New]" && <Personalization />}
          <section className="rounded-lg border border-border bg-card p-4">
            <h2 className="text-center text-lg font-semibold uppercase">{selected ? HISTORY_TITLE[selected] : "Transaction History"}</h2>
            <div className="mt-4 flex justify-end"><label className="flex items-center gap-2 text-xs text-muted-foreground">Search:<input aria-label="Search NIN transactions" value={search} onChange={(e) => setSearch(e.target.value)} className="h-9 w-40 rounded-md border border-input bg-card px-2" /></label></div>
            <div className="mt-4 overflow-x-auto"><table className="w-full min-w-[560px] text-left text-xs"><thead className="border-b border-border"><tr>{["S/N", "Service", "Fee / amount", "Date", "Reference", "Details"].map((l) => <th key={l} className="p-3 font-semibold">{l}</th>)}</tr></thead><tbody>{rows.map((r, i) => <tr key={r.id} className="border-b border-border"><td className="p-3">{i + 1}</td><td className="p-3">{r.service}</td><td className="p-3">{naira(r.amount)}</td><td className="p-3">{new Date(r.created_at).toLocaleDateString()}</td><td className="p-3">{r.id.slice(0, 8)}</td><td className="p-3">{r.description}</td></tr>)}{rows.length === 0 && <tr><td colSpan={6} className="p-8 text-center text-muted-foreground">No data available in table</td></tr>}</tbody></table></div>
          </section>
          <footer className="border-t border-border py-4 text-xs text-muted-foreground">© 2026 AMB Communication Tech Ltd</footer>
        </main>
      </div>
    </div>
  );
}
