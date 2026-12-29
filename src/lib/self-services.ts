export const CAC_TYPES = [
  "Business Name",
  "Limited Liability",
  "NGO",
  "PLC",
  "Annual Return",
  "Upgration From Business to Company",
  "Change of Company Names",
  "Adding/Change of Directors",
];
export const DEFAULT_TOKEN_DAYS = 4;
export const DEFAULT_TOKEN_USES = 3;
export const EXTENDED_TOKEN_DAYS = 10;
export const EXTENDED_TOKEN_USES = 8;
export const EXTENDED_TOKEN_CAC_TYPES = ["Limited Liability", "NGO", "PLC"] as const;

export type TokenPolicy = { days: number; uses: number };

export function tokenPolicyFor(service: string, type?: string | null): TokenPolicy {
  const extended =
    service === "CAC" &&
    Boolean(type) &&
    (EXTENDED_TOKEN_CAC_TYPES as readonly string[]).includes(type as string);
  return extended
    ? { days: EXTENDED_TOKEN_DAYS, uses: EXTENDED_TOKEN_USES }
    : { days: DEFAULT_TOKEN_DAYS, uses: DEFAULT_TOKEN_USES };
}

export const AUTHENTICATOR_PERIOD = 30;

export function normalizeAuthenticatorKey(value: string) {
  return value.replace(/\s/g, "").toUpperCase();
}

export function isValidAuthenticatorKey(value: string) {
  return /^[A-Z2-7]{16,}$/.test(normalizeAuthenticatorKey(value));
}