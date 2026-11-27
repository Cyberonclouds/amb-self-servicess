import { supabase } from "@/integrations/supabase/client";

export const SESSION_FEE = 500;
export const SELF_SERVICES = ["CAC", "Court Affidavit"] as const;
export const CAC_TYPES = ["Business Name", "Limited Liability", "NGO", "PLC"];

export type Access = { token: string; service: string; type: string | null; name: string; expires_at: string; uses_left: number; url: string; otp_code: string; username: string; password: string };

export function naira(n: number) { return `${n < 0 ? "-" : ""}₦${Math.abs(n).toLocaleString()}`; }

export function countdown(ms: number) {
  if (ms <= 0) return "Expired";
  const d = Math.floor(ms / 864e5), h = Math.floor(ms / 36e5) % 24, m = Math.floor(ms / 6e4) % 60, s = Math.floor(ms / 1e3) % 60;
  return `${d}d ${h}h ${m}m ${s}s`;
}

export async function isAdmin(userId: string) {
  const { data } = await supabase.from("user_roles").select("role").eq("user_id", userId).eq("role", "admin");
  return (data?.length ?? 0) > 0;
}

export async function isSuperAdmin(userId: string) {
  const { data } = await supabase.from("user_roles").select("role").eq("user_id", userId).eq("role", "super_admin");
  return (data?.length ?? 0) > 0;
}
