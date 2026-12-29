import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { BVN_MOD_CATEGORIES, BVN_MODIFICATION_OPTIONS, BVN_VERIFICATIONS } from "./bvn";
import { NIN_IPE_FEE, NIN_MODIFICATIONS, NIN_PERSONALIZATION_FEE, NIN_VALIDATION_PURPOSES, NIN_VERIFY_BY_NIN, NIN_VERIFY_BY_PHONE, NIN_VERIFY_DEMOGRAPHIC_FEE } from "./nin";
import { SERVICE_FORMS, type ServiceForm } from "./service-requests";
import { PREMIUM_SWITCH_FEE, PREMIUM_UPGRADE_FEE, SILVER_FEE } from "./membership";

export type PriceItem = { key: string; group: string; label: string; price: number };

/** Every priced AMB service with its default. Super admin overrides live in `service_prices` by key. */
export const PRICE_ITEMS: PriceItem[] = [
  { key: "Self Services", group: "Self Services", label: "New work (Authenticator)", price: 500 },
  { key: "Silver membership", group: "Membership", label: "Silver agent upgrade", price: SILVER_FEE },
  { key: "Premium upgrade", group: "Membership", label: "Silver Agent to Premium User upgrade", price: PREMIUM_UPGRADE_FEE },
  { key: "Premium switch", group: "Membership", label: "Individual account to Premium User switch", price: PREMIUM_SWITCH_FEE },
  ...BVN_VERIFICATIONS.map((v) => ({ key: `BVN:${v.name}`, group: "BVN Verification", label: v.name, price: v.fee })),
  ...Object.entries(BVN_MOD_CATEGORIES).flatMap(([t, cs]) => cs.map((c) => ({ key: `BVN Mod:${t}:${c.name}`, group: `BVN Modification — ${t}`, label: c.name, price: c.fee }))),
  ...BVN_MODIFICATION_OPTIONS.map((m) => ({ key: `BVN Mod:${m.name}`, group: "BVN Modification", label: m.name, price: m.fee })),
  ...NIN_VERIFY_BY_NIN.map((v) => ({ key: `NIN by NIN:${v.name}`, group: "NIN Verification by NIN", label: v.name, price: v.fee })),
  ...NIN_VERIFY_BY_PHONE.map((v) => ({ key: `NIN by phone:${v.name}`, group: "NIN Verification by phone", label: v.name, price: v.fee })),
  { key: "NIN demographic", group: "NIN Verification", label: "Demographic info", price: NIN_VERIFY_DEMOGRAPHIC_FEE },
  ...NIN_MODIFICATIONS.map((m) => ({ key: `NIN Mod:${m.name}`, group: "NIN Modification", label: m.name, price: m.fee })),
  { key: "NIN IPE", group: "NIN IPE", label: "Instant IPE (each)", price: NIN_IPE_FEE },
  ...NIN_VALIDATION_PURPOSES.map((p) => ({ key: `NIN Validation:${p.name}`, group: "NIN Validation", label: p.name, price: p.fee })),
  { key: "NIN Personalization", group: "NIN Personalization", label: "Personalization", price: NIN_PERSONALIZATION_FEE },
  ...(Object.values(SERVICE_FORMS) as ServiceForm[]).filter((f) => !f.pricing).map((f) => ({ key: `Form:${f.service}`, group: "Service Requests", label: f.title, price: f.fee })),
];

export function resolvePrice(overrides: Record<string, number>, key: string, fallback: number) {
  return overrides[key] ?? fallback;
}

export function usePrices() {
  const q = useQuery({ queryKey: ["service-prices"], queryFn: async () => {
    const { data } = await supabase.from("service_prices").select("key, price");
    return Object.fromEntries((data ?? []).map((r) => [r.key, r.price])) as Record<string, number>;
  } });
  const o = q.data ?? {};
  return (key: string, fallback: number) => resolvePrice(o, key, fallback);
}
