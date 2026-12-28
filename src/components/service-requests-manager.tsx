import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronDown, ChevronUp, FileText, RefreshCw } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { naira } from "@/lib/amb";
import {
  PROPRIETOR_FIELDS,
  SERVICE_FORMS,
  type ServiceForm,
  type ServiceName,
} from "@/lib/service-requests";
import type { Database } from "@/integrations/supabase/types";

type ServiceRequestRow = Database["public"]["Tables"]["service_requests"]["Row"];
type RequestDetails = {
  values?: Record<string, unknown>;
  proprietors?: Record<string, unknown>[];
  attested?: boolean;
  consent?: boolean;
};
const STATUSES = ["Pending", "Processing", "Completed", "Rejected"] as const;
const FILE_PATH = /^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(pdf|jpg|png)$/i;

function parseDetails(details: unknown): RequestDetails {
  if (!details || typeof details !== "object" || Array.isArray(details)) return {};
  const value = details as Record<string, unknown>;
  return {
    values:
      value["values"] && typeof value["values"] === "object" && !Array.isArray(value["values"])
        ? (value["values"] as Record<string, unknown>)
        : {},
    proprietors: Array.isArray(value["proprietors"])
      ? value["proprietors"].filter(
          (p): p is Record<string, unknown> =>
            Boolean(p) && typeof p === "object" && !Array.isArray(p),
        )
      : [],
    attested: value["attested"] === true,
    consent: value["consent"] === true,
  };
}

function FileLink({ path, label }: { path: string; label: string }) {
  const file = useQuery({
    queryKey: ["request-file", path],
    queryFn: async () => {
      const { data, error } = await supabase.storage
        .from("request-files")
        .createSignedUrl(path, 60 * 60);
      if (error) throw error;
      return data.signedUrl;
    },
    staleTime: 30 * 60 * 1000,
    retry: false,
  });
  if (file.isError) return <span className="text-destructive">File unavailable</span>;
  if (file.isLoading) return <span className="text-muted-foreground">Preparing file…</span>;
  return (
    <a
      href={file.data}
      target="_blank"
      rel="noreferrer"
      className="font-semibold text-primary underline"
    >
      {label}
    </a>
  );
}

function Detail({ label, value, file = false }: { label: string; value: unknown; file?: boolean }) {
  const text = typeof value === "string" ? value : JSON.stringify(value);
  return (
    <div className="rounded-md border border-border p-2 text-xs">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="mt-1 break-words font-medium">
        {file || FILE_PATH.test(text) ? (
          <FileLink path={text} label={`Open ${label}`} />
        ) : (
          text || "—"
        )}
      </dd>
    </div>
  );
}

function RequestDetailsView({ service, details }: { service: string; details: unknown }) {
  const form = SERVICE_FORMS[service as ServiceName] as ServiceForm | undefined;
  const parsed = parseDetails(details);
  const values = parsed.values ?? {};
  if (!form)
    return (
      <pre className="overflow-x-auto rounded-md bg-muted p-3 text-xs">
        {JSON.stringify(details, null, 2)}
      </pre>
    );
  const known = new Set(
    form.sections.flatMap((section) => section.fields.map((spec) => spec.name)),
  );
  const extras = Object.entries(values).filter(
    ([key, value]) =>
      !known.has(key) && value !== undefined && value !== null && String(value) !== "",
  );
  return (
    <div className="space-y-4">
      {form.sections.map((section) => {
        const fields = section.fields.filter((spec) => {
          const value = values[spec.name];
          return value !== undefined && value !== null && String(value) !== "";
        });
        if (!fields.length) return null;
        return (
          <div key={section.title}>
            <p className="text-xs font-bold uppercase tracking-wide text-primary">
              {section.title}
            </p>
            <dl className="mt-2 grid gap-2 sm:grid-cols-2">
              {fields.map((spec) => (
                <Detail
                  key={spec.name}
                  label={spec.label}
                  value={values[spec.name]}
                  file={spec.kind === "file"}
                />
              ))}
            </dl>
          </div>
        );
      })}
      {extras.length > 0 && (
        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-primary">
            Additional Details
          </p>
          <dl className="mt-2 grid gap-2 sm:grid-cols-2">
            {extras.map(([key, value]) => (
              <Detail key={key} label={key.replace(/_/g, " ")} value={value} />
            ))}
          </dl>
        </div>
      )}
      {(parsed.proprietors ?? []).map((proprietor, index) => {
        const fields = PROPRIETOR_FIELDS.filter((spec) => {
          const value = proprietor[spec.name];
          return value !== undefined && value !== null && String(value) !== "";
        });
        if (!fields.length) return null;
        return (
          <div key={index}>
            <p className="text-xs font-bold uppercase tracking-wide text-primary">
              Proprietor {index + 1}
            </p>
            <dl className="mt-2 grid gap-2 sm:grid-cols-2">
              {fields.map((spec) => (
                <Detail
                  key={spec.name}
                  label={spec.label}
                  value={proprietor[spec.name]}
                  file={spec.kind === "file"}
                />
              ))}
            </dl>
          </div>
        );
      })}
      {form.attestation && (
        <p className="text-xs text-muted-foreground">
          Attestation:{" "}
          <b className={parsed.attested ? "text-success" : "text-destructive"}>
            {parsed.attested ? "Confirmed" : "Not confirmed"}
          </b>
        </p>
      )}
    </div>
  );
}

export function ServiceRequestsManager() {
  const qc = useQueryClient();
  const [msg, setMsg] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const requests = useQuery({
    queryKey: ["service-requests"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("service_requests")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });
  const rows: ServiceRequestRow[] = requests.data ?? [];
  const updateStatus = async (id: string, status: string) => {
    setMsg("");
    const { error } = await supabase.from("service_requests").update({ status }).eq("id", id);
    setMsg(error ? error.message : `Request marked ${status}`);
    qc.invalidateQueries({ queryKey: ["service-requests"] });
    qc.invalidateQueries({ queryKey: ["my-service-requests"] });
  };
  return (
    <section className="rounded-xl border border-border bg-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <FileText className="h-4 w-4 text-primary" />
            Service requests
          </h2>
          <p className="text-xs text-muted-foreground">
            Paid customer applications and uploaded documents submitted for processing.
          </p>
        </div>
        <button
          type="button"
          className="flex items-center gap-2 rounded-md border border-border px-3 py-2 text-xs font-semibold hover:bg-muted"
          onClick={() => requests.refetch()}
        >
          <RefreshCw className={`h-3.5 w-3.5 ${requests.isFetching ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>
      {msg && (
        <p role="status" className="mt-3 rounded-lg bg-muted px-3 py-2 text-sm">
          {msg}
        </p>
      )}
      {requests.isError && (
        <p role="alert" className="mt-3 text-sm text-destructive">
          Could not load service requests.
        </p>
      )}
      {!requests.isLoading && rows.length === 0 && (
        <p className="mt-4 text-xs text-muted-foreground">No service requests yet.</p>
      )}
      <div className="mt-4 space-y-3">
        {rows.map((row) => {
          const open = openId === row.id;
          return (
            <article key={row.id} className="rounded-lg border border-border">
              <div className="flex flex-wrap items-start justify-between gap-3 p-3">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{row.service}</p>
                  <p className="mt-1 break-words text-xs text-muted-foreground">
                    {row.user_email ?? row.user_id} · Ref {row.id.slice(0, 8).toUpperCase()} ·{" "}
                    {new Date(row.created_at).toLocaleString()}
                  </p>
                  <p className="mt-1 text-xs font-semibold">Fee charged: {naira(row.fee)}</p>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    aria-label={`Status for request ${row.id.slice(0, 8)}`}
                    value={row.status}
                    onChange={(e) => updateStatus(row.id, e.target.value)}
                    className="h-9 rounded-md border border-input bg-background px-2 text-xs"
                  >
                    {STATUSES.map((status) => (
                      <option key={status}>{status}</option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => setOpenId(open ? null : row.id)}
                    aria-expanded={open}
                    className="flex items-center gap-1 rounded-md border border-border px-3 py-2 text-xs font-semibold hover:bg-muted"
                  >
                    {open ? (
                      <ChevronUp className="h-3.5 w-3.5" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5" />
                    )}
                    {open ? "Hide" : "View"} details
                  </button>
                </div>
              </div>
              {open && (
                <div className="border-t border-border bg-muted/30 p-3">
                  <RequestDetailsView service={row.service} details={row.details} />
                </div>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}

export function MyServiceRequests({ userId }: { userId: string }) {
  const requests = useQuery({
    queryKey: ["my-service-requests", userId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("service_requests")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(20);
      if (error) throw error;
      return data ?? [];
    },
  });
  const rows: ServiceRequestRow[] = requests.data ?? [];
  return (
    <section className="rounded-xl border border-border bg-card p-5">
      <h3 className="flex items-center gap-2 text-lg font-semibold">
        <FileText className="h-4 w-4 text-primary" />
        My service requests
      </h3>
      <p className="text-xs text-muted-foreground">
        Status of applications you submitted for manual processing.
      </p>
      <div className="mt-4 grid gap-3 md:grid-cols-2">
        {rows.map((row) => (
          <div key={row.id} className="rounded-lg border border-border p-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-semibold">{row.service}</p>
              <span className="rounded-full bg-secondary px-2 py-0.5 font-semibold text-primary">
                {row.status}
              </span>
            </div>
            <p className="mt-1 text-muted-foreground">
              Ref {row.id.slice(0, 8).toUpperCase()} · {new Date(row.created_at).toLocaleString()}
            </p>
            <p className="mt-1 font-semibold">Fee: {naira(row.fee)}</p>
          </div>
        ))}
        {!requests.isLoading && rows.length === 0 && (
          <p className="text-xs text-muted-foreground">No service requests yet.</p>
        )}
      </div>
    </section>
  );
}
