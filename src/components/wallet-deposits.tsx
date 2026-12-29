import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Wallet, XCircle } from "lucide-react";
import { naira } from "@/lib/amb";
import { listAllWalletDeposits, reviewWalletDeposit } from "@/lib/wallet";

const statusClass: Record<string, string> = {
  Pending: "bg-gold/20 text-foreground",
  Approved: "bg-success/15 text-success",
  Rejected: "bg-destructive/15 text-destructive",
};

export function WalletDepositManager() {
  const qc = useQueryClient();
  const [msg, setMsg] = useState("");
  const [busyId, setBusyId] = useState("");
  const deposits = useQuery({
    queryKey: ["wallet-deposits"],
    queryFn: listAllWalletDeposits,
  });
  const rows = deposits.data ?? [];
  const review = async (id: string, approve: boolean) => {
    setMsg("");
    setBusyId(id);
    const error = await reviewWalletDeposit(id, approve);
    setBusyId("");
    setMsg(
      error ??
        (approve
          ? "Deposit approved and customer wallet credited."
          : "Deposit request rejected."),
    );
    if (!error) {
      qc.invalidateQueries({ queryKey: ["wallet-deposits"] });
      qc.invalidateQueries({ queryKey: ["wallet-page"] });
      qc.invalidateQueries({ queryKey: ["super-admin"] });
    }
  };
  return (
    <section className="rounded-xl border border-border bg-card p-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <Wallet className="h-4 w-4 text-primary" />
            Wallet deposits
          </h2>
          <p className="text-xs text-muted-foreground">
            Confirm customer bank transfers before crediting their wallet.
          </p>
        </div>
        <button
          type="button"
          onClick={() => deposits.refetch()}
          className="rounded-md border border-border px-3 py-1.5 text-xs font-semibold hover:bg-muted"
        >
          Refresh
        </button>
      </div>
      {msg && (
        <p role="status" className="mt-3 rounded-lg bg-muted px-3 py-2 text-xs">
          {msg}
        </p>
      )}
      {deposits.isError && (
        <p role="alert" className="mt-3 text-xs text-destructive">
          Could not load wallet deposits. Make sure the wallet SQL has been applied.
        </p>
      )}
      {!deposits.isLoading && rows.length === 0 && (
        <p className="mt-4 text-xs text-muted-foreground">No deposit requests yet.</p>
      )}
      <div className="mt-4 space-y-2">
        {rows.map((deposit) => (
          <div
            key={deposit.id}
            className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-border p-3 text-xs"
          >
            <div className="min-w-0 flex-1">
              <p className="font-semibold">
                {naira(deposit.amount)} · {deposit.user_email ?? deposit.user_id}
              </p>
              <p className="mt-1 break-words text-muted-foreground">
                Ref: {deposit.reference} · {new Date(deposit.created_at).toLocaleString()}
              </p>
              {deposit.note && <p className="mt-1 break-words">{deposit.note}</p>}
              <span
                className={`mt-2 inline-flex rounded-full px-2 py-0.5 font-semibold ${
                  statusClass[deposit.status] ?? "bg-muted"
                }`}
              >
                {deposit.status}
              </span>
            </div>
            {deposit.status === "Pending" && (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={busyId === deposit.id}
                  onClick={() => void review(deposit.id, true)}
                  className="flex items-center gap-1 rounded-md bg-success px-3 py-2 font-semibold text-primary-foreground disabled:opacity-50"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Approve
                </button>
                <button
                  type="button"
                  disabled={busyId === deposit.id}
                  onClick={() => void review(deposit.id, false)}
                  className="flex items-center gap-1 rounded-md border border-destructive px-3 py-2 font-semibold text-destructive disabled:opacity-50"
                >
                  <XCircle className="h-3.5 w-3.5" />
                  Reject
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
