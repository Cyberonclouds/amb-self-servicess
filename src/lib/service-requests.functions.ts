import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { profileSchema, requestSchema } from "@/lib/service-requests";

export const saveProfile = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).inputValidator(profileSchema).handler(async ({ data, context }) => {
  const { error } = await context.supabase.from("profiles").upsert({ ...data, user_id: context.userId, updated_at: new Date().toISOString() });
  return { ok: !error, message: error ? "Your profile could not be saved. Please try again." : "Profile saved" };
});
export const submitApplication = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).inputValidator(requestSchema).handler(async ({ data, context }) => {
  const allPaths = [data.values, ...data.proprietors].flatMap(v => Object.values(v).filter(value => /^[0-9a-f-]{36}\//.test(value)));
  if (allPaths.some(path => !path.startsWith(`${context.userId}/`))) return { ok: false as const, message: "Document ownership could not be verified.", id: "" };
  const { data: id, error } = await context.supabase.rpc("submit_service_request", { _service: data.service, _details: { values: data.values, proprietors: data.proprietors, attested: data.attested, consent: true, request_key: data.requestKey } });
  if (error) return {
    ok: false as const,
    message: error.message.includes("Insufficient") ? "Insufficient wallet balance. Please fund your wallet." : error.message.toLowerCase().includes("blocked") ? "Your account is blocked. Please contact AMB Tech." : error.message.toLowerCase().includes("unknown service") ? "This service is not available yet. No wallet charge has been made." : error.message.toLowerCase().includes("permission denied") ? "Service request submission is not enabled yet. No wallet charge has been made." : "Application could not be submitted. Please check your details and try again.",
    id: "",
  };
  return { ok: true as const, message: "Application submitted to AMB staff", id: id ?? "" };
});