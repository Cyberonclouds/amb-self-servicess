import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { isCacRegistrationService, profileSchema, queryResponseSchema, requestSchema } from "@/lib/service-requests";

export const saveProfile = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).inputValidator(profileSchema).handler(async ({ data, context }) => {
  const { error } = await context.supabase.from("profiles").upsert({ ...data, user_id: context.userId, updated_at: new Date().toISOString() });
  return { ok: !error, message: error ? "Your profile could not be saved. Please try again." : "Profile saved" };
});
export const submitApplication = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).inputValidator(requestSchema).handler(async ({ data, context }) => {
  const allPaths = [data.values, ...data.proprietors].flatMap(v => Object.values(v).filter(value => /^[0-9a-f-]{36}\//.test(value)));
  if (allPaths.some(path => !path.startsWith(`${context.userId}/`))) return { ok: false as const, message: "Document ownership could not be verified.", id: "" };
  const { data: id, error } = await context.supabase.rpc("submit_service_request", { _service: data.service, _details: { values: data.values, proprietors: data.proprietors, attested: data.attested, consent: true, request_key: data.requestKey } });
  if (error) {
    const msg = error.message.toLowerCase();
    return {
      ok: false as const,
      message: msg.includes("insufficient") ? "Insufficient wallet balance. Please fund your wallet."
        : msg.includes("blocked") ? "Your account is blocked. Please contact AMB Tech."
        : msg.includes("unknown service") ? "This service is not available yet. No wallet charge has been made."
        : msg.includes("permission denied") ? "Service request submission is not enabled yet. No wallet charge has been made."
        : msg.includes("invalid nin modification") ? "Select a valid NIN modification type."
        : msg.includes("invalid bvn modification") ? "Select a valid BVN modification type."
        : msg.includes("invalid form details") ? "Some application details are invalid. Please check the form and try again."
        : msg.includes("document ownership") ? "Document ownership could not be verified. Please re-upload your documents."
        : msg.includes("wallet unavailable") ? "Your wallet could not be loaded. Please contact AMB Tech."
        : msg.includes("sign in") ? "Please sign in again to submit your application."
        : msg.includes("duplicate key") ? "This application was already submitted. Check your service requests before retrying."
        : "Application could not be submitted. Please check your details and try again.",
      id: "",
    };
  }
  return { ok: true as const, message: "Application submitted to AMB staff", id: id ?? "" };
});
export const resubmitServiceQuery = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).inputValidator(queryResponseSchema).handler(async ({ data, context }) => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: row, error } = await supabaseAdmin
    .from("service_requests")
    .select("id, user_id, service, status, details")
    .eq("id", data.requestId)
    .eq("user_id", context.userId)
    .maybeSingle();
  if (error || !row) return { ok: false as const, message: "We could not load this request. Please try again." };
  if (!isCacRegistrationService(row.service)) return { ok: false as const, message: "Only CAC registration queries can be resubmitted here." };
  if (row.status !== "Rejected") return { ok: false as const, message: "This request is not waiting for a query response." };
  const now = new Date().toISOString();
  const current = row.details && typeof row.details === "object" && !Array.isArray(row.details)
    ? { ...(row.details as Record<string, unknown>) }
    : {};
  const history = Array.isArray(current["query_responses"]) ? [...current["query_responses"]] : [];
  history.push({ response: data.response, submitted_at: now });
  const details: Record<string, unknown> = {
    ...current,
    query_response: data.response,
    query_responses: history,
    resubmitted_at: now,
    status_updated_at: now,
  };
  delete details["rejection_reason"];
  const { error: updateError } = await supabaseAdmin
    .from("service_requests")
    .update({ status: "Pending", details: details as unknown as typeof row.details })
    .eq("id", row.id)
    .eq("user_id", context.userId)
    .eq("status", "Rejected");
  if (updateError) return { ok: false as const, message: "Your query response could not be submitted. Please try again." };
  return { ok: true as const, message: "Query response submitted. Your CAC registration is now Pending." };
});