import { describe, expect, it } from "vitest";
import { AUTHENTICATOR_PERIOD, CAC_TYPES, isValidAuthenticatorKey } from "@/lib/self-services";
import { generateAuthenticatorCode } from "@/lib/totp.server";

// Public RFC 6238 SHA-1 test key, not a portal credential.
const RFC_KEY = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";
describe("Self Services corrections", () => {
  it("accepts Annual Return", () => expect(CAC_TYPES).toContain("Annual Return"));
  it("accepts Upgration", () => expect(CAC_TYPES).toContain("Upgration"));
  it("generates the RFC Google-compatible six-digit code", () => {
    expect(generateAuthenticatorCode(RFC_KEY, 59000).code).toBe("287082");
  });
  it("ignores spaces and letter case in pasted keys", () => {
    expect(generateAuthenticatorCode("gezd gnbv gy3t qojq gezd gnbv gy3t qojq", 59000).code).toBe("287082");
  });
  it("expires and changes codes on 30-second boundaries", () => {
    expect(AUTHENTICATOR_PERIOD).toBe(30);
    expect(generateAuthenticatorCode(RFC_KEY, 59000).expiresAt).toBe(60000);
    expect(generateAuthenticatorCode(RFC_KEY, 60000).code).toBe("359152");
    expect(generateAuthenticatorCode(RFC_KEY, 60000).expiresAt).toBe(90000);
  });
  it("rejects static codes and invalid Base32 keys", () => {
    expect(isValidAuthenticatorKey("123456")).toBe(false);
    expect(isValidAuthenticatorKey("invalid-key-0189!")).toBe(false);
  });
});