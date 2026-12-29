import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Building2, CheckCircle2, Clock, Wallet } from "lucide-react";
import { AppSidebar, MobileMenuBar } from "@/components/app-nav";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { isAdmin, isSuperAdmin, naira } from "@/lib/amb";
import {
  MAX_DEPOSIT,
  MIN_DEPOSIT,
  isValidDepositAmount,
  listMyWalletDeposits,
  requestWalletDeposit,
} from "@/lib/wallet";

export const Route = createFileRoute("/_authenticated/wallet")({
  head: () => ({
    meta: [
      { title: "My Wallet — AMB Tech" },
      { name: "description", content: "View your AMB wallet balance, submit a deposit request and track your wallet history." },
      { property: "og:title", content: "My Wallet — AMB Tech" },
      { property: "og:description", content: "Deposit funds and track your AMB wallet." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: WalletPage,
});

const field =
  "w-full rounded-lg border border-input bg-background px-3 py-2 text-sm focus:outline-hidden focus:ring-2 focus:ring-ring";

const statusClass: Record<string, string> = {
  Pending: "bg-gold/20 text-foreground",
  Approved: "bg-success/15 text-success",
  Rejected: "bg-destructive/15 text-destructive",
};

function WalletPage() {
  const { user } = Route.useRouteContext();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [amount, setAmount] = useState("");
  const [reference, setReference] = useState("");
  const [note, setNote] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const account = useQuery({
    queryKey: ["wallet-page", user.id],
    queryFn: async () => {
      const [wallet, transactions, admin, superAdmin] = await Promise.all([
        supabase.from("wallets").select("balance").eq("user_id", user.id).maybeSingle(),
        supabase
          .from("transactions")
          .select("*")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false })
          .limit(20),
        isAdmin(user.id),
        isSuperAdmin(user.id),
      ]);
      if (wallet.error) throw wallet.error;
      return {
        balance: wallet.data?.balance ?? 0,
        transactions: transactions.data ?? [],
        admin,
        superAdmin,
      };
    },
  });
  const deposits = useQuery({
    queryKey: ["my-wallet-deposits", user.id],
    queryFn: () => listMyWalletDeposits(user.id),
  });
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

  const signOut = async () => {
    await supabase.auth.signOut();
    await navigate({ to: "/auth" });
  };
  const navProps = {
    userName: user.email ?? "AMB User",
    admin: account.data?.admin ?? false,
    superAdmin: account.data?.superAdmin ?? false,
    onSignOut: signOut,
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg("");
    const value = Number(amount);
    if (!isValidDepositAmount(value)) {
      return setMsg(
        `Enter a whole naira amount between ${naira(MIN_DEPOSIT)} and ${naira(MAX_DEPOSIT)}.`,
      );
    }
    const ref = reference.trim();
    if (ref.length < 3) return setMsg("Enter the bank transfer reference or transaction ID.");
    setBusy(true);
    const error = await requestWalletDeposit({
      amount: value,
      reference: ref,
      note: note.trim(),
    });
    setBusy(false);
    if (error) return setMsg(error);
    setAmount("");
    setReference("");
    setNote("");
    setMsg("Deposit request submitted. Your wallet will be credited after admin confirmation.");
    qc.invalidateQueries({ queryKey: ["my-wallet-deposits", user.id] });
    qc.invalidateQueries({ queryKey: ["wallet-page", user.id] });
    qc.invalidateQueries({ queryKey: ["wallet", user.id] });
  };

  return (
    <div className="flex min-h-screen w-full">
      <AppSidebar {...navProps} />
      <div className="min-w-0 flex-1">
        <MobileMenuBar {...navProps} />
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-card px-4 py-4 md:px-8">
          <Button variant="ghost" size="sm" asChild>
            <Link to="/">
              <ArrowLeft />
              Dashboard
            </Link>
          </Button>
          <span className="flex items-center gap-2 text-sm font-semibold">
            <Wallet className="h-4 w-4 text-primary" />
            {account.data ? naira(account.data.balance) : "—"}
          </span>
        </header>
        <main className="mx-auto max-w-3xl space-y-6 p-4 md:p-8">
          <section className="rounded-xl border border-border bg-card p-5">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Available balance
            </p>
            <p className="mt-1 text-3xl font-bold text-primary">
              {account.data ? naira(account.data.balance) : "Loading…"}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Deposit funds for Self Services, service requests and other wallet purchases.
            </p>
          </section>

          <section className="rounded-xl border border-border bg-card p-5">
            <h2 className="flex items-center gap-2 text-lg font-semibold">
              <Building2 className="h-4 w-4 text-primary" />
              Deposit wallet
            </h2>
            <div className="mt-3 rounded-lg border border-border bg-muted/50 p-3 text-xs leading-relaxed">
              {instructions.data?.trim() ? (
                <p className="whitespace-pre-wrap">{instructions.data}</p>
              ) : (
                <p>
                  Transfer your deposit to the AMB bank account and submit the bank reference
                  below. An admin will confirm the payment before your wallet is credited. No
                  instant charge is made when you submit this form.
                </p>
              )}
            </div>
            <form onSubmit={submit} className="mt-4 space-y-4">
              <label className="block text-xs font-semibold">
                Amount (₦)
                <input
                  inputMode="numeric"
                  value={amount}
                  onChange={(e) => {
                    setAmount(e.target.value.replace(/\D/g, ""));
                    setMsg("");
                  }}
                  placeholder="e.g. 5000"
                  className={`${field} mt-1`}
                />
              </label>
              <div className="flex flex-wrap gap-2">
                {[1000, 2000, 5000, 10000].map((value) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => {
                      setAmount(String(value));
                      setMsg("");
                    }}
                    className="rounded-md border border-border px-3 py-1.5 text-xs font-semibold hover:bg-muted"
                  >
                    {naira(value)}
                  </button>
                ))}
              </div>
              <label className="block text-xs font-semibold">
                Payment reference / transaction ID
                <input
                  value={reference}
                  onChange={(e) => {
                    setReference(e.target.value);
                    setMsg("");
                  }}
                  maxLength={120}
                  placeholder="e.g. bank transfer reference"
                  className={`${field} mt-1`}
                />
              </label>
              <label className="block text-xs font-semibold">
                Note (optional)
                <textarea
                  rows={2}
                  maxLength={500}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Sender name, bank or payment details"
                  className={`${field} mt-1`}
                />
              </label>
              <Button type="submit" disabled={busy} className="w-full sm:w-auto">
                {busy ? "Submitting…" : "Submit deposit request"}
              </Button>
              {msg && (
                <p role="status" className="rounded-lg bg-muted px-3 py-2 text-xs">
                  {msg}
                </p>
              )}
            </form>
          </section>

          <section className="rounded-xl border border-border bg-card p-5">
            <h2 className="flex items-center gap-2 text-lg font-semibold">
              <Clock className="h-4 w-4 text-primary" />
              Deposit requests
            </h2>
            {deposits.isError && (
              <p role="alert" className="mt-3 text-xs text-destructive">
                Could not load deposit requests. Make sure the wallet SQL has been applied.
              </p>
            )}
            <div className="mt-3 space-y-2">
              {(deposits.data ?? []).map((deposit) => (
                <div
                  key={deposit.id}
                  className="flex flex-wrap items-start justify-between gap-2 rounded-lg border border-border p-3 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-semibold">{naira(deposit.amount)}</p>
                    <p className="mt-1 break-words text-muted-foreground">
                      Ref: {deposit.reference} · {new Date(deposit.created_at).toLocaleString()}
                    </p>
                    {deposit.note && <p className="mt-1 break-words">{deposit.note}</p>}
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold ${
                      statusClass[deposit.status] ?? "bg-muted"
                    }`}
                  >
                    {deposit.status === "Approved" && <CheckCircle2 className="h-3 w-3" />}
                    {deposit.status}
                  </span>
                </div>
              ))}
              {!deposits.isLoading && !deposits.isError && (deposits.data ?? []).length === 0 && (
                <p className="text-xs text-muted-foreground">No deposit requests yet.</p>
              )}
            </div>
          </section>

          <section className="rounded-xl border border-border bg-card p-5">
            <h2 className="text-lg font-semibold">Wallet history</h2>
            <div className="mt-3 space-y-2">
              {(account.data?.transactions ?? []).map((t) => (
                <div
                  key={t.id}
                  className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 border-b border-border pb-2 text-xs last:border-0"
                >
                  <span className="min-w-0 break-words">
                    {t.service} · {t.description}
                    <br />
                    <span className="text-muted-foreground">
                      {new Date(t.created_at).toLocaleString()}
                    </span>
                  </span>
                  <b className={t.amount < 0 ? "text-destructive" : "text-success"}>
                    {t.amount > 0 ? "+" : ""}
                    {naira(t.amount)}
                  </b>
                </div>
              ))}
              {!account.isLoading && (account.data?.transactions.length ?? 0) === 0 && (
                <p className="text-xs text-muted-foreground">No wallet transactions yet.</p>
              )}
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
