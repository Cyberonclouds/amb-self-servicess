import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ChevronDown, ChevronUp, FileText, RefreshCw } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { naira } from "@/lib/amb";
import { cacDocumentsFor, downloadCacPdf } from "@/lib/cac-pdfs";
import {
  PROPRIETOR_FIELDS,
  SERVICE_FORMS,
  isCacRegistrationService,
  isFieldVisible,
  rejectionReason,
  requestStatusLabel,
  type ServiceForm,
  type ServiceName,
} from "@/lib/service-requests";
import { resubmitServiceQuery } from "@/lib/service-requests.functions";
import type { Database } from "@/integrations/supabase/types";

type ServiceRequestRow = Database["public"]["Tables"]["service_requests"]["Row"];
type RequestDetails = {
  values?: Record<string, unknown>;
  proprietors?: Record<string, unknown>[];
  attested?: boolean;
  consent?: boolean;
  rejection_reason?: string | undefined;
  query_response?: string | undefined;
  query_responses?:
    | { response?: string | undefined; submitted_at?: string | undefined }[]
    | undefined;
};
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
    rejection_reason:
      typeof value["rejection_reason"] === "string"
        ? value["rejection_reason"].trim()
        : undefined,
    query_response:
      typeof value["query_response"] === "string" ? value["query_response"].trim() : undefined,
    query_responses: Array.isArray(value["query_responses"])
      ? value["query_responses"]
          .filter(
            (entry): entry is Record<string, unknown> =>
              Boolean(entry) && typeof entry === "object" && !Array.isArray(entry),
          )
          .map((entry) => ({
            response: typeof entry["response"] === "string" ? entry["response"] : "",
            submitted_at:
              typeof entry["submitted_at"] === "string" ? entry["submitted_at"] : undefined,
          }))
      : undefined,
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
          if (!isFieldVisible(spec, values)) return false;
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
        const proprietorFields = proprietor["name"]
          ? [
              ...PROPRIETOR_FIELDS,
              { name: "name", label: "Name of Proprietor", kind: "text" as const },
            ]
          : PROPRIETOR_FIELDS;
        const fields = proprietorFields.filter((spec) => {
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
      {parsed.rejection_reason && (
        <div className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-xs">
          <p className="font-semibold text-destructive">
            {isCacRegistrationService(service) ? "Query / rejection reason" : "Rejection reason"}
          </p>
          <p className="mt-1 whitespace-pre-wrap">{parsed.rejection_reason}</p>
        </div>
      )}
      {(() => {
        const responses =
          parsed.query_responses?.length
            ? parsed.query_responses
            : parsed.query_response
              ? [{ response: parsed.query_response }]
              : [];
        if (!responses.length) return null;
        return (
          <div className="rounded-md border border-primary/30 bg-secondary/40 p-3 text-xs">
            <p className="font-semibold text-primary">Customer query responses</p>
            <div className="mt-2 space-y-2">
              {responses.map((entry, index) => (
                <div key={index}>
                  <p className="whitespace-pre-wrap">{entry.response || "—"}</p>
                  {entry.submitted_at && (
                    <p className="mt-1 text-muted-foreground">
                      {new Date(entry.submitted_at).toLocaleString()}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        );
      })()}
      {form.attestation && (
        <p className="text-xs text-muted-foreground">
          Attestation:{" "}
          <b className={parsed.attested ? "text-success" : "text-destructive"}>
            {parsed.attested ? "Confirmed" : "Not confirmed"}
          </b>
        </p>
      )}
      <p className="text-xs text-muted-foreground">
        Submission consent:{" "}
        <b className={parsed.consent ? "text-success" : "text-destructive"}>
          {parsed.consent ? "Given" : "Missing"}
        </b>
      </p>
    </div>
  );
}

export function ServiceRequestsManager({ canOpenForms = false }: { canOpenForms?: boolean }) {
  const qc = useQueryClient();
  const [msg, setMsg] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState("");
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
  const updateStatus = async (
    row: ServiceRequestRow,
    status: "Processing" | "Completed" | "Rejected",
    reason?: string,
  ) => {
    setMsg("");
    const current =
      row.details && typeof row.details === "object" && !Array.isArray(row.details)
        ? (row.details as Record<string, unknown>)
        : {};
    const details: Record<string, unknown> = {
      ...current,
      status_updated_at: new Date().toISOString(),
    };
    delete details["rejection_reason"];
    if (status === "Rejected") details["rejection_reason"] = reason?.trim() ?? "";
    const { error } = await supabase
      .from("service_requests")
      .update({
        status,
        details: details as unknown as ServiceRequestRow["details"],
      })
      .eq("id", row.id);
    setMsg(
      error
        ? error.message
        : status === "Processing"
          ? "Request approved. The customer now sees Under Review."
          : status === "Completed"
            ? "Request marked Completed."
            : isCacRegistrationService(row.service)
              ? "Rejected. The customer now sees a query and can respond and resubmit."
              : "Request rejected. The customer can now see the reason.",
    );
    if (!error) {
      setRejectingId(null);
      setRejectReason("");
    }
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
          const respondable = row.status === "Pending" || row.status === "Processing";
          const isCac = isCacRegistrationService(row.service);
          const reason = rejectionReason(row.details);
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
                  <p className="mt-1 text-xs">
                    Status:{" "}
                    <span className="rounded-full bg-secondary px-2 py-0.5 font-semibold text-primary">
                      {requestStatusLabel(row.status)}
                    </span>
                  </p>
                  {row.status === "Rejected" && (
                    <p className="mt-1 text-xs text-destructive">
                      {isCac ? "Query" : "Rejection reason"}: {reason || "No reason provided."}
                    </p>
                  )}
                </div>
                <div className="flex flex-wrap items-center justify-end gap-2">
                  {row.status === "Pending" && (
                    <button
                      type="button"
                      onClick={() => void updateStatus(row, "Processing")}
                      className="rounded-md border border-primary bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground hover:bg-primary/90"
                    >
                      Approve
                    </button>
                  )}
                  {row.status === "Processing" && (
                    <button
                      type="button"
                      onClick={() => void updateStatus(row, "Completed")}
                      className="rounded-md border border-success bg-success px-3 py-2 text-xs font-semibold text-primary-foreground hover:bg-success/90"
                    >
                      Completed
                    </button>
                  )}
                  {respondable && (
                    <button
                      type="button"
                      onClick={() => {
                        setMsg("");
                        setRejectingId(rejectingId === row.id ? null : row.id);
                        setRejectReason("");
                      }}
                      className="rounded-md border border-destructive px-3 py-2 text-xs font-semibold text-destructive hover:bg-destructive/10"
                    >
                      Rejected
                    </button>
                  )}
                  {canOpenForms && (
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
                      {open ? "Close form" : "Open form"}
                    </button>
                  )}
                </div>
              </div>
              {rejectingId === row.id && (
                <div className="border-t border-border bg-muted/20 p-3">
                  <label className="block text-xs font-semibold">
                    {isCac ? "Query for the customer" : "Rejection reason"}
                    <textarea
                      rows={2}
                      maxLength={500}
                      value={rejectReason}
                      onChange={(e) => setRejectReason(e.target.value)}
                      placeholder={
                        isCac
                          ? "Explain what the customer must correct"
                          : "Explain why this request is rejected"
                      }
                      className="mt-2 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                    />
                  </label>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (!rejectReason.trim()) {
                          setMsg(
                            isCac
                              ? "Enter a query for the customer before rejecting this request."
                              : "Enter a rejection reason before rejecting this request.",
                          );
                          return;
                        }
                        void updateStatus(row, "Rejected", rejectReason);
                      }}
                      className="rounded-md bg-destructive px-3 py-2 text-xs font-semibold text-destructive-foreground hover:bg-destructive/90"
                    >
                      Confirm Rejection
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setRejectingId(null);
                        setRejectReason("");
                      }}
                      className="rounded-md border border-border px-3 py-2 text-xs font-semibold hover:bg-muted"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
              {canOpenForms && open && (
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

function CacQueryResponse({ row }: { row: ServiceRequestRow }) {
  const qc = useQueryClient();
  const resubmit = useServerFn(resubmitServiceQuery);
  const [response, setResponse] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const reason = rejectionReason(row.details);
  const submit = async () => {
    setMsg("");
    if (!response.trim()) return setMsg("Enter your response to the query.");
    setBusy(true);
    try {
      const result = await resubmit({
        data: { requestId: row.id, response: response.trim() },
      });
      if (!result.ok) return setMsg(result.message);
      setResponse("");
      setMsg(result.message);
      qc.invalidateQueries({ queryKey: ["my-service-requests"] });
      qc.invalidateQueries({ queryKey: ["service-requests"] });
    } catch {
      setMsg("Your query response could not be submitted. Please try again.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="mt-2 space-y-2 rounded-md border border-destructive/30 bg-destructive/10 p-3 text-destructive">
      <p>
        <b>Query:</b> {reason || "Please review your registration details and resubmit."}
      </p>
      <label className="block font-semibold">
        Complete the query
        <textarea
          rows={3}
          maxLength={1000}
          value={response}
          onChange={(e) => {
            setResponse(e.target.value);
            setMsg("");
          }}
          placeholder="Explain how you have corrected the query..."
          className="mt-1 w-full rounded-md border border-input bg-background p-2 text-sm text-foreground"
        />
      </label>
      <button
        type="button"
        disabled={busy}
        onClick={() => void submit()}
        className="rounded-md bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground disabled:opacity-50"
      >
        {busy ? "Submitting..." : "Submit query & resubmit"}
      </button>
      {msg && (
        <p role="status" className="text-xs">
          {msg}
        </p>
      )}
    </div>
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
        {rows.map((row) => {
          const reason = rejectionReason(row.details);
          const isCac = isCacRegistrationService(row.service);
          const documents = row.status === "Completed" ? cacDocumentsFor(row.service) : [];
          const queryCount = parseDetails(row.details).query_responses?.length ?? 0;
          return (
            <div key={row.id} className="rounded-lg border border-border p-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold">{row.service}</p>
                <span className="rounded-full bg-secondary px-2 py-0.5 font-semibold text-primary">
                  {requestStatusLabel(row.status)}
                </span>
              </div>
              <p className="mt-1 text-muted-foreground">
                Ref {row.id.slice(0, 8).toUpperCase()} ·{" "}
                {new Date(row.created_at).toLocaleString()}
              </p>
              <p className="mt-1 font-semibold">Fee: {naira(row.fee)}</p>
              {isCac && queryCount > 0 && row.status !== "Rejected" && (
                <p className="mt-1 text-muted-foreground">
                  Query response submitted ({queryCount}).
                </p>
              )}
              {row.status === "Rejected" && isCac && <CacQueryResponse row={row} />}
              {row.status === "Rejected" && !isCac && (
                <p className="mt-2 rounded-md border border-destructive/30 bg-destructive/10 p-2 text-destructive">
                  <b>Rejection reason:</b> {reason || "No reason provided."}
                </p>
              )}
              {row.status === "Completed" && documents.length > 0 && (
                <div className="mt-3 space-y-2">
                  <p className="font-semibold">Download completed documents</p>
                  <div className="flex flex-wrap gap-2">
                    {documents.map((document) => (
                      <button
                        key={document.kind}
                        type="button"
                        onClick={() => downloadCacPdf(row, document.kind)}
                        className="rounded-md border border-primary px-3 py-2 text-xs font-semibold text-primary hover:bg-secondary"
                      >
                        {document.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          );
        })}
        {!requests.isLoading && rows.length === 0 && (
          <p className="text-xs text-muted-foreground">No service requests yet.</p>
        )}
      </div>
    </section>
  );
}
