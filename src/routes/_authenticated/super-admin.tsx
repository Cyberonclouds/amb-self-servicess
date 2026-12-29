import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { isSuperAdmin, naira } from "@/lib/amb";
import { tokenPolicyFor } from "@/lib/self-services";
import { DashboardNews } from "@/components/dashboard-news";
import { StaffCommunity } from "@/components/community";
import { AcademyManager } from "@/components/academy-manager";
import { PriceControl } from "@/components/price-control";
import { ServiceRequestsManager } from "@/components/service-requests-manager";
import { WalletDepositManager } from "@/components/wallet-deposits";

export const Route = createFileRoute("/_authenticated/super-admin")({
  beforeLoad: async ({ context }) => { if (!(await isSuperAdmin(context.user.id))) throw redirect({ to: "/" }); },
  head: () => ({ meta: [
    { title: "Super Admin — AMB Tech" },
    { name: "description", content: "Manage admins, users, tokens and business totals." },
    { property: "og:title", content: "Super Admin — AMB Tech" },
    { property: "og:description", content: "Manage AMB admins, users, tokens and business totals." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ]}),
  component: SuperAdmin,
});

function SuperAdmin() {
  const { user } = Route.useRouteContext();
  const qc = useQueryClient();
  const [msg, setMsg] = useState("");
  const data = useQuery({
    queryKey: ["super-admin"],
    queryFn: async () => {
      const [w, r, k, t] = await Promise.all([
        supabase.from("wallets").select("*").order("created_at"),
        supabase.from("user_roles").select("user_id, role"),
        supabase.from("works").select("*").order("created_at", { ascending: false }),
        supabase.from("transactions").select("amount, service"),
      ]);
      return { wallets: w.data ?? [], roles: r.data ?? [], works: k.data ?? [], txns: t.data ?? [] };
    },
  });
  const d = data.data;
  const run = async (p: PromiseLike<{ error: { message: string } | null }>, ok: string) => {
    const { error } = await p;
    setMsg(error ? error.message : ok);
    qc.invalidateQueries({ queryKey: ["super-admin"] });
  };
  const has = (id: string, role: string) => d?.roles.some((r) => r.user_id === id && r.role === role) ?? false;
  const email = (id: string) => d?.wallets.find((w) => w.user_id === id)?.email ?? id.slice(0, 8);
  const spent = d?.txns.filter((t) => t.amount < 0 && t.service !== "Wallet").reduce((a, t) => a - t.amount, 0) ?? 0;
  const stats = [
    ["Total users", String(d?.wallets.length ?? 0)],
    ["Money spent", naira(spent)],
    ["Works done", String(d?.works.length ?? 0)],
    ["Active tokens", String(d?.works.filter((w) => new Date(w.expires_at) > new Date() && w.uses_left > 0).length ?? 0)],
  ];
  const btn = "rounded-md border border-border px-2 py-1 text-xs font-semibold hover:bg-muted";

  return (
    <div className="min-h-screen bg-background">
      <header className="flex items-center gap-3 border-b border-border bg-card px-4 py-4 md:px-8">
        <Link to="/" aria-label="Back to dashboard" className="text-muted-foreground"><ArrowLeft className="h-5 w-5" /></Link>
        <h1 className="text-lg font-bold">Super Admin dashboard</h1>
      </header>
      <main className="mx-auto max-w-6xl space-y-6 p-4 md:p-8">
        <DashboardNews manage />
        <StaffCommunity />
        <WalletDepositManager />
        <PriceControl />
        <ServiceRequestsManager canOpenForms />
        <AcademyManager />
        <section className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {stats.map(([l, v]) => <div key={l} className="rounded-xl border border-border bg-card p-5"><p className="text-xs text-muted-foreground">{l}</p><p className="mt-1 text-2xl font-bold">{v}</p></div>)}
        </section>
        {msg && <p className="rounded-lg bg-muted px-3 py-2 text-sm">{msg}</p>}
        <section className="rounded-xl border border-border bg-card p-5"><h2 className="text-lg font-semibold">Users and admins</h2>
          <div className="mt-3 overflow-x-auto"><table className="w-full text-left text-xs">
            <thead className="text-muted-foreground"><tr><th className="py-2">Email</th><th>Balance</th><th>Role</th><th>Status</th><th className="text-right">Actions</th></tr></thead>
            <tbody>{d?.wallets.map((w) => {
              const adm = has(w.user_id, "admin"), sup = has(w.user_id, "super_admin"), me = w.user_id === user.id;
              return <tr key={w.user_id} className="border-t border-border">
                <td className="py-2 pr-3">{w.email}</td><td className="pr-3">{naira(w.balance)}</td>
                <td className="pr-3">{sup ? "Super admin" : adm ? "Admin" : "User"}</td>
                <td className={`pr-3 font-semibold ${w.blocked ? "text-destructive" : ""}`}>{w.blocked ? "Blocked" : "Active"}</td>
                <td className="space-x-2 py-2 text-right">{!me && !sup && <>
                  <button className={btn} onClick={() => run(supabase.rpc("set_admin", { _user_id: w.user_id, _make: !adm }), adm ? "Admin rights removed" : "User is now an admin")}>{adm ? "Remove admin" : "Make admin"}</button>
                  <button className={btn} onClick={() => run(supabase.rpc("set_blocked", { _user_id: w.user_id, _blocked: !w.blocked }), w.blocked ? "User unblocked" : "User blocked")}>{w.blocked ? "Unblock" : "Block"}</button>
                </>}</td>
              </tr>;
            })}</tbody>
          </table></div>
        </section>
        <section className="rounded-xl border border-border bg-card p-5"><h2 className="text-lg font-semibold">All tokens</h2>
          <div className="mt-3 overflow-x-auto"><table className="w-full text-left text-xs">
            <thead className="text-muted-foreground"><tr><th className="py-2">Token</th><th>User</th><th>Service</th><th>Name</th><th>Expires</th><th className="text-right">Uses left</th></tr></thead>
            <tbody>{d?.works.map((k) => <tr key={k.id} className="border-t border-border"><td className="py-2 pr-3 font-mono font-semibold">{k.token}</td><td className="pr-3">{email(k.user_id)}</td><td className="pr-3">{k.service}{k.type ? ` (${k.type})` : ""}</td><td className="pr-3">{k.name}</td><td className="pr-3">{new Date(k.expires_at).toLocaleString()}</td><td className="text-right">{k.uses_left}/{tokenPolicyFor(k.service, k.type).uses}</td></tr>)}</tbody>
          </table></div>
        </section>
      </main>
    </div>
  );
}
