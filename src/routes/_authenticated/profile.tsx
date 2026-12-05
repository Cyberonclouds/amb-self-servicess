import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { ArrowLeft, UserRound, Crown } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { ProfileForm } from "@/components/profile-form";
import { SilverBadge, UpgradeCard, usePremium } from "@/components/community";
const profileOptions = (id: string) => queryOptions({ queryKey: ["profile", id], queryFn: async () => { const { data, error } = await supabase.from("profiles").select("*").eq("user_id", id).maybeSingle(); if (error) throw new Error("Profile unavailable. Please try again."); return data; } });
export const Route = createFileRoute("/_authenticated/profile")({
  loader: ({ context }) => context.queryClient.ensureQueryData(profileOptions(context.user.id)),
  head: () => ({ meta: [{ title: "My Profile — AMB Tech" }, { name: "description", content: "Complete your AMB account details and view your Silver agent membership." }, { property: "og:title", content: "My Profile — AMB Tech" }, { property: "og:description", content: "Your personal details and agent membership." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  errorComponent: () => <div className="p-6">Your profile could not load. <Button asChild variant="link"><Link to="/">Dashboard</Link></Button></div>,
  notFoundComponent: () => <p className="p-6">Profile not found.</p>,
  component: ProfilePage,
});
function ProfilePage() {
  const { user } = Route.useRouteContext();
  const { data: profile } = useSuspenseQuery(profileOptions(user.id));
  const silver = usePremium(user.id);
  const navigate = useNavigate();
  return <div className="min-h-screen bg-background"><header className="border-b border-border bg-card p-4"><Button variant="ghost" size="sm" asChild><Link to="/"><ArrowLeft />Dashboard</Link></Button></header><main className="mx-auto max-w-xl space-y-7 p-5 md:p-8">
    <div><p className="text-xs font-semibold text-primary">AMB COMMUNICATION TECH LTD</p><h1 className="mt-2 text-2xl font-bold">{profile ? "My profile" : "Complete your profile"}</h1><p className="mt-2 break-all text-sm text-muted-foreground">{user.email}</p></div>
    <div className="flex items-center gap-3 border-b border-border pb-5"><div className="grid h-12 w-12 place-items-center rounded-full bg-secondary text-primary"><UserRound /></div><div><p className="font-semibold">{profile?.full_name || "AMB account"}</p>{silver.data && <SilverBadge />}</div></div>
    <ProfileForm key={profile?.updated_at ?? "new"} userId={user.id} initial={profile ?? { full_name: "", phone: "", state: "", lga: "" }} onSaved={() => { void navigate({ to: "/" }); }} />
    {silver.data ? <section className="border-t border-border pt-5"><h2 className="flex items-center gap-2 font-semibold"><Crown className="h-5 w-5 text-chart-5" />Premium upgrade</h2><p className="mt-2 text-sm text-muted-foreground">Coming Soon</p><Button className="mt-3" disabled>Premium · Coming Soon</Button></section> : <UpgradeCard />}
  </main></div>;
}