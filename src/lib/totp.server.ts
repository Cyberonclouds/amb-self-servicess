import { Secret, TOTP } from "otpauth";
import { AUTHENTICATOR_PERIOD, isValidAuthenticatorKey, normalizeAuthenticatorKey } from "./self-services";

export function generateAuthenticatorCode(key: string, timestamp = Date.now()) {
  if (!isValidAuthenticatorKey(key)) throw new Error("Invalid authenticator key");
  const totp = new TOTP({ algorithm: "SHA1", digits: 6, period: AUTHENTICATOR_PERIOD, secret: Secret.fromBase32(normalizeAuthenticatorKey(key)) });
  return {
    code: totp.generate({ timestamp }),
    serverTime: timestamp,
    expiresAt: (Math.floor(timestamp / (AUTHENTICATOR_PERIOD * 1000)) + 1) * AUTHENTICATOR_PERIOD * 1000,
  };
}