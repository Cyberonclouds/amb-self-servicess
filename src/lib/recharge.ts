export const DATA_TYPES = ["SME DATA", "Gifting Data", "Corporate", "Data Card"] as const;
export const NETWORKS = ["MTN", "GLO", "AIRTEL", "9MOBILE"] as const;
export type Network = (typeof NETWORKS)[number];
// Only populate with confirmed supplier plans; screenshots do not supply prices.
export const DATA_PLANS: { id: string; size: string; days: number; fee: number; network: string; type: string }[] = [];
export function isValidPhone(v: string) { return /^0\d{10}$/.test(v); }
export function isValidAirtimeAmount(n: number) { return Number.isSafeInteger(n) && n > 0; }
