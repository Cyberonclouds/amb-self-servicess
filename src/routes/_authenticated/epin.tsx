import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowLeft, Lock, Printer, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  PremiumBadge,
  PremiumUpgradeCard,
  UpgradeCard,
  usePremium,
  usePremiumUser,
} from "@/components/community";
import { naira } from "@/lib/amb";
import {
  EPIN_DENOMINATIONS,
  EPIN_MAX_QUANTITY,
  EPIN_NETWORKS,
  epinTotal,
  isValidEpinDenomination,
  isValidEpinNetwork,
  isValidEpinQuantity,
  type EpinDenomination,
  type EpinNetwork,
} from "@/lib/epin";

export const Route = createFileRoute("/_authenticated/epin")({
  head: () => ({
    meta: [
      { title: "E-pin Print — AMB Tech" },
      { name: "description", content: "Premium E-pin printing for MTN, Airtel, GLO and T2." },
      { property: "og:title", content: "E-pin Print — AMB Tech" },
      { property: "og:description", content: "Premium E-pin printing for MTN, Airtel, GLO and T2." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: EpinPage,
});

const field =
  "w-full rounded-lg border border-input bg-background px-3 py-2 text-sm focus:outline-hidden focus:ring-2 focus:ring-ring";

function EpinPage() {
  const { user } = Route.useRouteContext();
  const premiumUser = usePremiumUser(user.id);
  const silver = usePremium(user.id);
  const [network, setNetwork] = useState<EpinNetwork | "">("");
  const [denomination, setDenomination] = useState<EpinDenomination | 0>(0);
  const [quantity, setQuantity] = useState("1");
  const [msg, setMsg] = useState("");

  const qty = Number(quantity);
  const total =
    isValidEpinDenomination(denomination) && isValidEpinQuantity(qty)
      ? epinTotal(denomination, qty)
      : 0;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setMsg("");
    if (!isValidEpinNetwork(network)) return setMsg("Select a network.");
    if (!isValidEpinDenomination(denomination)) return setMsg("Select an E-pin amount.");
    if (!isValidEpinQuantity(qty)) {
      return setMsg(`Enter a quantity between 1 and ${EPIN_MAX_QUANTITY}.`);
    }
    setMsg(
      "E-pin purchase and printing is awaiting supplier connection. No wallet charge has been made.",
    );
  };

  const isPremium = premiumUser.data === true;

  return (
    <div className="min-h-screen bg-background">
      <header className="flex items-center gap-3 border-b border-border bg-card px-4 py-4 md:px-8">
        <Link to="/" aria-label="Back to dashboard" className="text-muted-foreground">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <h1 className="flex-1 text-lg font-bold">E-pin Print</h1>
        {isPremium && <PremiumBadge />}
      </header>
      <main className="mx-auto max-w-3xl space-y-5 p-4 md:p-8">
        {premiumUser.isLoading && (
          <p className="rounded-lg bg-muted px-3 py-2 text-sm text-muted-foreground">
            Checking Premium access…
          </p>
        )}

        {!premiumUser.isLoading && !isPremium && (
          <section className="space-y-4 rounded-xl border border-border bg-card p-5">
            <div className="flex items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-secondary text-primary">
                <Lock className="h-5 w-5" />
              </span>
              <div>
                <h2 className="text-lg font-bold">Premium User access only</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  E-pin printing for MTN, Airtel, GLO and T2 is only available to Premium Users.
                  Premium also unlocks all Self Services.
                </p>
              </div>
            </div>
            {silver.data === true ? (
              <PremiumUpgradeCard silver />
            ) : (
              <div className="space-y-3">
                <PremiumUpgradeCard silver={false} />
                <UpgradeCard />
              </div>
            )}
          </section>
        )}

        {!premiumUser.isLoading && isPremium && (
          <>
            <div className="flex gap-3 rounded-xl border border-border bg-secondary/50 p-4 text-xs leading-relaxed text-accent-foreground">
              <ShieldCheck className="h-5 w-5 shrink-0 text-primary" />
              <div>
                <p className="font-semibold">Premium access active</p>
                <p className="mt-1">
                  You have access to all Self Services and E-pin Print for MTN, Airtel, GLO and T2.
                  Purchases remain non-charging until a supplier is connected.
                </p>
              </div>
            </div>

            <section className="overflow-hidden rounded-xl border border-border bg-card">
              <h2 className="flex items-center gap-2 bg-brand-deep px-4 py-3 text-sm font-semibold text-primary-foreground">
                <Printer className="h-4 w-4 text-gold" />
                E-pin Print
              </h2>
              <form onSubmit={submit} className="space-y-5 p-4 sm:p-6">
                <div>
                  <p className="text-sm font-semibold">Network</p>
                  <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {EPIN_NETWORKS.map((name) => (
                      <button
                        key={name}
                        type="button"
                        aria-pressed={network === name}
                        onClick={() => {
                          setNetwork(name);
                          setMsg("");
                        }}
                        className={`rounded-lg border px-3 py-3 text-sm font-semibold ${
                          network === name
                            ? "border-primary bg-secondary text-primary"
                            : "border-border hover:bg-muted"
                        }`}
                      >
                        {name}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="text-sm font-semibold">E-pin amount</p>
                  <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {EPIN_DENOMINATIONS.map((value) => (
                      <button
                        key={value}
                        type="button"
                        aria-pressed={denomination === value}
                        onClick={() => {
                          setDenomination(value);
                          setMsg("");
                        }}
                        className={`rounded-lg border px-3 py-2 text-sm font-semibold ${
                          denomination === value
                            ? "border-primary bg-secondary text-primary"
                            : "border-border hover:bg-muted"
                        }`}
                      >
                        {naira(value)}
                      </button>
                    ))}
                  </div>
                </div>

                <label className="block text-sm font-semibold">
                  Quantity
                  <input
                    type="number"
                    min={1}
                    max={EPIN_MAX_QUANTITY}
                    value={quantity}
                    onChange={(e) => {
                      setQuantity(e.target.value);
                      setMsg("");
                    }}
                    className={`${field} mt-2`}
                  />
                </label>

                {total > 0 && (
                  <p className="text-sm">
                    Total: <b>{naira(total)}</b> for {qty} × {naira(denomination)}
                  </p>
                )}

                <Button type="submit" className="w-full sm:w-auto">
                  <Printer className="h-4 w-4" />
                  Buy &amp; Print E-pin
                </Button>
                {msg && (
                  <p role="status" className="rounded-lg bg-muted px-3 py-2 text-sm">
                    {msg}
                  </p>
                )}
              </form>
            </section>
          </>
        )}
      </main>
    </div>
  );
}
