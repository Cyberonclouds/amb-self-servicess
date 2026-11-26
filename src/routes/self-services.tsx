import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowLeft, ExternalLink, KeyRound, ShieldCheck, Copy } from "lucide-react";
import { load, createWork, useToken, otpFor, PORTALS, SESSION_FEE, type Work } from "@/lib/self-services";

export const Route = createFileRoute("/self-services")({
  head: () => ({ meta: [
    { title: "Self Services Authenticator — AMB Tech" },
    { name: "description", content: "Get a secure six-digit OTP and portal link for CAC and Court Affidavit work." },
    { property: "og:title", content: "Self Services Authenticator — AMB Tech" },
    { property: "og:description", content: "Get a secure six-digit OTP and portal link for CAC and Court Affidavit work." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ]}),
  component: SelfServices,
});

const CAC_TYPES = ["Business Name", "Limited Liability", "NGO", "PLC"];
const btn = "rounded-lg bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground disabled:opacity-50";
const opt = (on: boolean) => `rounded-lg border p-3 text-left text-sm font-semibold ${on ? "border-primary bg-secondary text-primary" : "border-border hover:bg-muted"}`;
const input = "w-full rounded-lg border border-input bg-background px-3 py-3 text-sm";

function fmt(ms: number) {
  if (ms <= 0) return "Expired";
  const d = Math.floor(ms / 864e5), h = Math.floor(ms / 36e5) % 24, m = Math.floor(ms / 6e4) % 60, s = Math.floor(ms / 1e3) % 60;
  return `${d}d ${h}h ${m}m ${s}s`;
}

function SelfServices() {
  const [mode, setMode] = useState<"ask" | "new" | "old" | "auth">("ask");
  const [service, setService] = useState("");
  const [type, setType] = useState("");
  const [name, setName] = useState("");
  const [token, setToken] = useState("");
  const [error, setError] = useState("");
  const [work, setWork] = useState<Work | null>(null);
  const [balance, setBalance] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now());
  useEffect(() => { setBalance(load().balance); const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);

  const submitNew = () => {
    setError("");
    if (!confirm(`₦${SESSION_FEE} will be deducted from your wallet. Continue?`)) return;
    const r = createWork(service, name.trim(), service === "CAC" ? type : undefined);
    setBalance(load().balance);
    if (!r.ok) return setError(r.error);
    setWork(r.work); setMode("auth");
  };
  const submitOld = () => { setError(""); const r = useToken(token); if (!r.ok) return setError(r.error); setWork(r.work); setMode("auth"); };

  const slot = Math.floor(now / 30000);
  const secs = 30 - Math.floor((now / 1000) % 30);

  return (
    <div className="min-h-screen bg-background">
      <header className="flex items-center gap-3 border-b border-border bg-card px-4 py-4 md:px-8">
        <Link to="/" className="text-muted-foreground"><ArrowLeft className="h-5 w-5" /></Link>
        <h1 className="flex-1 text-lg font-bold">Self Services · Authenticator</h1>
        <span className="text-sm font-semibold text-primary">{balance === null ? "" : `₦${balance.toLocaleString()}`}</span>
      </header>
      <main className="mx-auto max-w-xl space-y-4 p-4 md:p-8">
        <div className="flex gap-3 rounded-xl border border-border bg-secondary/50 p-4 text-xs text-accent-foreground">
          <ShieldCheck className="h-5 w-5 shrink-0 text-primary" />
          <p>For your security, all your transactions and activities on this page are being recorded.</p>
        </div>

        {mode === "ask" && (
          <div className="fixed inset-0 z-50 grid place-items-center bg-foreground/50 p-4">
            <div className="w-full max-w-sm rounded-2xl bg-card p-6">
              <h2 className="text-lg font-bold">What would you like to do?</h2>
              <p className="mt-1 text-xs text-muted-foreground">Start a new work (₦{SESSION_FEE}) or continue a previous work with your token.</p>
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
              {["CAC", "Court Affidavit"].map((s) => <button key={s} className={opt(service === s)} onClick={() => { setService(s); setType(""); }}>{s}</button>)}
            </div>
            {service === "CAC" && <>
              <p className="text-sm font-semibold">Type of CAC</p>
              <div className="grid grid-cols-2 gap-3">{CAC_TYPES.map((t) => <button key={t} className={opt(type === t)} onClick={() => setType(t)}>{t}</button>)}</div>
            </>}
            {(service === "Court Affidavit" || type) && <>
              <p className="text-sm font-semibold">{service === "CAC" ? "Company name (first registration name)" : "Name of affidavit"}</p>
              <input className={input} value={name} onChange={(e) => setName(e.target.value)} placeholder={service === "CAC" ? "e.g. Sunrise Ventures" : "e.g. Change of Name"} />
              <button className={`${btn} w-full`} disabled={!name.trim()} onClick={submitNew}>Pay ₦{SESSION_FEE} & get access</button>
            </>}
            {error && <p className="text-sm text-destructive">{error}</p>}
            <button className="text-xs text-muted-foreground" onClick={() => setMode("ask")}>← Back</button>
          </div>
        )}

        {mode === "old" && (
          <div className="space-y-4 rounded-xl border border-border bg-card p-5">
            <p className="text-sm font-semibold">Enter your token</p>
            <input className={input} value={token} onChange={(e) => setToken(e.target.value)} placeholder="AMB-XXXXXX" />
            <button className={`${btn} w-full`} disabled={!token.trim()} onClick={submitOld}>Continue (no charge)</button>
            {error && <p className="text-sm text-destructive">{error}</p>}
            <button className="text-xs text-muted-foreground" onClick={() => setMode("ask")}>← Back</button>
          </div>
        )}

        {mode === "auth" && work && (
          <div className="space-y-4">
            <div className="rounded-xl border border-border bg-card p-5">
              <p className="text-xs text-muted-foreground">{work.service}{work.type ? ` · ${work.type}` : ""}</p>
              <p className="font-semibold">{work.name}</p>
              <p className="mt-4 text-xs text-muted-foreground">Your one-time password</p>
              <p className="text-4xl font-bold tracking-[0.3em] text-primary">{otpFor(work.token, slot)}</p>
              <div className="mt-2 h-1 rounded bg-muted"><div className="h-1 rounded bg-primary" style={{ width: `${(secs / 30) * 100}%` }} /></div>
              <p className="mt-1 text-[11px] text-muted-foreground">New code in {secs}s</p>
              <a href={PORTALS[work.service]} target="_blank" rel="noreferrer" className={`${btn} mt-4 flex items-center justify-center gap-2`}>Open {work.service} portal <ExternalLink className="h-4 w-4" /></a>
            </div>
            <div className="rounded-xl border border-border bg-brand-deep p-5 text-primary-foreground">
              <p className="flex items-center gap-2 text-xs font-semibold"><KeyRound className="h-4 w-4" />YOUR ACCESS TOKEN — keep it safe</p>
              <div className="mt-2 flex items-center gap-3"><p className="text-2xl font-bold tracking-widest text-gold">{work.token}</p><button onClick={() => navigator.clipboard.writeText(work.token)}><Copy className="h-4 w-4" /></button></div>
              <p className="mt-3 text-xs">Expires in: <b>{fmt(work.expiresAt - now)}</b></p>
              <p className="text-xs">Uses left: <b>{work.usesLeft} of 3</b></p>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
