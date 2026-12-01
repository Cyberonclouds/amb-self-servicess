export const DATA_TYPES = ["SME DATA", "Gifting Data", "Corporate", "Data Card"] as const;
export const NETWORKS = ["MTN", "GLO", "AIRTEL", "9MOBILE"] as const;
export type Network = (typeof NETWORKS)[number];
// Sample plans shown until the data provider supplies real plans and prices.
export const DATA_PLANS = [
  { size: "500MB", days: 30, fee: 150 }, { size: "1GB", days: 30, fee: 280 }, { size: "2GB", days: 30, fee: 560 },
  { size: "3GB", days: 30, fee: 840 }, { size: "5GB", days: 30, fee: 1400 }, { size: "10GB", days: 30, fee: 2800 },
] as const;
export const AIRTIME_MIN = 50;
export const AIRTIME_MAX = 50000;
export function isValidPhone(v: string) { return /^0\d{10}$/.test(v); }
export function isValidAirtimeAmount(n: number) { return Number.isInteger(n) && n >= AIRTIME_MIN && n <= AIRTIME_MAX; }
