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
export const AUTHENTICATOR_PERIOD = 30;

export function normalizeAuthenticatorKey(value: string) {
  return value.replace(/\s/g, "").toUpperCase();
}

export function isValidAuthenticatorKey(value: string) {
  return /^[A-Z2-7]{16,}$/.test(normalizeAuthenticatorKey(value));
}