import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import logo from "@/assets/amb-logo.png.asset.json";

export const Route = createFileRoute("/auth")({
  head: () => ({ meta: [
    { title: "Sign in — AMB Tech" },
    { name: "description", content: "Sign in to your AMB Tech dashboard." },
    { property: "og:title", content: "Sign in — AMB Tech" },
    { property: "og:description", content: "Sign in to your AMB Tech dashboard." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ]}),
  component: AuthPage,
});

const input = "w-full rounded-lg border border-input bg-background px-3 py-3 text-sm";

// Demo account created in the backend so the app can be tried without signing up.
const DEMO = { email: "demo@ambtech.com", password: "AmbTech2026!Demo" };

function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const useDemo = () => {
    setMode("in");
    setMsg("");
    setEmail(DEMO.email);
    setPassword(DEMO.password);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setMsg(""); setBusy(true);
    if (mode === "in") {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      setBusy(false);
      if (error) return setMsg(error.message);
      navigate({ to: "/" });
    } else {
      const { data, error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin } });
      setBusy(false);
      if (error) return setMsg(error.message);
      if (data.session) navigate({ to: "/" });
      else setMsg("Check your email to confirm your account, then sign in.");
    }
  };

  return (
    <div className="grid min-h-screen place-items-center bg-background p-4">
      <form onSubmit={submit} className="w-full max-w-sm space-y-4 rounded-2xl border border-border bg-card p-6">
        <div className="flex items-center gap-3"><img src={logo.url} alt="AMB Tech logo" className="h-10 w-10 rounded" /><p className="text-lg font-bold text-brand-deep">AMB TECH</p></div>
        <h1 className="text-xl font-bold">{mode === "in" ? "Sign in" : "Create account"}</h1>
        <input className={input} type="email" required placeholder="Email" aria-label="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <input className={input} type="password" required minLength={6} placeholder="Password" aria-label="Password" value={password} onChange={(e) => setPassword(e.target.value)} />
        <button disabled={busy} className="w-full rounded-lg bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground disabled:opacity-50">{mode === "in" ? "Sign in" : "Create account"}</button>
        {msg && <p className="text-sm text-muted-foreground">{msg}</p>}
        <button type="button" onClick={useDemo} className="w-full rounded-lg border border-dashed border-primary/50 bg-primary/5 px-4 py-3 text-sm font-medium text-primary">
          Use demo account
        </button>
        <button type="button" className="text-xs text-primary" onClick={() => { setMode(mode === "in" ? "up" : "in"); setMsg(""); }}>
          {mode === "in" ? "No account? Create one" : "Have an account? Sign in"}
        </button>
      </form>
    </div>
  );
}
