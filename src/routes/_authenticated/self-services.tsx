import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ExternalLink, ShieldCheck, KeyRound } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { usePrices } from "@/lib/prices";
import { CAC_TYPES, SELF_SERVICES, SESSION_FEE as DEFAULT_FEE, countdown, type Access } from "@/lib/amb";
import { EXTENDED_TOKEN_CAC_TYPES, EXTENDED_TOKEN_DAYS, EXTENDED_TOKEN_USES, tokenPolicyFor } from "@/lib/self-services";
import { AuthenticatorCode } from "@/components/authenticator-code";
import { CopyButton } from "@/components/copy-button";
import { PremiumUpgradeCard, UpgradeCard, usePremium, usePremiumUser } from "@/components/community";

export const Route = createFileRoute("/_authenticated/self-services")({
  head: () => ({ meta: [
    { title: "Self Services Authenticator — AMB Tech" },
    { name: "description", content: "Get your authenticator code, login details and portal link for CAC and Court Affidavit work." },
    { property: "og:title", content: "Self Services Authenticator — AMB Tech" },
    { property: "og:description", content: "Get your authenticator code, login details and portal link for CAC and Court Affidavit work." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ]}),
  component: SelfServices,
});

const btn = "rounded-lg bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground disabled:opacity-50";
const opt = (on: boolean) => `rounded-lg border p-3 text-left text-sm font-semibold ${on ? "border-primary bg-secondary text-primary" : "border-border hover:bg-muted"}`;
const input = "w-full rounded-lg border border-input bg-background px-3 py-3 text-sm";

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border border-border p-3">
      <div className="min-w-0"><p className="text-[11px] text-muted-foreground">{label}</p><p className="truncate font-semibold">{value || "Not set yet"}</p></div>
      {value && <CopyButton label={label} value={value} />}
    </div>
  );
}

function SelfServices() {
  const { user } = Route.useRouteContext();
  const premium = usePremium(user.id);
  const premiumUser = usePremiumUser(user.id);
  const staff = useQuery({ queryKey: ["staff", user.id], queryFn: async () => ((await supabase.from("user_roles").select("role").eq("user_id", user.id)).data ?? []).some((r) => r.role === "admin" || r.role === "super_admin") });
  const locked = !premium.isLoading && !premiumUser.isLoading && !staff.isLoading && !premium.data && !premiumUser.data && !staff.data;
  const qc = useQueryClient();
  const price = usePrices();
  const SESSION_FEE = price("Self Services", DEFAULT_FEE);
  const [mode, setMode] = useState<"ask" | "new" | "old" | "auth">("ask");
  const [service, setService] = useState("");
  const [type, setType] = useState("");
  const [name, setName] = useState("");
  const [token, setToken] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [access, setAccess] = useState<Access | null>(null);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const services = useQuery({ queryKey: ["portal-services"], queryFn: async () => {
    const { data } = await supabase.rpc("list_portal_services");
    return data?.length ? data.map((r) => r.service) : [...SELF_SERVICES];
  } });

  const finish = (data: Access[] | null, err: { message: string } | null) => {
    setBusy(false);
    qc.invalidateQueries();
    if (err) return setError(err.message);
    const a = data?.[0];
    if (a) { setAccess(a); setMode("auth"); }
  };
  const submitNew = async () => {
    setError("");
    const policy = tokenPolicyFor(service, type);
    const charge = staff.data ? "Admins have free access." : `₦${SESSION_FEE} will be deducted from your wallet.`;
    if (!confirm(`${charge} Your token will be valid for ${policy.days} days with ${policy.uses} uses. Continue?`)) return;
    setBusy(true);
    const { data, error } = await supabase.rpc("create_work", { _service: service, _type: service === "CAC" ? type : "", _name: name.trim() });
    finish(data as Access[] | null, error);
  };
  const submitOld = async () => {
    setError(""); setBusy(true);
    const { data, error } = await supabase.rpc("use_token", { _token: token });
    finish(data as Access[] | null, error);
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="flex items-center gap-3 border-b border-border bg-card px-4 py-4 md:px-8">
        <Link to="/" aria-label="Back to dashboard" className="text-muted-foreground"><ArrowLeft className="h-5 w-5" /></Link>
        <h1 className="flex-1 text-lg font-bold">Self Services · Authenticator</h1>
      </header>
      <main className="mx-auto max-w-xl space-y-4 p-4 md:p-8">
        <div className="flex gap-3 rounded-xl border border-border bg-secondary/50 p-4 text-xs text-accent-foreground">
          <ShieldCheck className="h-5 w-5 shrink-0 text-primary" />
          <div className="space-y-3 leading-relaxed">
            <p>For your security, all your transactions and activities on this page are being recorded.</p>
            <p><strong>Main Rules:</strong> All transaction tasks are recorded on the CAC dashboard and the AMB dashboard, where the Super Admin can view all transaction records. If you use a previous token to apply for new work, the AMB dashboard cannot record that transaction task. We need all transactions recorded on both the CAC and AMB dashboards. In that case, contact the support channel to make a complaint. If no case is found, the Super Admin will delete that transaction task from the CAC dashboard after 24 hours. Please follow these rules to avoid losing your RRR payment.</p>
          </div>
        </div>

        {locked && (
          <div className="space-y-3">
            <p className="rounded-lg bg-muted px-3 py-2 text-sm">
              Self Services is for Silver agents and Premium Users. Upgrade below to get access —
              Premium Users also unlock E-pin Print.
            </p>
            <UpgradeCard />
            <PremiumUpgradeCard silver={false} />
          </div>
        )}
        {mode === "ask" && !locked && !premium.isLoading && !premiumUser.isLoading && (
          <div className="fixed inset-0 z-50 grid place-items-center bg-foreground/50 p-4">
            <div className="w-full max-w-sm rounded-2xl bg-card p-6">
              <h2 className="text-lg font-bold">What would you like to do?</h2>
              <p className="mt-1 text-xs text-muted-foreground">Start a new work (₦{SESSION_FEE}) or continue a previous work with your token from your dashboard.</p>
              <p className="mt-2 text-[11px] text-muted-foreground">
                Tokens last 4 days with 3 uses. CAC {EXTENDED_TOKEN_CAC_TYPES.join(", ")} tokens last {EXTENDED_TOKEN_DAYS} days with {EXTENDED_TOKEN_USES} uses.
              </p>
              <div className="mt-5 grid gap-3">
                <button className={btn} onClick={() => setMode("new")}>New work</button>
                <button className="rounded-lg border border-border px-4 py-3 text-sm font-semibold" onClick={() => setMode("old")}>Previous work</button>
              </div>
            </div>
          </div>
        )}

        {mode === "new" && (
          <div className="space-y-4 rounded-xl border border-border bg-card p-5">
            <p className="text-sm font-semibold">Select service</p>
            <div className="grid grid-cols-2 gap-3">
              {(services.data ?? SELF_SERVICES).map((s) => <button key={s} className={opt(service === s)} onClick={() => { setService(s); setType(""); }}>{s}</button>)}
            </div>
            {service === "CAC" && <>
              <p className="text-sm font-semibold">Type of CAC</p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">{CAC_TYPES.map((t) => <button key={t} className={opt(type === t)} onClick={() => setType(t)}>{t}</button>)}</div>
              {type && (
                <p className="text-xs text-muted-foreground">
                  Token validity: <b>{tokenPolicyFor(service, type).days} days</b> · Uses:{" "}
                  <b>{tokenPolicyFor(service, type).uses}</b>
                </p>
              )}
            </>}
            {service && (service !== "CAC" || type) && <>
              <p className="text-sm font-semibold">{service === "CAC" ? "Company name (first registration name)" : service === "Court Affidavit" ? "Name of affidavit" : "Name of work"}</p>
              <input className={input} value={name} onChange={(e) => setName(e.target.value)} placeholder={service === "CAC" ? "e.g. Sunrise Ventures" : service === "Court Affidavit" ? "e.g. Change of Name" : "e.g. John Musa"} />
              <button className={`${btn} w-full`} disabled={!name.trim() || busy} onClick={submitNew}>Pay ₦{SESSION_FEE} & get access</button>
            </>}
            {error && <p className="text-sm text-destructive">{error}</p>}
            <button className="text-xs text-muted-foreground" onClick={() => { setMode("ask"); setError(""); }}>← Back</button>
          </div>
        )}

        {mode === "old" && (
          <div className="space-y-4 rounded-xl border border-border bg-card p-5">
            <p className="text-sm font-semibold">Enter your token</p>
            <p className="text-xs text-muted-foreground">You can find your tokens on your dashboard under "My access tokens".</p>
            <input className={input} value={token} onChange={(e) => setToken(e.target.value)} placeholder="AMB-XXXXXX" />
            <button className={`${btn} w-full`} disabled={!token.trim() || busy} onClick={submitOld}>Continue (no charge)</button>
            {error && <p className="text-sm text-destructive">{error}</p>}
            <button className="text-xs text-muted-foreground" onClick={() => { setMode("ask"); setError(""); }}>← Back</button>
          </div>
        )}

        {mode === "auth" && access && (
          <div className="space-y-3 rounded-xl border border-border bg-card p-5">
            <p className="text-xs text-muted-foreground">{access.service}{access.type ? ` · ${access.type}` : ""}</p>
            <p className="font-semibold">{access.name}</p>
            <p className="text-xs text-muted-foreground">
              Expires in: <b>{countdown(new Date(access.expires_at).getTime() - now)}</b> · Uses left:{" "}
              <b>
                {access.uses_left} of {tokenPolicyFor(access.service, access.type).uses}
              </b>
            </p>
            <Field label="Token code" value={access.token} />
            <AuthenticatorCode token={access.token} />
            <Field label="Username" value={access.username} />
            <Field label="Password" value={access.password} />
            {access.url
              ? <a href={access.url} target="_blank" rel="noreferrer" className={`${btn} flex items-center justify-center gap-2`}>Open {access.service} portal <ExternalLink className="h-4 w-4" /></a>
              : <p className="text-sm text-muted-foreground">The portal link has not been added yet.</p>}
            <p className="flex items-center gap-2 rounded-lg bg-secondary/50 p-3 text-xs text-accent-foreground"><KeyRound className="h-4 w-4 shrink-0 text-primary" />Your access token is saved on your dashboard.</p>
          </div>
        )}
      </main>
    </div>
  );
}
