import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Save, UserRound } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { useMutation } from "@tanstack/react-query";
import { saveProfile } from "@/lib/service-requests.functions";
import { NIGERIAN_STATES, validateProfile } from "@/lib/service-requests";
import { Button } from "@/components/ui/button";

export type ProfileValues = { full_name: string; phone: string; state: string; lga: string };
export function ProfileForm({ userId, initial, onSaved }: { userId: string; initial: ProfileValues; onSaved: () => void }) {
  const [values, setValues] = useState(initial);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const qc = useQueryClient();
  const saveFn = useServerFn(saveProfile);
  const mutation = useMutation({ mutationFn: saveFn });
  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    const invalid = validateProfile(values);
    if (invalid) return setError(invalid);
    setBusy(true); setError("");
    try {
      const result = await mutation.mutateAsync({ data: { full_name: values.full_name.trim(), phone: values.phone.trim(), state: values.state as Parameters<typeof saveFn>[0]["data"]["state"], lga: values.lga.trim() } });
      if (!result.ok) throw new Error(result.message);
      await qc.invalidateQueries({ queryKey: ["profile", userId] });
      onSaved();
    } catch (e) { setError(e instanceof Error ? e.message : "Please try again."); }
    finally { setBusy(false); }
  };
  const input = "mt-2 h-11 w-full rounded-md border border-input bg-background px-3 text-sm";
  return <form onSubmit={save} noValidate className="space-y-5">
    <h2 className="flex items-center gap-2 text-lg font-semibold"><UserRound className="h-5 w-5 text-primary" />Personal details</h2>
    <label className="block text-sm font-medium">Full name<input autoComplete="name" aria-label="Full name" maxLength={100} value={values.full_name} onChange={e => setValues({ ...values, full_name: e.target.value })} className={input} /></label>
    <label className="block text-sm font-medium">Phone number<input autoComplete="tel-national" aria-label="Phone number" inputMode="tel" maxLength={11} placeholder="08012345678" value={values.phone} onChange={e => setValues({ ...values, phone: e.target.value })} className={input} /></label>
    <label className="block text-sm font-medium">State<select aria-label="State" value={values.state} onChange={e => setValues({ ...values, state: e.target.value, lga: "" })} className={input}><option value="">Select your state</option>{NIGERIAN_STATES.map(state => <option key={state}>{state}</option>)}</select></label>
    <label className="block text-sm font-medium">Local Government Area<input aria-label="Local Government Area" maxLength={80} value={values.lga} onChange={e => setValues({ ...values, lga: e.target.value })} className={input} /></label>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    <Button type="submit" disabled={busy} className="h-11 w-full"><Save />{busy ? "Saving…" : "Save profile"}</Button>
  </form>;
}