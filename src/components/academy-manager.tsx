import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { naira } from "@/lib/amb";

const input = "h-10 w-full rounded-md border border-input bg-background px-3 text-sm";

/** Super admin: upload Hausa/English AMB Academy videos and set each one free or paid. */
export function AcademyManager() {
  const qc = useQueryClient();
  const [title, setTitle] = useState("");
  const [language, setLanguage] = useState<"Hausa" | "English">("Hausa");
  const [fee, setFee] = useState("0");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const videos = useQuery({ queryKey: ["academy-videos"], queryFn: async () => {
    const { data, error } = await supabase.from("academy_videos").select("*").order("created_at", { ascending: false });
    if (error) throw error; return data;
  } });
  const refresh = () => qc.invalidateQueries({ queryKey: ["academy-videos"] });
  const upload = async (e: React.FormEvent) => {
    e.preventDefault(); setMsg("");
    const n = Number(fee);
    if (title.trim().length < 2) return setMsg("Enter a video title.");
    if (!Number.isInteger(n) || n < 0) return setMsg("Fee must be 0 (free) or a whole naira amount.");
    if (!file) return setMsg("Choose a video file.");
    if (file.size > 500 * 1024 * 1024) return setMsg("Video must be 500 MB or smaller.");
    setBusy(true);
    const path = `${language.toLowerCase()}/${crypto.randomUUID()}-${file.name.replace(/[^A-Za-z0-9._-]/g, "_")}`;
    const up = await supabase.storage.from("academy-videos").upload(path, file, { contentType: file.type });
    if (up.error) { setBusy(false); return setMsg(up.error.message); }
    const { error } = await supabase.from("academy_videos").insert({ title: title.trim(), language, fee: n, video_path: path });
    setBusy(false);
    if (error) { await supabase.storage.from("academy-videos").remove([path]); return setMsg(error.message); }
    setMsg("Video uploaded"); setTitle(""); setFee("0"); setFile(null); refresh();
  };
  const setVideoFee = async (id: string, value: string) => {
    const n = Number(value); if (!Number.isInteger(n) || n < 0) return setMsg("Fee must be 0 or more.");
    const { error } = await supabase.from("academy_videos").update({ fee: n }).eq("id", id);
    setMsg(error ? error.message : "Fee updated"); refresh();
  };
  const toggle = async (id: string, published: boolean) => {
    const { error } = await supabase.from("academy_videos").update({ published }).eq("id", id);
    setMsg(error ? error.message : published ? "Video published" : "Video hidden"); refresh();
  };
  const remove = async (id: string, path: string) => {
    if (!confirm("Delete this video?")) return;
    const { error } = await supabase.from("academy_videos").delete().eq("id", id);
    if (!error) await supabase.storage.from("academy-videos").remove([path]);
    setMsg(error ? error.message : "Video deleted"); refresh();
  };
  return (
    <section className="rounded-xl border border-border bg-card p-5">
      <h2 className="text-lg font-semibold">AMB Academy videos</h2>
      <form onSubmit={upload} className="mt-3 grid gap-3 sm:grid-cols-2">
        <label className="text-xs font-medium">Video title<input value={title} maxLength={150} onChange={(e) => setTitle(e.target.value)} className={input} /></label>
        <label className="text-xs font-medium">Version<select value={language} onChange={(e) => setLanguage(e.target.value as "Hausa" | "English")} className={input}><option>Hausa</option><option>English</option></select></label>
        <label className="text-xs font-medium">Fee in naira (0 = free)<input inputMode="numeric" value={fee} onChange={(e) => setFee(e.target.value)} className={input} /></label>
        <label className="text-xs font-medium">Video file<input type="file" accept="video/*" onChange={(e) => setFile(e.target.files?.[0] ?? null)} className={`${input} py-1.5`} /></label>
        <Button type="submit" disabled={busy} className="sm:col-span-2">{busy ? "Uploading…" : "Upload video"}</Button>
      </form>
      {msg && <p role="status" className="mt-3 rounded-lg bg-muted px-3 py-2 text-sm">{msg}</p>}
      <div className="mt-4 space-y-2">
        {videos.data?.map((v) => <div key={v.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-t border-border pt-2 text-sm sm:flex">
          <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{v.title}</span><span className="text-xs text-muted-foreground">{v.language} · {v.fee ? naira(v.fee) : "Free"} · {v.published ? "Published" : "Hidden"}</span></span>
          <span className="flex shrink-0 flex-wrap gap-1">
            <input aria-label={`Fee for ${v.title}`} defaultValue={v.fee} onBlur={(e) => Number(e.target.value) !== v.fee && setVideoFee(v.id, e.target.value)} className="h-8 w-20 rounded-md border border-input bg-background px-2 text-xs" />
            <Button size="sm" variant="outline" className="h-8 text-xs" onClick={() => toggle(v.id, !v.published)}>{v.published ? "Hide" : "Publish"}</Button>
            <Button size="sm" variant="outline" className="h-8 text-xs text-destructive" onClick={() => remove(v.id, v.video_path)}>Delete</Button>
          </span>
        </div>)}
        {videos.data?.length === 0 && <p className="text-xs text-muted-foreground">No videos yet.</p>}
      </div>
    </section>
  );
}
