import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

export function PullRefresh() {
  const qc = useQueryClient();
  const [pull, setPull] = useState(0);
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  const refresh = async () => {
    if (running.current) return;
    running.current = true; setBusy(true); setPull(0);
    try { await qc.refetchQueries({ type: "active" }); toast.success("Dashboard refreshed"); }
    catch { toast.error("Couldn't refresh. Please try again."); }
    finally { running.current = false; setBusy(false); }
  };
  useEffect(() => {
    let start: number | null = null;
    let distance = 0;
    const begin = (e: TouchEvent) => {
      const target = e.target;
      if (target instanceof Element && target.closest('button,a,input,select,textarea,[role="dialog"]')) return;
      start = window.scrollY <= 0 ? e.touches[0]?.clientY ?? null : null;
      distance = 0;
    };
    const move = (e: TouchEvent) => {
      const y = e.touches[0]?.clientY;
      if (start === null || y === undefined || running.current) return;
      if (window.scrollY > 0) { start = null; setPull(0); return; }
      distance = Math.max(0, y - start);
      if (distance > 12) { e.preventDefault(); setPull(Math.min(distance, 120)); }
    };
    const end = () => { if (distance >= 80 && start !== null) void refresh(); else setPull(0); start = null; distance = 0; };
    document.addEventListener("touchstart", begin, { passive: true });
    document.addEventListener("touchmove", move, { passive: false });
    document.addEventListener("touchend", end);
    document.addEventListener("touchcancel", end);
    return () => { document.removeEventListener("touchstart", begin); document.removeEventListener("touchmove", move); document.removeEventListener("touchend", end); document.removeEventListener("touchcancel", end); };
  }, [qc]);
  return <div className="flex items-center justify-end gap-2">
    {(pull > 12 || busy) && <span role="status" className="text-xs text-muted-foreground">{busy ? "Refreshing…" : pull >= 80 ? "Release to refresh" : "Pull to refresh"}</span>}
    <Button variant="outline" size="icon" title="Refresh dashboard" aria-label="Refresh dashboard" disabled={busy} onClick={() => void refresh()}><RefreshCw className={busy ? "motion-safe:animate-spin" : ""} /></Button>
  </div>;
}