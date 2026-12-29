import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useRouteContext } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Plus, Trash2, FileCheck2, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import {
  NIGERIAN_STATES,
  PROPRIETOR_FIELDS,
  SERVICE_FORMS,
  isFieldVisible,
  validateRequest,
  type FieldSpec,
  type ServiceForm,
  type ServiceName,
} from "@/lib/service-requests";
import { submitApplication } from "@/lib/service-requests.functions";
import { naira } from "@/lib/amb";
import { usePrices } from "@/lib/prices";

const FIELD_CLASS =
  "mt-2 min-h-11 w-full rounded-md border border-input bg-background px-3 py-2 text-sm";
const FILE_EXTENSION = (file: File) => {
  const name = file.name.toLowerCase();
  if (name.endsWith(".png")) return "png";
  if (name.endsWith(".pdf")) return "pdf";
  return "jpg";
};
const requestId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

function RequestField({
  spec,
  value,
  onChange,
  prefix,
}: {
  spec: FieldSpec;
  value: unknown;
  onChange: (v: string | File | undefined) => void;
  prefix: string;
}) {
  const id = `${prefix}-${spec.name}`;
  const text = typeof value === "string" ? value : "";
  const choices =
    spec.kind === "state"
      ? NIGERIAN_STATES
      : spec.kind === "gender"
        ? ["Male", "Female"]
        : spec.kind === "select"
          ? (spec.options ?? [])
          : null;
  return (
    <label
      htmlFor={id}
      className={`block min-w-0 text-xs font-semibold ${spec.kind === "textarea" ? "sm:col-span-2" : ""}`}
    >
      {spec.label} {!spec.optional && <span className="text-destructive">*</span>}
      {spec.optional && <span className="font-normal text-muted-foreground"> (optional)</span>}
      {choices ? (
        <select
          id={id}
          value={text}
          onChange={(e) => onChange(e.target.value)}
          className={FIELD_CLASS}
        >
          <option value="">Select {spec.label}</option>
          {choices.map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      ) : spec.kind === "file" ? (
        <input
          id={id}
          type="file"
          accept="image/jpeg,image/png,application/pdf"
          onChange={(e) => onChange(e.target.files?.[0])}
          className={`${FIELD_CLASS} file:mr-2 file:rounded file:border-0 file:bg-secondary file:px-2 file:py-1 file:text-primary`}
        />
      ) : spec.kind === "textarea" ? (
        <textarea
          id={id}
          rows={3}
          maxLength={500}
          value={text}
          onChange={(e) => onChange(e.target.value)}
          className={FIELD_CLASS}
        />
      ) : (
        <input
          id={id}
          type={
            spec.kind === "email"
              ? "email"
              : spec.kind === "date" || spec.kind === "dob"
                ? "date"
                : "text"
          }
          max={spec.kind === "dob" ? new Date().toISOString().slice(0, 10) : undefined}
          inputMode={
            ["phone", "digits11", "account", "year"].includes(spec.kind) ? "numeric" : "text"
          }
          maxLength={
            spec.kind === "phone" || spec.kind === "digits11"
              ? 11
              : spec.kind === "account"
                ? 10
                : spec.kind === "year"
                  ? 4
                  : 500
          }
          value={text}
          onChange={(e) => onChange(e.target.value)}
          className={FIELD_CLASS}
        />
      )}
    </label>
  );
}

export function ServiceRequestForm({ service }: { service: ServiceName }) {
  const form: ServiceForm = SERVICE_FORMS[service];
  const { user } = useRouteContext({ from: "/_authenticated" });
  const qc = useQueryClient();
  const submit = useServerFn(submitApplication);
  const price = usePrices();
  const [values, setValues] = useState<Record<string, unknown>>({});
  const [proprietors, setProprietors] = useState<Record<string, unknown>[]>(
    Array.from({ length: form.proprietors?.min ?? 0 }, () => ({})),
  );
  const [attested, setAttested] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [busy, setBusy] = useState(false);
  const [generation, setGeneration] = useState(0);
  // Keep one idempotency key per unchanged form so retrying after a network
  // error cannot charge the wallet twice; a successful submit starts a new key.
  const requestKey = useRef(requestId());
  const resetRequestKey = () => {
    requestKey.current = requestId();
  };
  const selectedPricing = form.pricing
    ? form.pricing.options[String(values[form.pricing.field] ?? "")]
    : undefined;
  const fee = form.pricing
    ? selectedPricing
      ? price(selectedPricing.priceKey, selectedPricing.fee)
      : null
    : price(`Form:${form.service}`, form.fee);

  const uploadFile = async (file: File, label: string, uploaded: string[]) => {
    const path = `${user.id}/${requestId()}.${FILE_EXTENSION(file)}`;
    const { error: uploadError } = await supabase.storage
      .from("request-files")
      .upload(path, file, { upsert: false });
    if (uploadError) throw new Error(`Could not upload ${label}: ${uploadError.message}`);
    uploaded.push(path);
    return path;
  };

  const onReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setSuccess("");
    const invalid = validateRequest(form, values, proprietors, attested);
    if (invalid) return setError(invalid);
    if (fee === null) return setError("Select the service option to see its fee.");
    setError("");
    if (
      !confirm(
        `₦${fee.toLocaleString()} will be deducted from your wallet for ${form.title}. Continue?`,
      )
    )
      return;
    setBusy(true);
    const uploaded: string[] = [];
    const attemptKey = requestKey.current;
    try {
      const serializedValues: Record<string, string> = {};
      for (const section of form.sections)
        for (const spec of section.fields) {
          if (!isFieldVisible(spec, values)) continue;
          const value = values[spec.name];
          if (spec.kind === "file")
            serializedValues[spec.name] =
              value instanceof File ? await uploadFile(value, spec.label, uploaded) : "";
          else serializedValues[spec.name] = typeof value === "string" ? value.trim() : "";
        }
      const serializedProprietors: Record<string, string>[] = [];
      for (const [index, proprietor] of proprietors.entries()) {
        const serialized: Record<string, string> = {};
        for (const spec of PROPRIETOR_FIELDS) {
          const value = proprietor[spec.name];
          if (spec.kind === "file")
            serialized[spec.name] =
              value instanceof File
                ? await uploadFile(value, `Proprietor ${index + 1} ${spec.label}`, uploaded)
                : "";
          else serialized[spec.name] = typeof value === "string" ? value.trim() : "";
        }
        serializedProprietors.push(serialized);
      }
      const result = await submit({
        data: {
          service,
          consent: true,
          requestKey: attemptKey,
          values: serializedValues,
          proprietors: serializedProprietors,
          attested,
        },
      });
      if (!result.ok) throw new Error(result.message);
      setSuccess(
        `Application submitted to AMB staff and is Pending. Reference: ${result.id.slice(0, 8).toUpperCase()}${fee ? ` · ₦${fee.toLocaleString()} charged` : ""}`,
      );
      setValues({});
      setProprietors(Array.from({ length: form.proprietors?.min ?? 0 }, () => ({})));
      setAttested(false);
      resetRequestKey();
      setGeneration((g) => g + 1);
      qc.invalidateQueries();
    } catch (err) {
      if (uploaded.length) await supabase.storage.from("request-files").remove(uploaded);
      setError(
        err instanceof Error
          ? err.message
          : "Application could not be submitted. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <form key={generation} noValidate onSubmit={onReview} className="space-y-7">
      <div className="border-l-4 border-success bg-success/10 p-4">
        <p className="font-semibold">
          {form.title}
          {fee !== null ? ` · ${naira(fee)}` : ""}
        </p>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{form.intro}</p>
      </div>
      <p
        role="status"
        className="flex gap-2 border-l-2 border-primary bg-secondary/40 p-3 text-xs leading-relaxed"
      >
        <ShieldCheck className="h-4 w-4 shrink-0 text-primary" />
        {fee !== null
          ? `When you submit, ₦${fee.toLocaleString()} will be deducted from your wallet and your application will be sent to the AMB admin dashboard.`
          : "Select the service option above to see the applicable fee."}
      </p>
      {form.sections.map((section) => {
        const fields = section.fields.filter((spec) => isFieldVisible(spec, values));
        if (!fields.length) return null;
        return (
          <section key={section.title} className="space-y-4">
            <h3 className="border-b border-border pb-3 text-lg font-semibold">{section.title}</h3>
            {form.proprietors && section === form.sections[0] && (
              <label className="block text-xs font-semibold">
                Classification
                <input
                  readOnly
                  value={
                    form.title === "Company" ? "Company Registration" : "Business Name Registration"
                  }
                  className="mt-2 h-11 w-full rounded-md border border-input bg-muted px-3 text-sm"
                />
              </label>
            )}
            <div className="grid gap-5 sm:grid-cols-2">
              {fields.map((spec) => (
                <RequestField
                  key={spec.name}
                  spec={spec}
                  prefix={service}
                  value={values[spec.name]}
                  onChange={(v) => {
                    setValues({ ...values, [spec.name]: v });
                    resetRequestKey();
                    setSuccess("");
                  }}
                />
              ))}
            </div>
          </section>
        );
      })}
      {proprietors.map((p, index) => (
        <section key={index} className="space-y-4 border-t border-border pt-5">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold">Proprietor {index + 1}</h3>
            {index >= (form.proprietors?.min ?? 0) && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={`Remove proprietor ${index + 1}`}
                onClick={() => {
                  setProprietors(proprietors.filter((_, i) => i !== index));
                  resetRequestKey();
                  setSuccess("");
                }}
              >
                <Trash2 />
              </Button>
            )}
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            {PROPRIETOR_FIELDS.map((spec) => (
              <RequestField
                key={spec.name}
                prefix={`proprietor-${index}`}
                spec={spec}
                value={p[spec.name]}
                onChange={(v) => {
                  setProprietors(
                    proprietors.map((old, i) => (i === index ? { ...old, [spec.name]: v } : old)),
                  );
                  resetRequestKey();
                  setSuccess("");
                }}
              />
            ))}
          </div>
        </section>
      ))}
      {form.proprietors && (
        <Button
          type="button"
          variant="outline"
          disabled={proprietors.length >= 10}
          onClick={() => {
            setProprietors([...proprietors, {}]);
            resetRequestKey();
            setSuccess("");
          }}
        >
          <Plus />
          Add more proprietor
        </Button>
      )}
      {form.attestation && (
        <label className="flex items-start gap-3 border-t border-border pt-5 text-sm leading-relaxed">
          <input
            type="checkbox"
            checked={attested}
            onChange={(e) => {
              setAttested(e.target.checked);
              resetRequestKey();
              setSuccess("");
            }}
            className="mt-1 h-4 w-4 shrink-0 accent-primary"
          />
          {form.attestation}
        </label>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      {success && (
        <p role="status" className="border-l-2 border-success bg-success/10 p-4 text-sm">
          {success}
        </p>
      )}
      <Button type="submit" className="h-11" disabled={busy}>
        <FileCheck2 />
        {busy
          ? "Submitting application…"
          : fee !== null
            ? `Pay ${naira(fee)} & submit application`
            : "Submit application"}
      </Button>
    </form>
  );
}
