import { describe, expect, it } from "vitest";
import { DATA_PLANS, DATA_TYPES, NETWORKS, isValidAirtimeAmount, isValidPhone } from "@/lib/recharge";
describe("recharge rules", () => {
  it("requires a positive whole airtime amount", () => {
    expect(isValidAirtimeAmount(500)).toBe(true);
    expect(isValidAirtimeAmount(0)).toBe(false); expect(isValidAirtimeAmount(-1)).toBe(false);
    expect(isValidAirtimeAmount(0.5)).toBe(false); expect(isValidAirtimeAmount(NaN)).toBe(false);
  });
  it("includes the four data types from the supplied reference", () => {
    expect(DATA_TYPES).toEqual(["SME DATA", "Gifting Data", "Corporate", "Data Card"]);
  });
  it("includes all four networks from the supplied reference", () => {
    expect(NETWORKS).toEqual(["MTN", "GLO", "AIRTEL", "9MOBILE"]);
  });
  it("does not offer unconfirmed supplier plans or prices", () => {
    expect(DATA_PLANS).toHaveLength(0);
  });
  it("requires an 11-digit number starting with 0", () => {
    expect(isValidPhone("08012345678")).toBe(true); expect(isValidPhone("8012345678")).toBe(false);
  });
});
