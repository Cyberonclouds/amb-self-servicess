import { describe, expect, it } from "vitest";
import { NIN_MODIFICATIONS, NIN_VALIDATION_PURPOSES, NIN_VERIFY_BY_PHONE, NIN_IPE_FEE, NIN_PERSONALIZATION_FEE, isValidNin, isValidTrackingId, batchLines } from "@/lib/nin";

describe("NIN fees", () => {
  it("date of birth change is 45000", () => { expect(NIN_MODIFICATIONS.find((m) => m.name === "Change Date Of Birth")?.fee).toBe(45000); });
  it("gender change is 30000", () => { expect(NIN_MODIFICATIONS.find((m) => m.name === "Change of Gender")?.fee).toBe(30000); });
  it("phone verification V1 is 160", () => { expect(NIN_VERIFY_BY_PHONE[0].fee).toBe(160); });
  it("IPE is 500 each and personalization 150", () => { expect(NIN_IPE_FEE).toBe(500); expect(NIN_PERSONALIZATION_FEE).toBe(150); });
  it("NIN mod validation is 1500 and no record 900", () => {
    expect(NIN_VALIDATION_PURPOSES.find((p) => p.name === "NIN Mod Validation")?.fee).toBe(1500);
    expect(NIN_VALIDATION_PURPOSES.find((p) => p.name === "No Record")?.fee).toBe(900);
  });
});
describe("NIN input rules", () => {
  it("NIN is 11 digits", () => { expect(isValidNin("12345678901")).toBe(true); expect(isValidNin("1234")).toBe(false); });
  it("tracking ID is 15 alphanumerics", () => { expect(isValidTrackingId("aser122wertyuio")).toBe(true); expect(isValidTrackingId("abc")).toBe(false); });
  it("batch splits one value per line", () => { expect(batchLines("a\n\n b \n")).toEqual(["a", "b"]); });
});
