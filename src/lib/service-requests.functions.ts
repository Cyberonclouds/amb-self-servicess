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