import { useState } from "react";
import { Plus, Trash2, FileCheck2, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { NIGERIAN_STATES, PROPRIETOR_FIELDS, SERVICE_FORMS, validateRequest, type FieldSpec, type ServiceForm, type ServiceName } from "@/lib/service-requests";
import { naira } from "@/lib/amb";
import { usePrices } from "@/lib/prices";


function RequestField({ spec, value, onChange, prefix }: { spec: FieldSpec; value: unknown; onChange: (v: string | File | undefined) => void; prefix: string }) {
  const id = `${prefix}-${spec.name}`;
  const input = "mt-2 min-h-11 w-full rounded-md border border-input bg-background px-3 py-2 text-sm";
  const text = typeof value === "string" ? value : "";
  return <label htmlFor={id} className={`block min-w-0 text-xs font-semibold ${spec.kind === "textarea" ? "sm:col-span-2" : ""}`}>{spec.label} <span className="text-destructive">*</span>
    {spec.kind === "state" || spec.kind === "gender" ? <select id={id} value={text} onChange={e => onChange(e.target.value)} className={input}><option value="">Select {spec.label}</option>{(spec.kind === "state" ? NIGERIAN_STATES : ["Male", "Female"]).map(v => <option key={v}>{v}</option>)}</select>
      : spec.kind === "file" ? <input id={id} type="file" accept="image/jpeg,image/png,application/pdf" onChange={e => onChange(e.target.files?.[0])} className={`${input} file:mr-2 file:rounded file:border-0 file:bg-secondary file:px-2 file:py-1 file:text-primary`} />
      : spec.kind === "textarea" ? <textarea id={id} rows={3} maxLength={500} value={text} onChange={e => onChange(e.target.value)} className={input} />
      : <input id={id} type={spec.kind === "email" ? "email" : spec.kind === "date" ? "date" : "text"} inputMode={["phone", "digits11", "account"].includes(spec.kind) ? "numeric" : "text"} maxLength={spec.kind === "phone" || spec.kind === "digits11" ? 11 : spec.kind === "account" ? 10 : 500} value={text} onChange={e => onChange(e.target.value)} className={input} />}
  </label>;
}

export function ServiceRequestForm({ service }: { service: ServiceName }) {
  const form: ServiceForm = SERVICE_FORMS[service];
  const [values, setValues] = useState<Record<string, unknown>>({});
  const [proprietors, setProprietors] = useState<Record<string, unknown>[]>(Array.from({ length: form.proprietors?.min ?? 0 }, () => ({})));
  const price = usePrices();
  const [attested, setAttested] = useState(false);
  const [error, setError] = useState("");
  const [reviewed, setReviewed] = useState(false);
  const review = (e: React.FormEvent) => {
    e.preventDefault(); setReviewed(false);
    const invalid = validateRequest(form, values, proprietors, attested);
    if (invalid) return setError(invalid);
    setError(""); setReviewed(true);
  };
  return <form noValidate onSubmit={review} className="space-y-7">
    <div className="border-l-4 border-success bg-success/10 p-4"><p className="font-semibold">{form.title} · {naira(price(`Form:${form.service}`, form.fee))}</p><p className="mt-2 text-sm leading-relaxed text-muted-foreground">{form.intro}</p></div>
    <p role="status" className="flex gap-2 border-l-2 border-primary bg-secondary/40 p-3 text-xs leading-relaxed"><ShieldCheck className="h-4 w-4 shrink-0 text-primary" />Application processing is not connected yet. No wallet deduction or document upload will take place.</p>
    {form.sections.map(section => <section key={section.title} className="space-y-4"><h3 className="border-b border-border pb-3 text-lg font-semibold">{section.title}</h3>
      {form.proprietors && <label className="block text-xs font-semibold">Classification<input readOnly value={form.title === "Company" ? "Company Registration" : "Business Name Registration"} className="mt-2 h-11 w-full rounded-md border border-input bg-muted px-3 text-sm" /></label>}
      <div className="grid gap-5 sm:grid-cols-2">{section.fields.map(spec => <RequestField key={spec.name} spec={spec} prefix={service} value={values[spec.name]} onChange={v => { setValues({ ...values, [spec.name]: v }); setReviewed(false); }} />)}</div>
    </section>)}
    {proprietors.map((p, index) => <section key={index} className="space-y-4 border-t border-border pt-5"><div className="flex items-center justify-between"><h3 className="text-lg font-semibold">Proprietor {index + 1}</h3>{index >= (form.proprietors?.min ?? 0) && <Button type="button" variant="ghost" size="icon" aria-label={`Remove proprietor ${index + 1}`} onClick={() => setProprietors(proprietors.filter((_, i) => i !== index))}><Trash2 /></Button>}</div><div className="grid gap-5 sm:grid-cols-2">{PROPRIETOR_FIELDS.map(spec => <RequestField key={spec.name} prefix={`proprietor-${index}`} spec={spec} value={p[spec.name]} onChange={v => { setProprietors(proprietors.map((old, i) => i === index ? { ...old, [spec.name]: v } : old)); setReviewed(false); }} />)}</div></section>)}
    {form.proprietors && <Button type="button" variant="outline" disabled={proprietors.length >= 10} onClick={() => setProprietors([...proprietors, {}])}><Plus />Add more proprietor</Button>}
    {form.attestation && <label className="flex items-start gap-3 border-t border-border pt-5 text-sm leading-relaxed"><input type="checkbox" checked={attested} onChange={e => { setAttested(e.target.checked); setReviewed(false); }} className="mt-1 h-4 w-4 shrink-0 accent-primary" />{form.attestation}</label>}
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    {reviewed && <p role="status" className="border-l-2 border-success bg-success/10 p-4 text-sm">Your details pass the form checks. Submission is unavailable until AMB enables application processing. No charge has been made.</p>}
    <Button type="submit" className="h-11"><FileCheck2 />Review application</Button>
  </form>;
}