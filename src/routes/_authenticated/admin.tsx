import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Plus, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { isAdmin, naira } from "@/lib/amb";
import { Button } from "@/components/ui/button";
import { isValidAuthenticatorKey, normalizeAuthenticatorKey } from "@/lib/self-services";
import { DashboardNews } from "@/components/dashboard-news";
import { StaffCommunity } from "@/components/community";
import { ServiceRequestsManager } from "@/components/service-requests-manager";
import { WalletDepositManager } from "@/components/wallet-deposits";

export const Route = createFileRoute("/_authenticated/admin")({
  beforeLoad: async ({ context }) => { if (!(await isAdmin(context.user.id))) throw redirect({ to: "/" }); },
  head: () => ({ meta: [
    { title: "Admin — AMB Tech" },
    { name: "description", content: "Manage authenticator portals and view all transactions." },
    { property: "og:title", content: "Admin — AMB Tech" },
    { property: "og:description", content: "Manage authenticator portals and view all transactions." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ]}),
  component: Admin,
});

type Portal = { service: string; url: string; otp_code: string; username: string; password: string };
const input = "w-full rounded-lg border border-input bg-background px-3 py-2 text-sm";

function PortalForm({ p }: { p: Portal }) {
  const qc = useQueryClient();
  const [f, setF] = useState(p);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => setF(p), [p]);
  const save = async () => {
    setMsg("");
    if (f.otp_code.trim() && !isValidAuthenticatorKey(f.otp_code)) {
      setMsg("Enter a valid authenticator secret key, not a six-digit code.");
      return;
    }
    setBusy(true);
    const { error } = await supabase.from("portals").update({ url: f.url, otp_code: normalizeAuthenticatorKey(f.otp_code), username: f.username, password: f.password, updated_at: new Date().toISOString() }).eq("service", p.service);
    setBusy(false);
    setMsg(error ? error.message : "Saved");
    qc.invalidateQueries({ queryKey: ["portals"] });
    qc.invalidateQueries({ queryKey: ["portal-services"] });
  };
  const remove = async () => {
    if (
      !confirm(
        `Remove ${p.service} from Self Services? Customers will no longer be able to start new ${p.service} work.`,
      )
    )
      return;
    setBusy(true);
    setMsg("");
    const { error } = await supabase.from("portals").delete().eq("service", p.service);
    setBusy(false);
    if (error) return setMsg(error.message);
    qc.invalidateQueries({ queryKey: ["portals"] });
    qc.invalidateQueries({ queryKey: ["portal-services"] });
  };
  const row = (k: keyof Omit<Portal, "service">, label: string) => (
    <label className="block text-xs font-semibold">{label}<input type={k === "otp_code" || k === "password" ? "password" : "text"} autoComplete="off" spellCheck={false} className={`${input} mt-1`} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></label>
  );
  return (
    <div className="space-y-3 rounded-xl border border-border bg-card p-5">
      <div className="flex items-center justify-between gap-3">
        <p className="font-semibold">{p.service}</p>
        <Button variant="destructive" size="sm" disabled={busy} onClick={remove}>
          <Trash2 />
          Remove
        </Button>
      </div>
      {row("url", "Website link")}{row("otp_code", "Authenticator secret key")}{row("username", "Username")}{row("password", "Password")}
      <Button disabled={busy} onClick={save}>Save {p.service}</Button>
      {msg && <p className="text-xs text-muted-foreground">{msg}</p>}
    </div>
  );
}

function NewPortalForm({ onDone }: { onDone: () => void }) {
  const qc = useQueryClient();
  const [f, setF] = useState<Portal>({ service: "", url: "", otp_code: "", username: "", password: "" });
  const [msg, setMsg] = useState("");
  const save = async () => {
    setMsg("");
    if (!f.service.trim()) return setMsg("Enter a website name.");
    if (f.otp_code.trim() && !isValidAuthenticatorKey(f.otp_code)) return setMsg("Enter a valid authenticator secret key, not a six-digit code.");
    const { error } = await supabase.from("portals").insert({ service: f.service.trim(), url: f.url.trim(), otp_code: normalizeAuthenticatorKey(f.otp_code), username: f.username, password: f.password });
    if (error) return setMsg(error.code === "23505" ? "A website with this name already exists." : error.message);
    qc.invalidateQueries({ queryKey: ["portals"] });
    qc.invalidateQueries({ queryKey: ["portal-services"] });
    onDone();
  };
  const row = (k: keyof Portal, label: string) => (
    <label className="block text-xs font-semibold">{label}<input type={k === "otp_code" || k === "password" ? "password" : "text"} autoComplete="off" spellCheck={false} className={`${input} mt-1`} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></label>
  );
  return (
    <div className="space-y-3 rounded-xl border-2 border-dashed border-primary bg-card p-5">
      <p className="font-semibold">New website</p>
      {row("service", "Website name")}{row("url", "Website link")}{row("otp_code", "Authenticator secret key")}{row("username", "Username")}{row("password", "Password")}
      <div className="flex gap-2"><Button onClick={save}>Add website</Button><Button variant="outline" onClick={onDone}>Cancel</Button></div>
      {msg && <p className="text-xs text-destructive">{msg}</p>}
    </div>
  );
}

function Admin() {
  const [adding, setAdding] = useState(false);
  const portals = useQuery({ queryKey: ["portals"], queryFn: async () => (await supabase.from("portals").select("*").order("service")).data ?? [] });
  const txns = useQuery({ queryKey: ["all-transactions"], queryFn: async () => (await supabase.from("transactions").select("*").order("created_at", { ascending: false }).limit(200)).data ?? [] });
  return (
    <div className="min-h-screen bg-background">
      <header className="flex items-center gap-3 border-b border-border bg-card px-4 py-4 md:px-8">
        <Link to="/" aria-label="Back to dashboard" className="text-muted-foreground"><ArrowLeft className="h-5 w-5" /></Link>
        <h1 className="text-lg font-bold">Admin dashboard</h1>
      </header>
      <main className="mx-auto max-w-5xl space-y-6 p-4 md:p-8">
        <DashboardNews manage />
        <StaffCommunity />
        <WalletDepositManager />
        <ServiceRequestsManager />
        <section><div className="mb-3 flex items-center justify-between gap-3"><h2 className="text-lg font-semibold">Authenticator portals</h2>
            <Button size="icon" aria-label="Add another website" onClick={() => setAdding(true)} disabled={adding}><Plus className="h-5 w-5" /></Button></div>
          <div className="grid gap-4 md:grid-cols-2">{adding && <NewPortalForm onDone={() => setAdding(false)} />}{portals.data?.map((p) => <PortalForm key={p.service} p={p} />)}</div>
        </section>
        <section className="rounded-xl border border-border bg-card p-5"><h2 className="text-lg font-semibold">All transactions</h2>
          <div className="mt-3 overflow-x-auto"><table className="w-full text-left text-xs">
            <thead className="text-muted-foreground"><tr><th className="py-2">Date</th><th>User</th><th>Service</th><th>Details</th><th className="text-right">Fee</th></tr></thead>
            <tbody>{txns.data?.map((t) => <tr key={t.id} className="border-t border-border"><td className="py-2 pr-3">{new Date(t.created_at).toLocaleString()}</td><td className="pr-3">{t.user_email}</td><td className="pr-3 font-semibold">{t.service}</td><td className="pr-3">{t.description}</td><td className="text-right">{naira(t.amount)}</td></tr>)}</tbody>
          </table></div>
        </section>
      </main>
    </div>
  );
}
