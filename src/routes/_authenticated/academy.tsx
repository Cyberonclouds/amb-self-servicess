import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, GraduationCap, Lock, PlayCircle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { isAdmin, isSuperAdmin, naira } from "@/lib/amb";

export const Route = createFileRoute("/_authenticated/academy")({
  head: () => ({ meta: [
    { title: "AMB Academy — AMB Communication Tech Ltd" },
    { name: "description", content: "Watch AMB Academy video lessons in Hausa and English." },
    { property: "og:title", content: "AMB Academy — AMB Communication Tech Ltd" },
    { property: "og:description", content: "Hausa and English video lessons on registration services." },
  ] }),
  component: Academy,
});

type Video = { id: string; title: string; language: string; fee: number; video_path: string };

function Academy() {
  const { user } = Route.useRouteContext();
  const qc = useQueryClient();
  const [lang, setLang] = useState<"Hausa" | "English">("Hausa");
  const [playing, setPlaying] = useState<{ video: Video; url: string } | null>(null);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState("");
  const data = useQuery({ queryKey: ["academy", user.id], queryFn: async () => {
    const [v, p, a, s] = await Promise.all([
      supabase.from("academy_videos").select("id, title, language, fee, video_path").eq("published", true).order("created_at"),
      supabase.from("academy_purchases").select("video_id").eq("user_id", user.id),
      isAdmin(user.id), isSuperAdmin(user.id),
    ]);
    if (v.error) throw v.error;
    return { videos: v.data as Video[], owned: new Set((p.data ?? []).map((r) => r.video_id)), staff: a || s };
  } });
  const d = data.data;
  const open = (v: Video) => d?.staff || v.fee === 0 || d?.owned.has(v.id);
  const play = async (v: Video) => {
    setMsg(""); setBusy(v.id);
    if (!open(v)) {
      if (!confirm(`${naira(v.fee)} will be deducted from your wallet to watch "${v.title}". Continue?`)) return setBusy("");
      const { error } = await supabase.rpc("buy_video", { _video_id: v.id });
      if (error) { setBusy(""); return setMsg(error.message); }
      qc.invalidateQueries();
    }
    const { data: s, error } = await supabase.storage.from("academy-videos").createSignedUrl(v.video_path, 60 * 60 * 3);
    setBusy("");
    if (error || !s) return setMsg("This video could not be opened. Please try again.");
    setPlaying({ video: v, url: s.signedUrl });
  };
  const list = d?.videos.filter((v) => v.language === lang) ?? [];
  return (
    <div className="min-h-screen bg-background">
      <header className="flex items-center gap-3 border-b border-border bg-card px-4 py-4 md:px-8">
        <Link to="/" aria-label="Back to dashboard" className="text-muted-foreground"><ArrowLeft className="h-5 w-5" /></Link>
        <GraduationCap className="h-5 w-5 text-primary" /><h1 className="text-lg font-bold">AMB Academy</h1>
      </header>
      <main className="mx-auto max-w-5xl space-y-5 p-4 md:p-8">
        {playing && <section className="overflow-hidden rounded-xl border border-border bg-card">
          <video key={playing.url} src={playing.url} controls autoPlay playsInline controlsList="nodownload" className="aspect-video w-full bg-foreground" />
          <div className="flex items-center justify-between gap-2 p-4"><div className="min-w-0"><p className="truncate font-semibold">{playing.video.title}</p><p className="text-xs text-muted-foreground">{playing.video.language} version · use the player bar to move forward or back</p></div>
            <div className="flex shrink-0 gap-1">
              <Button size="sm" variant="outline" onClick={() => { const el = document.querySelector("video"); if (el) el.currentTime = Math.max(0, el.currentTime - 10); }}>−10s</Button>
              <Button size="sm" variant="outline" onClick={() => { const el = document.querySelector("video"); if (el) el.currentTime += 10; }}>+10s</Button>
            </div></div>
        </section>}
        <div role="tablist" className="flex gap-2">{(["Hausa", "English"] as const).map((l) => <Button key={l} role="tab" aria-selected={lang === l} variant={lang === l ? "default" : "outline"} onClick={() => setLang(l)}>{l} version</Button>)}</div>
        {msg && <p role="status" className="rounded-lg bg-muted px-3 py-2 text-sm">{msg}</p>}
        <section className="grid gap-3 sm:grid-cols-2">
          {list.map((v) => <button key={v.id} type="button" disabled={busy === v.id} onClick={() => play(v)} className="flex items-center gap-3 rounded-xl border border-border bg-card p-4 text-left hover:bg-muted">
            {open(v) ? <PlayCircle className="h-8 w-8 shrink-0 text-primary" /> : <Lock className="h-8 w-8 shrink-0 text-muted-foreground" />}
            <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{v.title}</span><span className="text-xs text-muted-foreground">{v.fee === 0 ? "Free" : open(v) ? "Unlocked" : `${naira(v.fee)} to watch`}</span></span>
          </button>)}
          {!data.isLoading && list.length === 0 && <p className="text-sm text-muted-foreground">No {lang} videos yet.</p>}
        </section>
      </main>
    </div>
  );
}
