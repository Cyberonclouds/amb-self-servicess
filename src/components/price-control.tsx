import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { PRICE_ITEMS } from "@/lib/prices";
import { naira } from "@/lib/amb";

/** Super admin price list for every AMB service. Saved prices override the defaults. */
export function PriceControl() {
  const qc = useQueryClient();
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState("");
  const saved = useQuery({ queryKey: ["service-prices"], queryFn: async () => {
    const { data } = await supabase.from("service_prices").select("key, price");
    return Object.fromEntries((data ?? []).map((r) => [r.key, r.price])) as Record<string, number>;
  } });
  const groups = [...new Set(PRICE_ITEMS.map((i) => i.group))];
  const save = async (key: string) => {
    const n = Number(edits[key]);
    if (!Number.isInteger(n) || n < 0) return setMsg("Enter a whole naira amount (0 or more).");
    const { error } = await supabase.from("service_prices").upsert({ key, price: n, updated_at: new Date().toISOString() });
    setMsg(error ? error.message : "Price saved");
    setEdits((e) => { const c = { ...e }; delete c[key]; return c; });
    qc.invalidateQueries({ queryKey: ["service-prices"] });
  };
  const reset = async (key: string) => {
    const { error } = await supabase.from("service_prices").delete().eq("key", key);
    setMsg(error ? error.message : "Price reset to default");
    qc.invalidateQueries({ queryKey: ["service-prices"] });
  };
  return (
    <section className="rounded-xl border border-border bg-card p-5">
      <h2 className="text-lg font-semibold">Price control</h2>
      <p className="text-xs text-muted-foreground">Set the price customers see and pay for every AMB service.</p>
      {msg && <p role="status" className="mt-2 rounded-lg bg-muted px-3 py-2 text-sm">{msg}</p>}
      <div className="mt-3 max-h-[28rem] space-y-4 overflow-y-auto pr-1">
        {groups.map((g) => <div key={g}>
          <p className="text-xs font-bold text-primary">{g}</p>
          {PRICE_ITEMS.filter((i) => i.group === g).map((i) => {
            const cur = saved.data?.[i.key];
            return <div key={i.key} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-t border-border py-2 text-sm sm:flex">
              <span className="min-w-0 flex-1 truncate">{i.label} <span className="text-xs text-muted-foreground">· {naira(cur ?? i.price)}{cur !== undefined ? " (custom)" : ""}</span></span>
              <span className="flex shrink-0 gap-1">
                <input aria-label={`New price for ${i.label}`} inputMode="numeric" placeholder={String(cur ?? i.price)} value={edits[i.key] ?? ""} onChange={(e) => setEdits({ ...edits, [i.key]: e.target.value })} className="h-8 w-24 rounded-md border border-input bg-background px-2 text-xs" />
                <Button size="sm" className="h-8 text-xs" disabled={!edits[i.key]} onClick={() => save(i.key)}>Save</Button>
                {cur !== undefined && <Button size="sm" variant="outline" className="h-8 text-xs" onClick={() => reset(i.key)}>Reset</Button>}
              </span>
            </div>;
          })}
        </div>)}
      </div>
    </section>
  );
}
