import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useMutation } from "@tanstack/react-query";
import { Sparkles } from "lucide-react";
import { generateBvnGuide } from "@/lib/bvn-guide.functions";
import { ArrowLeft, PencilLine, ChevronRight, List, Search, ShieldCheck, Wallet } from "lucide-react";
import { AppSidebar, MobileMenuBar } from "@/components/app-nav";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { isAdmin, isSuperAdmin, naira } from "@/lib/amb";
import { BVN_MOD_BANKS, BVN_MOD_CATEGORIES, BVN_MOD_INSTRUCTIONS, BVN_SERVICES, BVN_VERIFICATIONS, isValidBvn, type BvnModType } from "@/lib/bvn";
import { usePrices } from "@/lib/prices";
import { ServiceRequestForm } from "@/components/service-request-form";

const accountOptions = (userId: string) => queryOptions({
  queryKey: ["bvn-account", userId],
  queryFn: async () => {
    const [wallet, transactions, admin, superAdmin] = await Promise.all([
      supabase.from("wallets").select("balance").eq("user_id", userId).maybeSingle(),
      supabase.from("transactions").select("*").eq("user_id", userId).ilike("service", "%BVN%").order("created_at", { ascending: false }),
      isAdmin(userId), isSuperAdmin(userId),
    ]);
    if (wallet.error) throw wallet.error;
    if (transactions.error) throw transactions.error;
    return { balance: wallet.data?.balance ?? 0, transactions: transactions.data, admin, superAdmin };
  },
});

export const Route = createFileRoute("/_authenticated/bvn-services")({
  loader: ({ context }) => context.queryClient.ensureQueryData(accountOptions(context.user.id)),
  head: () => ({ meta: [
    { title: "BVN Services — AMB Communication Tech Ltd" },
    { name: "description", content: "BVN verification, modification and retrieval services on your AMB dashboard." },
    { property: "og:title", content: "BVN Services — AMB Communication Tech Ltd" },
    { property: "og:description", content: "Access AMB BVN services and your BVN transaction history." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: BvnPage,
});

function VerificationForm({ option, index }: { option: (typeof BVN_VERIFICATIONS)[number]; index: number }) {
  const [bvn, setBvn] = useState("");
  const [message, setMessage] = useState("");
  const price = usePrices();
  return (
    <section className="overflow-hidden rounded-lg border border-border bg-card">
      <h3 className={`flex items-center gap-2 px-4 py-3 text-sm font-semibold ${index === 0 ? "bg-primary text-primary-foreground" : "bg-brand-deep text-primary-foreground"}`}><ShieldCheck className="h-4 w-4" />{option.name}</h3>
      <form className="space-y-5 p-4 sm:p-6" onSubmit={(event) => {
        event.preventDefault();
        setMessage(isValidBvn(bvn) ? "Verification is not available yet. No wallet charge has been made." : "Enter a valid 11-digit BVN number.");
      }}>
        <div className="border-l-2 border-primary bg-secondary/50 p-4">
          <span className="inline-block rounded-md bg-success/10 px-3 py-1 text-xs font-bold text-success">{naira(price(`BVN:${option.name}`, option.fee))}</span>
          <p className="mt-3 text-sm text-muted-foreground">{option.description}</p>
        </div>
        <div className="space-y-2">
          <label htmlFor={`bvn-${index}`} className="block text-xs font-medium">Your BVN Number <span className="text-destructive">*</span></label>
          <input id={`bvn-${index}`} required inputMode="numeric" autoComplete="off" maxLength={11} placeholder="Enter 11-digit BVN" value={bvn} onChange={(event) => { setBvn(event.target.value); setMessage(""); }} aria-describedby={message ? `bvn-message-${index}` : undefined} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring" />
        </div>
        <Button type="submit" className="bg-success text-primary-foreground hover:bg-success/90">Verify Now <Search /></Button>
        {message && <p id={`bvn-message-${index}`} role="status" className="text-sm text-muted-foreground">{message}</p>}
      </form>
    </section>
  );
}

function ModificationForm() {
  const [type, setType] = useState<BvnModType | "">("");
  const [bank, setBank] = useState("");
  const [category, setCategory] = useState("");
  const [bvn, setBvn] = useState("");
  const [message, setMessage] = useState("");
  const [started, setStarted] = useState(false);
  const markStart = () => { if (!started) { setStarted(true); window.__lovableEvents?.track?.("project.bvn_mod_form_started", {}); } };
  const field = "h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus:outline-hidden focus:ring-2 focus:ring-ring";
  const rawFee = type ? BVN_MOD_CATEGORIES[type].find((c) => c.name === category)?.fee : undefined;
  const price = usePrices();
  const fee = type && rawFee !== undefined ? price(`BVN Mod:${type}:${category}`, rawFee) : undefined;
  return (
    <section className="overflow-hidden rounded-lg border border-border bg-card">
      <h3 className="flex items-center gap-2 px-4 py-3 text-sm font-semibold text-primary-foreground" style={{ background: "linear-gradient(90deg,#f59e0b,#d97706)" }}><PencilLine className="h-4 w-4" />BVN Modification</h3>
      <form className="space-y-5 p-4 sm:p-6" onSubmit={(event) => {
        event.preventDefault();
        if (!type || !category || (type === "BANK BVN" && !bank)) { window.__lovableEvents?.track?.("project.bvn_mod_validation_error", { reason: "missing_selection", bvn_type: type || "none" }); return setMessage("Choose the BVN type, bank and modification category."); }
        if (!isValidBvn(bvn)) { window.__lovableEvents?.track?.("project.bvn_mod_validation_error", { reason: "invalid_bvn", bvn_type: type }); return setMessage("Enter a valid 11-digit BVN number."); }
        window.__lovableEvents?.track?.("project.bvn_mod_submitted", { bvn_type: type, category, bank: bank || "none", fee: fee ?? 0 });
        setMessage("BVN modification is not available yet. No wallet charge has been made.");
      }}>
        {type === "BANK BVN" && <div className="border-l-4 border-amber-500 bg-amber-50 p-4 text-amber-950"><p className="font-semibold">Bank BVN Modification Instructions</p><p className="mt-2 text-xs leading-relaxed">{BVN_MOD_INSTRUCTIONS}</p></div>}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2"><label htmlFor="mod-type" className="block text-xs font-medium">BVN Type</label>
            <select id="mod-type" value={type} onChange={(e) => { markStart(); setType(e.target.value as BvnModType | ""); setCategory(""); setBank(""); setMessage(""); }} className={field}><option value="">Select BVN Type</option>{Object.keys(BVN_MOD_CATEGORIES).map((t) => <option key={t}>{t}</option>)}</select></div>
          <div className="space-y-2"><span className="block text-xs font-medium">Modification Category</span>
            {type === "BANK BVN" && <><label htmlFor="mod-bank" className="block text-xs text-muted-foreground">Available Banks</label><select id="mod-bank" value={bank} onChange={(e) => { setBank(e.target.value); setMessage(""); }} className={field}><option value="">Select bank</option>{BVN_MOD_BANKS.map((b) => <option key={b}>{b}</option>)}</select></>}
            <select aria-label="Modification category" disabled={!type} value={category} onChange={(e) => { markStart(); setCategory(e.target.value); setMessage(""); if (e.target.value) window.__lovableEvents?.track?.("project.bvn_mod_category_selected", { bvn_type: type, category: e.target.value }); }} className={field}><option value="">{type === "CAFE BVN" ? "Choose Cafe BVN Modification Category" : "Choose Bank BVN Modification Category"}</option>{type && BVN_MOD_CATEGORIES[type].map((c) => <option key={c.name} value={c.name}>{c.name} ({naira(c.fee)})</option>)}</select>
          </div>
        </div>
        <div className="space-y-2"><label htmlFor="mod-bvn" className="block text-xs font-medium">BVN Number <span className="text-destructive">*</span></label>
          <input id="mod-bvn" inputMode="numeric" autoComplete="off" maxLength={11} placeholder="Enter 11-digit BVN" value={bvn} onChange={(e) => { markStart(); setBvn(e.target.value); setMessage(""); }} className={field} /></div>
        {fee !== undefined && <p className="text-sm">Fee: <span className="font-bold text-success">{naira(fee)}</span></p>}
        <Button type="submit" className="bg-success text-primary-foreground hover:bg-success/90">Submit Modification</Button>
        {message && <p role="status" className="text-sm text-muted-foreground">{message}</p>}
      </form>
      <CorrectionAssistant type={type} category={category} bank={bank} />
    </section>
  );
}

function CorrectionAssistant({ type, category, bank }: { type: string; category: string; bank: string }) {
  const [description, setDescription] = useState("");
  const run = useServerFn(generateBvnGuide);
  const mutation = useMutation({ mutationFn: () => run({ data: { bvnType: type, category, bank: bank || undefined, description } }) });
  const ready = type && category && description.trim().length >= 10;
  const result = mutation.data;
  return (
    <div className="space-y-4 border-t border-border p-4 sm:p-6">
      <h4 className="flex items-center gap-2 text-sm font-semibold"><Sparkles className="h-4 w-4 text-primary" />Document checklist assistant</h4>
      <p className="text-xs text-muted-foreground">Pick your BVN type and category above, then describe what is wrong and what it should be. Don't include your BVN number. This is free.</p>
      <textarea aria-label="Describe your BVN correction" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={1500} rows={4} placeholder="e.g. My surname is spelt Abubakar on my BVN but Abubakarr on my bank account and NIN." className="w-full rounded-md border border-input bg-background p-3 text-sm focus:outline-hidden focus:ring-2 focus:ring-ring" />
      <Button type="button" disabled={!ready || mutation.isPending} onClick={() => mutation.mutate()}>{mutation.isPending ? "Preparing checklist…" : "Get my checklist"}<Sparkles /></Button>
      {mutation.isError && <p role="alert" className="text-sm text-destructive">Something went wrong. Please try again.</p>}
      {result?.error && <p role="alert" className="text-sm text-destructive">{result.error}</p>}
      {result?.guide && <div className="space-y-4 rounded-md bg-secondary/50 p-4 text-sm">
        <p>{result.guide.summary}</p>
        {result.guide.warnings.length > 0 && <div className="border-l-4 border-destructive pl-3"><p className="font-semibold text-destructive">Please note</p><ul className="mt-1 list-disc space-y-1 pl-5">{result.guide.warnings.map((w) => <li key={w}>{w}</li>)}</ul></div>}
        <div><p className="font-semibold">Documents to prepare</p><ul className="mt-1 list-disc space-y-1 pl-5">{result.guide.documents.map((d) => <li key={d}>{d}</li>)}</ul></div>
        <div><p className="font-semibold">Next steps</p><ol className="mt-1 list-decimal space-y-1 pl-5">{result.guide.steps.map((d) => <li key={d}>{d}</li>)}</ol></div>
        <p className="text-xs text-muted-foreground">AI guidance — confirm with AMB staff before submitting.</p>
      </div>}
    </div>
  );
}

function BvnPage() {
  const { user } = Route.useRouteContext();
  const { data } = useSuspenseQuery(accountOptions(user.id));
  const navigate = useNavigate();
  const [selected, setSelected] = useState<(typeof BVN_SERVICES)[number] | null>(null);
  const [search, setSearch] = useState("");
  const [size, setSize] = useState(10);
  const [page, setPage] = useState(0);
  const rows = data.transactions.filter((row) => `${row.service} ${row.description} ${row.id}`.toLowerCase().includes(search.toLowerCase()));
  const pageCount = Math.max(1, Math.ceil(rows.length / size));
  const currentPage = Math.min(page, pageCount - 1);
  const visible = rows.slice(currentPage * size, (currentPage + 1) * size);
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
          <div><p className="text-xs font-semibold text-primary">AMB COMMUNICATION TECH LTD</p><h1 className="mt-2 text-2xl font-bold">BVN Services</h1></div>
          <section className="border-b border-border pb-6">
            <h2 className="mb-4 flex items-center gap-2 bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground"><ShieldCheck className="h-4 w-4" />BVN SERVICES</h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {BVN_SERVICES.map((name) => <Button key={name} variant="outline" aria-pressed={selected === name} onClick={() => setSelected(name)} className={`h-24 flex-col gap-3 whitespace-normal px-3 text-center text-xs ${selected === name ? "border-primary bg-secondary text-primary" : "bg-card"}`}><ShieldCheck className="text-primary" /><span>{name}</span></Button>)}
            </div>
          </section>
          {!selected ? <section>
            <h2 className="flex items-center gap-2 bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground"><List className="h-4 w-4" />BVN Services Dashboard</h2>
            <p className="mt-5 break-words font-semibold">Hello, {user.email ?? "AMB User"}!</p>
            <div className="mt-5 grid gap-3 sm:grid-cols-2">{BVN_SERVICES.map((name) => <Button key={name} variant="outline" onClick={() => setSelected(name)} className="justify-start bg-card text-xs"><ChevronRight />{name}</Button>)}</div>
          </section> : <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-semibold">{selected}</h2><Button variant="ghost" size="sm" onClick={() => setSelected(null)}><ArrowLeft />All BVN services</Button></div>
            {selected === "BVN Verification" ? BVN_VERIFICATIONS.map((option, index) => <VerificationForm key={option.name} option={option} index={index} />) : selected === "BVN Modification" ? <ModificationForm /> : selected === "BVN Android User" ? <ServiceRequestForm service="BVN Android User" /> : <p role="status" className="border-l-2 border-primary bg-secondary/50 p-4 text-sm text-muted-foreground">{selected} is not available yet. No wallet charge has been made.</p>}
          </section>}
          <section className="border-t border-border pt-6">
            <h2 className="text-center text-lg font-semibold">{selected === "BVN Modification" ? "BVN Modification Transaction History" : selected === "BVN Verification" ? "BVN Verification Transaction History" : "BVN Transaction History"}</h2>
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
              <label className="flex items-center gap-2 text-xs text-muted-foreground"><select aria-label="Entries per page" value={size} onChange={(event) => { setSize(Number(event.target.value)); setPage(0); }} className="rounded-md border border-input bg-card p-2">{[10, 25, 50].map((value) => <option key={value}>{value}</option>)}</select>entries per page</label>
              <label className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground">Search:<input aria-label="Search BVN transactions" value={search} onChange={(event) => { setSearch(event.target.value); setPage(0); }} className="h-9 w-40 rounded-md border border-input bg-card px-2" /></label>
            </div>
            <div className="mt-4 overflow-x-auto"><table className="w-full min-w-[560px] text-left text-xs"><thead className="border-b border-border"><tr>{["S/N", "Service", "Fee / amount", "Date", "Reference", "Details"].map((label) => <th key={label} className="p-3 font-semibold">{label}</th>)}</tr></thead><tbody>{visible.map((row, index) => <tr key={row.id} className="border-b border-border"><td className="p-3">{currentPage * size + index + 1}</td><td className="p-3">{row.service}</td><td className="p-3">{naira(row.amount)}</td><td className="p-3">{new Date(row.created_at).toLocaleDateString()}</td><td className="p-3">{row.id.slice(0, 8)}</td><td className="p-3">{row.description}</td></tr>)}{visible.length === 0 && <tr><td colSpan={6} className="p-8 text-center text-muted-foreground">No BVN transactions found.</td></tr>}</tbody></table></div>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground"><span>Showing {rows.length ? currentPage * size + 1 : 0} to {Math.min((currentPage + 1) * size, rows.length)} of {rows.length} entries</span><div className="flex gap-2"><Button variant="outline" size="sm" disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)}>Previous</Button><Button variant="outline" size="sm" disabled={currentPage + 1 >= pageCount} onClick={() => setPage(currentPage + 1)}>Next</Button></div></div>
          </section>
          <footer className="border-t border-border py-4 text-xs text-muted-foreground">© 2026 AMB Communication Tech Ltd</footer>
        </main>
      </div>
    </div>
  );
}