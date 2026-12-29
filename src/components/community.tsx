import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Crown, Gem, MessageSquare, Users } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import {
  PREMIUM_SWITCH_FEE,
  PREMIUM_UPGRADE_FEE,
  SILVER_FEE,
} from "@/lib/membership";
import { usePrices } from "@/lib/prices";
import { becomePremiumUser, fetchPremiumUser } from "@/lib/wallet";

export const PREMIUM_FEE = SILVER_FEE;

export function usePremium(userId: string) {
  return useQuery({ queryKey: ["premium", userId], queryFn: async () => (await supabase.from("wallets").select("premium").eq("user_id", userId).maybeSingle()).data?.premium ?? false });
}

export function usePremiumUser(userId: string) {
  return useQuery({ queryKey: ["premium-user", userId], queryFn: () => fetchPremiumUser(userId) });
}

export function useWhatsAppLink() {
  return useQuery({ queryKey: ["whatsapp-link"], queryFn: async () => (await supabase.from("app_settings").select("value").eq("key", "whatsapp_group").maybeSingle()).data?.value ?? "" });
}

export function SilverBadge() {
  return <span className="silver-shine inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold"><Crown className="h-3 w-3" />SILVER AGENT</span>;
}

export function PremiumBadge() {
  return <span className="inline-flex items-center gap-1 rounded-full border border-gold/60 bg-brand-deep px-2 py-0.5 text-[10px] font-bold text-gold"><Gem className="h-3 w-3" />PREMIUM USER</span>;
}

export function UpgradeCard({ onDone }: { onDone?: () => void }) {
  const qc = useQueryClient();
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const price = usePrices();
  const PREMIUM_FEE = price("Silver membership", SILVER_FEE);
  const work = price("Self Services", 500);
  const upgrade = async () => {
    if (!confirm(`With your permission, ₦${PREMIUM_FEE.toLocaleString()} will be deducted once from your wallet to become a Silver agent. New Self Services work costs ₦${work.toLocaleString()}. Continue?`)) return;
    setBusy(true); setMsg("");
    const { error } = await supabase.rpc("become_premium");
    setBusy(false);
    setMsg(error ? error.message : "You are now a Silver agent!");
    qc.invalidateQueries();
    if (!error) onDone?.();
  };
  return (
    <div className="rounded-xl border border-gold/40 bg-gold/10 p-5">
      <p className="flex items-center gap-2 font-semibold"><Crown className="h-4 w-4 text-silver-foreground" />Become a Silver agent</p>
      <p className="mt-1 text-xs text-muted-foreground">Pay ₦{PREMIUM_FEE.toLocaleString()} once from your wallet with your permission to unlock Self Services. After that, ₦500 is charged for each new work.</p>
      <Button disabled={busy} onClick={upgrade} className="mt-3 text-xs">{busy ? "Upgrading…" : `Become Silver · ₦${PREMIUM_FEE.toLocaleString()}`}</Button>
      {msg && <p className="mt-2 text-xs">{msg}</p>}
    </div>
  );
}

export function PremiumUpgradeCard({
  silver,
  onDone,
}: {
  silver: boolean;
  onDone?: () => void;
}) {
  const qc = useQueryClient();
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const price = usePrices();
  const fee = silver
    ? price("Premium upgrade", PREMIUM_UPGRADE_FEE)
    : price("Premium switch", PREMIUM_SWITCH_FEE);
  const title = silver ? "Upgrade to Premium User" : "Switch to Premium User";
  const upgrade = async () => {
    if (
      !confirm(
        `With your permission, ₦${fee.toLocaleString()} will be deducted once from your wallet to become a Premium User. You will have access to all Self Services and E-pin Print for MTN, Airtel, GLO and T2. Continue?`,
      )
    )
      return;
    setBusy(true);
    setMsg("");
    const error = await becomePremiumUser();
    setBusy(false);
    setMsg(
      error ??
        "You are now a Premium User! All Self Services and E-pin Print are unlocked.",
    );
    qc.invalidateQueries();
    if (!error) onDone?.();
  };
  return (
    <div className="relative overflow-hidden rounded-xl border border-gold/60 bg-brand-deep p-5 text-primary-foreground">
      <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-gold/20 blur-2xl" />
      <p className="flex items-center gap-2 font-semibold text-gold"><Gem className="h-4 w-4" />{title}</p>
      <p className="mt-1 text-xs text-primary-foreground/80">
        {silver
          ? `Pay ₦${fee.toLocaleString()} once from your wallet to upgrade from Silver Agent to Premium User.`
          : `Your Individual Account can switch directly to Premium User for ₦${fee.toLocaleString()} once from your wallet.`}{" "}
        Premium gives you access to all Self Services and E-pin Print for MTN, Airtel, GLO and T2.
      </p>
      <Button disabled={busy} onClick={upgrade} className="mt-3 bg-gold text-xs text-brand-deep hover:bg-gold/90">
        {busy ? "Processing…" : `${title} · ₦${fee.toLocaleString()}`}
      </Button>
      {msg && <p className="mt-2 text-xs text-primary-foreground/90">{msg}</p>}
    </div>
  );
}

export function WhatsAppCard({ premium }: { premium: boolean }) {
  const link = useWhatsAppLink();
  if (!link.data) return null;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-success/40 bg-success/10 p-4">
      <div className="min-w-0"><p className="flex items-center gap-2 text-sm font-semibold"><Users className="h-4 w-4 text-success" />AMB WhatsApp group</p>
        <p className="text-xs text-muted-foreground">{premium ? "As a Silver agent you must join our WhatsApp group." : "Join our community for updates and support."}</p></div>
      <a href={link.data} target="_blank" rel="noreferrer" className="shrink-0 rounded-lg bg-success px-4 py-2 text-xs font-semibold text-primary-foreground">Join group</a>
    </div>
  );
}

export function SuggestionBox() {
  const [text, setText] = useState("");
  const [msg, setMsg] = useState("");
  const send = async () => {
    const m = text.trim();
    if (!m) return setMsg("Write your message first.");
    const { error } = await supabase.from("suggestions").insert({ message: m.slice(0, 2000) });
    setMsg(error ? error.message : "Thank you! Your message was sent.");
    if (!error) setText("");
  };
  return (
    <div className="rounded-xl border border-border bg-card p-5">
      <h3 className="flex items-center gap-2 text-lg font-semibold"><MessageSquare className="h-4 w-4 text-primary" />Suggestion box</h3>
      <p className="text-xs text-muted-foreground">Send us a message, idea or complaint.</p>
      <textarea aria-label="Your message" maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} rows={3} className="mt-3 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm" placeholder="Type your message..." />
      <button onClick={send} className="mt-2 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground">Send message</button>
      {msg && <p className="mt-2 text-xs">{msg}</p>}
    </div>
  );
}

export function StaffCommunity() {
  const qc = useQueryClient();
  const link = useWhatsAppLink();
  const instructions = useQuery({
    queryKey: ["deposit-instructions"],
    queryFn: async () =>
      (
        await supabase
          .from("app_settings")
          .select("value")
          .eq("key", "deposit_instructions")
          .maybeSingle()
      ).data?.value ?? "",
  });
  const [val, setVal] = useState<string | null>(null);
  const [msg, setMsg] = useState("");
  const [depositText, setDepositText] = useState<string | null>(null);
  const [depositMsg, setDepositMsg] = useState("");
  const list = useQuery({ queryKey: ["suggestions"], queryFn: async () => (await supabase.from("suggestions").select("*").order("created_at", { ascending: false })).data ?? [] });
  const v = val ?? link.data ?? "";
  const d = depositText ?? instructions.data ?? "";
  const save = async () => {
    if (v && !/^https:\/\//.test(v.trim())) return setMsg("Enter a link starting with https://");
    const { error } = await supabase.from("app_settings").upsert({ key: "whatsapp_group", value: v.trim(), updated_at: new Date().toISOString() });
    setMsg(error ? error.message : "WhatsApp link saved");
    qc.invalidateQueries({ queryKey: ["whatsapp-link"] });
  };
  const saveDepositInstructions = async () => {
    const { error } = await supabase
      .from("app_settings")
      .upsert({
        key: "deposit_instructions",
        value: d.trim(),
        updated_at: new Date().toISOString(),
      });
    setDepositMsg(error ? error.message : "Deposit instructions saved");
    qc.invalidateQueries({ queryKey: ["deposit-instructions"] });
  };
  return (
    <section className="grid gap-4 md:grid-cols-2">
      <div className="space-y-4">
        <div className="rounded-xl border border-border bg-card p-5">
          <h2 className="text-lg font-semibold">WhatsApp group link</h2>
          <p className="text-xs text-muted-foreground">Shown to all users on their dashboard.</p>
          <input aria-label="WhatsApp group link" value={v} onChange={(e) => setVal(e.target.value)} placeholder="https://chat.whatsapp.com/..." className="mt-3 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm" />
          <button onClick={save} className="mt-2 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground">Save link</button>
          {msg && <p className="mt-2 text-xs">{msg}</p>}
        </div>
        <div className="rounded-xl border border-border bg-card p-5">
          <h2 className="text-lg font-semibold">Wallet deposit instructions</h2>
          <p className="text-xs text-muted-foreground">Shown on the customer wallet deposit page (bank name, account number and transfer steps).</p>
          <textarea aria-label="Wallet deposit instructions" rows={4} value={d} onChange={(e) => setDepositText(e.target.value)} placeholder="Bank name, account number and transfer instructions..." className="mt-3 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm" />
          <button onClick={saveDepositInstructions} className="mt-2 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground">Save instructions</button>
          {depositMsg && <p className="mt-2 text-xs">{depositMsg}</p>}
        </div>
      </div>
      <div className="rounded-xl border border-border bg-card p-5">
        <h2 className="text-lg font-semibold">User messages</h2>
        <div className="mt-3 max-h-72 space-y-2 overflow-y-auto">
          {(list.data ?? []).map((s) => <div key={s.id} className="rounded-lg border border-border p-3 text-xs"><p className="font-semibold">{s.user_email}</p><p className="mt-1 whitespace-pre-wrap">{s.message}</p><p className="mt-1 text-muted-foreground">{new Date(s.created_at).toLocaleString()}</p></div>)}
          {list.data?.length === 0 && <p className="text-xs text-muted-foreground">No messages yet.</p>}
        </div>
      </div>
    </section>
  );
}
