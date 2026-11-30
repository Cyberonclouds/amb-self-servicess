import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Megaphone, Plus, Pencil, Trash2, Send, EyeOff } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import type { Database } from "@/integrations/supabase/types";

type Post = Database["public"]["Tables"]["news_posts"]["Row"];
const input = "mt-1 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm";

export function DashboardNews({ manage = false }: { manage?: boolean }) {
  const qc = useQueryClient();
  const [editing, setEditing] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const news = useQuery({
    queryKey: ["news", manage],
    queryFn: async () => {
      let query = supabase.from("news_posts").select("*").order("created_at", { ascending: false });
      if (!manage) query = query.eq("published", true);
      const { data, error } = await query;
      if (error) throw error;
      return data;
    },
  });
  const refresh = () => qc.invalidateQueries({ queryKey: ["news"] });
  const edit = (post?: Post) => {
    setEditing(post?.id ?? "new");
    setTitle(post?.title ?? "");
    setBody(post?.body ?? "");
    setMessage("");
  };
  const save = async (published: boolean) => {
    if (!title.trim() || !body.trim() || busy) return;
    setBusy(true); setMessage("");
    try {
      const values = { title: title.trim(), body: body.trim(), published, updated_at: new Date().toISOString() };
      const result = editing === "new"
        ? await supabase.from("news_posts").insert(values)
        : await supabase.from("news_posts").update(values).eq("id", editing ?? "");
      if (result.error) throw result.error;
      setEditing(null);
      setMessage(published ? "News published." : "Draft saved.");
      await refresh();
    } catch { setMessage("News could not be saved. Please try again."); }
    finally { setBusy(false); }
  };
  const change = async (post: Post, remove: boolean) => {
    if (busy || (remove && !window.confirm(`Delete “${post.title}”?`))) return;
    setBusy(true); setMessage("");
    try {
      const result = remove
        ? await supabase.from("news_posts").delete().eq("id", post.id)
        : await supabase.from("news_posts").update({ published: !post.published, updated_at: new Date().toISOString() }).eq("id", post.id);
      if (result.error) throw result.error;
      if (editing === post.id) setEditing(null);
      await refresh();
      setMessage(remove ? "News deleted." : post.published ? "News unpublished." : "News published.");
    } catch { setMessage("News could not be updated. Please try again."); }
    finally { setBusy(false); }
  };
  return (
    <section className="space-y-4" aria-label={manage ? "Manage news" : "Latest news"}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-lg font-semibold"><Megaphone className="h-5 w-5 text-primary" />{manage ? "Dashboard news" : "Latest news"}</h2>
        {manage && <Button size="icon" title="Add news post" aria-label="Add news post" disabled={busy} onClick={() => edit()}><Plus /></Button>}
      </div>
      {manage && editing !== null && <form className="space-y-3 border-y border-border py-4" onSubmit={(event) => { event.preventDefault(); void save(true); }}>
        <label className="block text-xs font-semibold">News title<input required maxLength={160} className={input} value={title} onChange={(event) => setTitle(event.target.value)} /></label>
        <label className="block text-xs font-semibold">News message<textarea required maxLength={10000} rows={5} className={input} value={body} onChange={(event) => setBody(event.target.value)} /></label>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={busy || !title.trim() || !body.trim()}><Send />Publish news</Button>
          <Button type="button" variant="outline" disabled={busy || !title.trim() || !body.trim()} onClick={() => void save(false)}>Save draft</Button>
          <Button type="button" variant="ghost" disabled={busy} onClick={() => setEditing(null)}>Cancel</Button>
        </div>
      </form>}
      {message && <p role="status" className="text-sm text-muted-foreground">{message}</p>}
      {news.isPending && <p className="text-sm text-muted-foreground">Loading news…</p>}
      {news.isError && <div className="flex items-center gap-3"><p role="alert" className="text-sm text-destructive">News could not be loaded.</p><Button variant="outline" size="sm" onClick={() => void news.refetch()}>Retry</Button></div>}
      {news.data?.length === 0 && <p className="text-sm text-muted-foreground">{manage ? "No news posts yet." : "No news updates yet."}</p>}
      <div className="grid gap-3 md:grid-cols-2">
        {news.data?.map((post) => <article key={post.id} className="min-w-0 space-y-3 rounded-lg border border-border bg-card p-4">
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground"><time dateTime={post.created_at}>{new Date(post.created_at).toLocaleDateString()}</time>{manage && <span className={post.published ? "text-success" : "text-muted-foreground"}>{post.published ? "Published" : "Draft"}</span>}</div>
          <h3 className="break-words font-semibold">{post.title}</h3>
          <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-muted-foreground">{post.body}</p>
          {manage && <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="icon" title="Edit news" aria-label={`Edit ${post.title}`} disabled={busy} onClick={() => edit(post)}><Pencil /></Button>
            <Button variant="outline" size="sm" disabled={busy} onClick={() => void change(post, false)}>{post.published ? <EyeOff /> : <Send />}{post.published ? "Unpublish" : "Publish"}</Button>
            <Button variant="ghost" size="icon" className="text-destructive" title="Delete news" aria-label={`Delete ${post.title}`} disabled={busy} onClick={() => void change(post, true)}><Trash2 /></Button>
          </div>}
        </article>)}
      </div>
    </section>
  );
}